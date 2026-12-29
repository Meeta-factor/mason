"""Small, offline JSON API. Never evaluate text supplied by the editor."""
import ast
import base64
import binascii
import csv
import io
import json
import re
from itertools import islice

import networkx as nx
import sympy as sp
from mobile_core.solver import MasonSolver, ShannonHappSolver

NAME = re.compile(r"[A-Za-z][A-Za-z0-9_]{0,15}")
# Keep the same alphabet as diagram.js. Gains still use the ASCII grammar.
LETTERS = r"A-Za-z\u3041-\u3096\u30a1-\u30fa\u30fc\u4e00-\u9fff"
ALNUM = LETTERS + "0-9"
NODE = re.compile(rf"[{ALNUM}_]{{1,12}}")
BRACED = re.compile(rf"([{LETTERS}][{ALNUM}]*)_\{{([{ALNUM}]+)\}}(?![{ALNUM}_₀-₉])")
SUBSCRIPT = re.compile(rf"([{LETTERS}])([₀-₉]+)(?![{ALNUM}_₀-₉])")
NUMBERED = re.compile(rf"([{LETTERS}])_([0-9]+)(?![{ALNUM}_])")
DIGITS = str.maketrans("₀₁₂₃₄₅₆₇₈₉", "0123456789")


def normalize_indices(text):
    """Map numeric suffixes to the spelling used by the original CSV files."""
    text = BRACED.sub(r"\1_\2", text)
    text = SUBSCRIPT.sub(lambda m: m[0].translate(DIGITS), text)
    return NUMBERED.sub(r"\1\2", text)


def gain(text):
    if len(text) > 100:
        raise ValueError("增益最多 100 个字符")
    text = normalize_indices(text)
    text = text.strip().replace("^", "**").replace("−", "-").replace("×", "*")
    if not re.fullmatch(r"[A-Za-z0-9_+*/(). \-]{1,100}", text):
        raise ValueError("请用字母、数字、括号和 + - * / ^ 输入增益")

    def parse(node):
        if isinstance(node, ast.Name) and NAME.fullmatch(node.id):
            return sp.Symbol(node.id)
        if isinstance(node, ast.Constant) and type(node.value) in (float, int):
            raw = ast.get_source_segment(text, node)
            if re.fullmatch(r"[0-9.]{1,12}", raw):
                return sp.Rational(raw)
        if isinstance(node, ast.UnaryOp) and isinstance(node.op, (ast.USub, ast.UAdd)):
            v = parse(node.operand)
            return -v if isinstance(node.op, ast.USub) else v
        if isinstance(node, ast.BinOp):
            x, y = parse(node.left), parse(node.right)
            if isinstance(node.op, ast.Add):
                return x + y
            if isinstance(node.op, ast.Sub):
                return x - y
            if isinstance(node.op, ast.Mult):
                return x * y
            if isinstance(node.op, ast.Div):
                if y == 0:
                    raise ValueError("分母不能为零")
                return x / y
            if isinstance(node.op, ast.Pow):
                if not y.is_Integer or abs(y) > 12:
                    raise ValueError("指数须为 −12 到 12 的整数")
                if x == 0 and y < 0:
                    raise ValueError("零不能取负次幂")
                if any(isinstance(n, ast.Pow) for n in ast.walk(node.left)):
                    raise ValueError("请先合并嵌套的幂次")
                return x ** y
        raise ValueError("不支持该表达式，乘法请写成 G1*G2")

    try:
        tree = ast.parse(text, mode="eval")
    except SyntaxError:
        raise ValueError("检查括号和运算符，例如 1/(s+1)") from None
    if sum(1 for _ in ast.walk(tree)) > 64:
        raise ValueError("表达式过长，请先化简")
    return parse(tree.body)


def port_labels(text):
    return [s for s in re.split(r"[,、，\s]+", text.strip()) if s]


def ports(text):
    names = [normalize_indices(s) for s in port_labels(text)]
    if not 1 <= len(names) <= 5 or len(set(names)) != len(names):
        raise ValueError("输入和输出各填 1 至 5 个不同节点，用逗号分隔")
    return names



