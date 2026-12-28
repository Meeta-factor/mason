"""Small, offline JSON API. Never evaluate text supplied by the editor."""
import ast
import json
import re
from itertools import islice

import networkx as nx
import sympy as sp
from mobile_core.solver import MasonSolver, ShannonHappSolver

NAME = re.compile(r"[A-Za-z][A-Za-z0-9_]{0,15}")
NODE = re.compile(r"[A-Za-z0-9_\u4e00-\u9fff]{1,12}")


def gain(text):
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


def ports(text):
    names = [s for s in re.split(r"[,，\s]+", text.strip()) if s]
    if not 1 <= len(names) <= 4 or len(set(names)) != len(names):
        raise ValueError("输入和输出各填 1 至 4 个不同节点，用逗号分隔")
    return names


def calculate(data):
    sources, sinks = ports(data["src"]), ports(data["dst"])
    if set(sources) & set(sinks):
        raise ValueError("输入和输出不能使用同一节点")
    graph, edges = nx.DiGraph(), []
    if not 1 <= len(data["edges"]) <= 24:
        raise ValueError("请设置 1 至 24 条支路")
    for i, row in enumerate(data["edges"], 1):
        u, v, raw = (cell.strip() for cell in row)
        if not NODE.fullmatch(u) or not NODE.fullmatch(v):
            raise ValueError(f"第 {i} 行节点需填 1 至 12 个字母、数字、汉字或下划线")
        if graph.has_edge(u, v):
            raise ValueError(f"第 {i} 行重复，请相加合并 {u} → {v} 的增益")
        try:
            weight = gain(raw)
        except ValueError as exc:
            raise ValueError(f"第 {i} 行增益有误，{exc}") from None
        edges.append((u, v, weight))
        graph.add_edge(u, v)
    for p in sources + sinks:
        if p not in graph:
            raise ValueError(f"支路中找不到节点 {p}")
    loops = list(islice(nx.simple_cycles(graph), 11))
    if len(loops) > 10:
        raise ValueError("简单回路超过 10 个，请先合并部分支路")
    solver = MasonSolver()
    solver.add_edges_from(edges)
    delta = solver.delta_from_loops(loops)
    if sp.simplify(delta) == 0:
        raise ValueError("系统行列式 Δ 为零，无法得到唯一传递函数")
    entries, matrix = [], []
    for out in sinks:
        row = []
        for inp in sources:
            paths = list(islice(nx.all_simple_paths(graph, inp, out), 33))
            if len(paths) > 32:
                raise ValueError(f"{inp} → {out} 超过 32 条前向通路，请简化模型")
            value, info = (solver.transfer_function(inp, out) if paths
                           else (sp.Integer(0), {"forward_paths": []}))
            check = ""
            if data.get("verify"):
                if graph.has_edge(out, inp):
                    check = "已有反向支路，跳过复核"
                elif not paths or value == 0:
                    check = "零传递，跳过复核"
                elif len(paths) + len(loops) > 10:
                    check = "闭图回路过多，跳过复核"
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
    groups = solver.non_touching_loop_groups(loops)
    loop_data = []
    for loop in loops:
        g = solver.loop_gain(loop)
        loop_data.append(dict(nodes=loop + [loop[0]], gain=str(g), gainTex=sp.latex(g)))
    return dict(entries=entries, delta=str(delta), text=str(result),
                deltaTex=sp.latex(delta),
                latex=sp.latex(result), sources=sources, sinks=sinks,
                loops=loop_data,
                groups=[[loops.index(loop)+1 for loop in group]
                        for batch in groups.values() for group in batch])


def solve(payload):
    try:
        result = calculate(json.loads(payload))
    except (ValueError, ArithmeticError) as exc:
        result = {"error": str(exc)}
    return json.dumps(result, ensure_ascii=False)