class SharedMason:
    """Compute the common loop products once for all channels of a large graph."""

    def __init__(self, solver, loops):
        self.graph = solver.G
        self.gains = [self.product(c + [c[0]]) for c in loops]
        self.terms = []
        indexed = {tuple(c): i for i, c in enumerate(loops)}
        groups = solver.non_touching_loop_groups(loops)
        self.groups = [[indexed[tuple(c)] for c in group]
                       for batch in groups.values() for group in batch]
        for indices in [[i] for i in range(len(loops))] + self.groups:
            nodes = frozenset(n for i in indices for n in loops[i])
            self.terms.append((nodes, sp.prod(-self.gains[i] for i in indices)))
        self.cofactors = {}
        self.delta = self.cofactor([])

    def product(self, nodes):
        return sp.prod(self.graph[u][v]["gain"] for u, v in zip(nodes, nodes[1:]))

    def cofactor(self, path):
        selected = tuple(i for i, (nodes, _) in enumerate(self.terms) if nodes.isdisjoint(path))
        if selected not in self.cofactors:
            self.cofactors[selected] = sp.Add(sp.S.One, *(self.terms[i][1] for i in selected))
        return self.cofactors[selected]

    def channel(self, paths):
        rows = [{"path": p, "P": self.product(p), "Delta_k": self.cofactor(p)} for p in paths]
        numerator = sp.Add(*(p["P"] * p["Delta_k"] for p in rows))
        return numerator / self.delta, {"forward_paths": rows, "numerator": numerator}

    def verify(self, source, sink, numerator):
        # For the coefficient of the new return branch, use unit gain
        # on that pair. The original return gain contributes only to Δ.
        closed = self.graph.copy()
        closed.add_edge(sink, source, gain=sp.S.One)
        coefficient = sp.S.Zero
        for cycle in nx.simple_cycles(closed):
            pairs = list(zip(cycle, cycle[1:] + cycle[:1]))
            if (sink, source) in pairs:
                product = sp.prod(closed[u][v]["gain"] for u, v in pairs)
                coefficient -= product * self.cofactor(cycle)
        return coefficient + numerator == 0 or sp.together(coefficient + numerator) == 0


def calculate(data):
    sources, sinks = ports(data["src"]), ports(data["dst"])
    if set(sources) & set(sinks):
        raise ValueError("输入和输出不能使用同一节点")
    solver, edges = MasonSolver(), []
    if not 1 <= len(data["edges"]) <= 32:
        raise ValueError("请设置 1 至 32 条支路")
    for i, row in enumerate(data["edges"], 1):
        u, v, raw = (cell.strip() for cell in row)
        u, v = normalize_indices(u), normalize_indices(v)
        if not NODE.fullmatch(u) or not NODE.fullmatch(v):
            raise ValueError(f"第 {i} 行节点需填 1 至 12 个字母、数字、汉字、假名或下划线")
        try:
            weight = gain(raw)
        except ValueError as exc:
            raise ValueError(f"第 {i} 行增益有误，{exc}") from None
        edges.append((u, v, weight))
        solver.add_edge(u, v, weight)
    graph = solver.G
    for p in sources + sinks:
        if p not in graph:
            raise ValueError(f"支路中找不到节点 {p}")
    loops = list(islice(nx.simple_cycles(graph), 11))
    if len(loops) > 10:
        raise ValueError("简单回路超过 10 个，请先合并部分支路")
    shared = SharedMason(solver, loops) if len(edges) >= 13 else None
    delta = shared.delta if shared else solver.delta_from_loops(loops)
    singular = (sp.expand_mul(sp.together(delta).as_numer_denom()[0]) == 0
                if shared else sp.simplify(delta) == 0)
    if singular:
        raise ValueError("系统行列式 Δ 为零，无法得到唯一传递函数")
    entries, matrix = [], []
    for out in sinks:
        row = []
        for inp in sources:
            paths = list(islice(nx.all_simple_paths(graph, inp, out), 33))
            if len(paths) > 32:
                raise ValueError(f"{inp} → {out} 超过 32 条前向通路，请简化模型")
            if shared:
                value, info = shared.channel(paths)
            elif paths:
                value, info = solver.transfer_function(inp, out)
            else:
                value, info = sp.Integer(0), {"forward_paths": []}
            check = ""
            if data.get("verify"):
                if not paths or value == 0:
                    check = "零传递，跳过复核"
                elif not graph.has_edge(out, inp) and len(paths) + len(loops) > 10:
                    check = "闭图回路过多，跳过复核"
                elif shared:
                    ok = shared.verify(inp, out, info["numerator"])
                    check = "两种算法一致" if ok else "结果待核对"
                else:
                    other = ShannonHappSolver()
                    other.add_edges_from(edges)
                    try:
                        ref, _ = other.transfer_function(inp, out, T_symbol="_transfer")
                        check = ("两种算法一致" if sp.simplify(ref - value) == 0
                                 else "结果待核对，Shannon–Happ 得到 " + str(ref))
                    except (ValueError, NotImplementedError):
                        check = "Shannon–Happ 未求出结果"
            row.append(value)
            entries.append(dict(src=inp, dst=out, value=str(value), latex=sp.latex(value), check=check,
                                paths=[dict(nodes=p["path"], gain=str(p["P"]),
                                            delta=str(p["Delta_k"]),
                                            gainTex=sp.latex(p["P"]),
                                            deltaTex=sp.latex(p["Delta_k"]))
                                       for p in info["forward_paths"]]))
        matrix.append(row)
    result = matrix[0][0] if len(entries) == 1 else sp.Matrix(matrix)
    if shared:
        combinations = [[i + 1 for i in group] for group in shared.groups]
    else:
        groups = solver.non_touching_loop_groups(loops)
        combinations = [[loops.index(loop)+1 for loop in group]
                        for batch in groups.values() for group in batch]
    loop_data = []
    for i, loop in enumerate(loops):
        g = shared.gains[i] if shared else solver.loop_gain(loop)
        loop_data.append(dict(nodes=loop + [loop[0]], gain=str(g), gainTex=sp.latex(g)))
    return dict(entries=entries, delta=str(delta), text=str(result),
                deltaTex=sp.latex(delta),
                latex=sp.latex(result), sources=sources, sinks=sinks,
                loops=loop_data,
                groups=combinations, parallel=graph.number_of_edges() < len(edges))


def solve(payload):
    try:
        result = calculate(json.loads(payload))
    except (ValueError, ArithmeticError) as exc:
        result = {"error": str(exc)}
    return json.dumps(result, ensure_ascii=False)


CSV_LIMIT = 256 * 1024


def export_csv(payload):
    """Keep physical row order. A feedback graph cannot recover its ports from degree."""
    try:
        data = json.loads(payload)
        rows = data["edges"]
        if not 1 <= len(rows) <= 32:
            raise ValueError("请先添加 1 至 32 条支路")
        out = io.StringIO(newline="")
        writer = csv.writer(out)
        writer.writerow(["start", "end", "gain", "mason_inputs", "mason_outputs"])
        for i, row in enumerate(rows):
            u, v, raw = (s.strip() for s in row)
            if not (u and v and raw):
                raise ValueError(f"第 {i+1} 行支路尚未填写完整")
            writer.writerow([u, v, raw, data["src"] if i == 0 else "", data["dst"] if i == 0 else ""])
        text = out.getvalue()
        # Reuse input validation. Never create a file we cannot open again.
        ports(data["src"])
        ports(data["dst"])
        checked = json.loads(import_csv(base64.b64encode(text.encode())))
        if "error" in checked:
            raise ValueError(checked["error"])
        return json.dumps({"csv": text}, ensure_ascii=False)
    except (KeyError, ValueError, TypeError, AttributeError, csv.Error) as exc:
        return json.dumps({"error": str(exc)}, ensure_ascii=False)


def import_csv(payload):
    """Decode a user-selected document locally and validate without replacing a draft."""
    try:
        raw = base64.b64decode(payload, validate=True)
        if not raw or len(raw) > CSV_LIMIT:
            raise ValueError("CSV 为空或超过 256 KiB")
        if raw.startswith((b"\xff\xfe", b"\xfe\xff")):
            text = raw.decode("utf-16")
        else:
            try:
                text = raw.decode("utf-8-sig")
            except UnicodeDecodeError:
                text = raw.decode("gb18030")
        if "\0" in text:
            raise ValueError("请选择文本 CSV 文件（UTF-8、GB18030 或 UTF-16 BOM）")
        rows = csv.reader(io.StringIO(text, newline=""), strict=True)
        header = next((row for row in rows if any(c.strip() for c in row)), None)
        if header is None:
            raise ValueError("CSV 缺少表头")
        header = [c.strip().casefold() for c in header]
        aliases = ({"start", "from", "u", "起点", "始点"}, {"end", "to", "v", "终点", "終点"},
                   {"gain", "g", "weight", "增益", "ゲイン"})
        indices = []
        for choices in aliases:
            matches = [i for i, name in enumerate(header) if name in choices]
            if len(matches) != 1:
                raise ValueError("表头必须各有一个起点、终点、增益列（start,end,gain）")
            indices.append(matches[0])
        port_cols = ("mason_inputs", "mason_outputs")
        tagged = any(key in header for key in port_cols)
        if tagged and any(header.count(key) != 1 for key in port_cols):
            raise ValueError("CSV 端口列不完整或重复")
        graph, edges, spellings = nx.DiGraph(), [], {}
        for row in rows:
            line = rows.line_num
            if not any(c.strip() for c in row):
                continue
            if len(row) != len(header):
                raise ValueError(f"CSV 第 {line} 行列数与表头不一致")
            if len(edges) >= 32:
                raise ValueError("最多导入 32 条支路")
            if tagged:
                fields = [row[header.index(k)].strip() for k in port_cols]
                if not edges:
                    inputs, outputs = map(ports, fields)
                    # Compare canonical IDs but retain the exact exported port spelling.
                    input_labels, output_labels = map(port_labels, fields)
                elif any(fields):
                    raise ValueError("CSV 端口只应填写在首条支路")
            u, v, value = (row[i].strip() for i in indices)
            a, b = normalize_indices(u), normalize_indices(v)
            if len(u) > 15 or len(v) > 15 or not NODE.fullmatch(a) or not NODE.fullmatch(b):
                raise ValueError(f"CSV 第 {line} 行节点名称不符合输入规则")
            try:
                gain(value)
            except (ValueError, ArithmeticError) as exc:
                raise ValueError(f"CSV 第 {line} 行增益有误：{exc}") from None
            graph.add_edge(a, b)
            spellings.setdefault(a, u)
            spellings.setdefault(b, v)
            edges.append([u, v, value])
        if not edges:
            raise ValueError("CSV 没有支路")
        sources = [n for n in graph if graph.in_degree(n) == 0]
        sinks = [n for n in graph if graph.out_degree(n) == 0]
        # Explicit order takes precedence over degree, even in closed loops.
        if tagged:
            if set(inputs) & set(outputs) or not set(inputs + outputs) <= set(graph):
                raise ValueError("CSV 输入输出须为不同的已有节点")
            sources, sinks = inputs, outputs
            spellings.update(zip(inputs + outputs, input_labels + output_labels))
        # Feedback outputs may have outgoing edges. Do not silently choose them.
        return json.dumps(dict(edges=edges, nodes=list(spellings.values()),
                               src=','.join(spellings[n] for n in sources) if len(sources) <= 5 else '',
                               dst=','.join(spellings[n] for n in sinks) if len(sinks) <= 5 else ''),
                          ensure_ascii=False)
    except (ValueError, UnicodeError, binascii.Error, csv.Error) as exc:
        return json.dumps({"error": str(exc)}, ensure_ascii=False)
