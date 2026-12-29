# Mason Solver

[English](README.md) · **简体中文** · [日本語](README.ja.md)

从信号流图推导符号传递函数与传递矩阵。在 Android 上可以直接画图求解，在 Python 中可以逐步查看每条前向通路、回路及其增益。

[下载 Android APK](https://github.com/Meeta-factor/mason/releases/latest) · [Android 使用指南](https://github.com/Meeta-factor/mason/blob/android-parallel-branches/android/README.md) · [Python 示例](examples/)

![Python](https://img.shields.io/badge/python-3.10+-blue) [![MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

![带三个局部反馈回路的信号流图](mason/tikz/loop3.png)

**Android 版**支持离线求解。拖动连线，点选平行支路即可单独修改增益。模型可以导出为 CSV，信号流图也可以导出为论文插图。

**Python 版**位于 `main` 分支，基于 NetworkX 和 SymPy。可用梅森增益公式或 Shannon–Happ 法求解单输入单输出（SISO）系统的传递函数和多输入多输出（MIMO）系统的传递矩阵。

## 安装 Python 工具包

建议使用 Python 3.10 或更高版本。克隆仓库后，在仓库根目录运行下方示例。

```bash
git clone https://github.com/Meeta-factor/mason.git
cd mason
python -m venv .venv
source .venv/bin/activate
python -m pip install -e .
```

在 Windows PowerShell 中，用 `.\.venv\Scripts\Activate.ps1` 替换 `source` 命令。普通安装可使用 `python -m pip install .`。

## 求解负反馈系统

每条支路用 `(起点, 终点, 增益)` 表示。增益可以是 SymPy 表达式，也可以是来源可信的字符串。乘法要写出乘号，例如 `"G1*G2"`。

```python
from mason.solver import MasonSolver

data = {
    "edges": [
        ("R", "x", "G"),
        ("x", "C", "1/(s+1)"),
        ("C", "x", "-H"),
    ],
    "source": "R",
    "sink": "C",
}

solver = MasonSolver()
solver.load_from_dict(data)
T, info = solver.solve()
print(T)  # G/(H + s + 1)
```

前向通路 `R → x → C` 的增益为 $G/(s+1)$，回路 `x → C → x` 的增益为 $-H/(s+1)$。用 1 减去回路增益，即可得到梅森公式的分母。

$$
\frac{C(s)}{R(s)} = \frac{G/(s+1)}{1-(-H/(s+1))} = \frac{G}{s+1+H}
$$

用 `transfer_function` 指定任意一对输入、输出节点。若要分析扰动，可在 `x` 处引入扰动输入 `D`，再求它到 `C` 的传递函数。

```python
expanded, _ = solver.transfer_function("R", "C", expand_result=True)
solver.add_edge("D", "x", 1)
Td, _ = solver.disturbance_transfer_function("D", "C")
print(Td)  # 1/(H + s + 1)
```

## 用 Shannon–Happ 法交叉验证

存在多条前向通路时，梅森增益公式将每条通路的增益 $P_k$ 与对应的余因子 $\Delta_k$ 相乘后求和。

$$
T = \frac{\sum_k P_k \Delta_k}{\Delta}
$$

计算 $\Delta$ 时，从 1 中减去各回路增益之和，再加上互不接触的回路对的增益乘积之和，依次交替加减。计算 $\Delta_k$ 时，仅保留与第 $k$ 条通路没有公共节点的回路。

Shannon–Happ 法临时添加一条从输出回到输入、增益为 $1/T$ 的支路，再解方程 $\Delta_{\mathrm{closed}}(T)=0$。沿用最初的 `data`，即可比较两种方法的结果。

```python
import sympy as sp
from mason.solver import ShannonHappSolver

check = ShannonHappSolver()
check.load_from_dict(data)
T_check, check_info = check.solve(T_symbol="T")
assert sp.simplify(T_check - T) == 0
```

## 构建 MIMO 传递矩阵

在 $\mathbf{y}=G(s)\mathbf{u}$ 中，**行对应输出，列对应输入**。本例的支路标签把输入编号写在前面，因此 `R2 → C1` 的增益 `G21` 位于矩阵第 1 行、第 2 列。

```python
from mason.solver import MasonSolver, MIMOSFGSolver

model = MIMOSFGSolver(MasonSolver)
mimo_data = {
    "edges": [
        ("R1", "C1", "G11"),
        ("R1", "C2", "G12"),
        ("R2", "C1", "G21"),
        ("R2", "C2", "G22"),
    ],
    "sources": ["R1", "R2"],
    "sinks": ["C1", "C2"],
}
model.load_from_dict(mimo_data)
G, matrix_info = model.solve()
print(G)
print(matrix_info["entry_info"][("C1", "R2")]["TransferFunction"])
```

```text
Matrix([[G11, G21], [G12, G22]])
G21
```

可用 `model.transfer_matrix(sources=["R2", "R1"], sinks=["C1", "C2"])` 指定顺序。若要对每个元素使用 Shannon–Happ 法，创建模型时改用 `MIMOSFGSolver(ShannonHappSolver)`。

## 在 Jupyter 中查看推导

求解器返回 `(result, info)`。运行上面的示例后，可用下列代码查看推导。矩阵元素既可以用 `(输出节点, 输入节点)` 指定，也可以用从零开始的索引，如 `entry=(0, 1)`。

```python
from mason.visualize import show_result

show_result(info)
show_result(check_info)
show_result(matrix_info, entry=("C1", "R2"))
```

## 转换为状态空间模型

[python-control 接口](mason/adapters/control.py)接受 SymPy 传递矩阵。若含有拉普拉斯变量 `s` 以外的符号参数，请用 `subs_dict` 代入数值。

```python
import sympy as sp
from mason.adapters.control import matrix_to_control_ss

s = sp.Symbol("s")
Gsym = sp.Matrix([[10 / (s + 2)]])
sys = matrix_to_control_ss(Gsym, s)
A, B, C, D = sys.A, sys.B, sys.C, sys.D
```

用 `matrix_to_control_tf` 可得到传递函数对象，用 `matrix_to_ss_matrices` 可直接得到四个矩阵。设置 `minimal=True` 求最小实现时可能需要 Slycot。

## 使用网页界面

```bash
streamlit run app.py
```

在 [Streamlit 页面](app.py)中手动输入信号流图，或上传 CSV 文件。下列内容对应前面的负反馈示例。

```csv
start,end,gain
R,x,G
x,C,1/(s+1)
C,x,-H
```

起点列也可以用 `from` 或 `u`，终点列可以用 `to` 或 `v`，增益列可以用 `G` 或 `weight`。SISO 模式指定 `source` 和 `sink`，MIMO 模式指定 `sources` 和 `sinks`。

## 从 CSV 生成 TikZ 插图

[绘图脚本](mason/tikz/mason_build.py)读取 `start,end,gain` 三列，自动布局主通道、反馈和交叉耦合支路。编译[三回路示例](mason/tikz/loop3.csv)需要包含 TikZ 和 `standalone` 文档类的 LaTeX 环境。

```bash
python mason/tikz/mason_build.py mason/tikz/loop3.csv
pdflatex mason/tikz/loop3.tex
```

如果使用 Tectonic，将最后一条命令替换为 `tectonic mason/tikz/loop3.tex`。

可用 `python mason/tikz/mason_build.py input.csv output.tex` 指定输出路径。

![单通道反馈模型](mason/tikz/data.png)

<details>
<summary>查看含交叉耦合的 MIMO 信号流图</summary>

![耦合回路](mason/tikz/ex.png)

</details>

## `main` 分支 Python 求解器的限制

- `networkx.DiGraph` 对同一对节点只保留一条同向支路，后写入的增益会覆盖原值。加载前请将平行支路增益合并为 `G1+G2`，需要独立编辑时可用 Android 版。
- 输入到输出之间没有前向通路时，求解器会抛出 `ValueError`。
- Shannon–Happ 法需要临时添加 `sink → source` 支路。若原图已有该支路，请改用梅森公式。
- 当图中存在大量回路时，枚举回路及互不接触回路组合的计算量会迅速增加。

## 示例与源码

[基础用法](examples/solver.ipynb) · [控制系统接口](examples/control.ipynb) · [负荷频率控制](examples/load.ipynb) · [多回路系统](examples/loop3.ipynb) · [Shannon–Happ 法](examples/shannon.ipynb)

[求解算法](mason/solver.py) · [结果展示](mason/visualize.py) · [类型定义](mason/typing_defs.py)

## 开发计划

- [x] 状态空间转换
- [ ] 自动生成 LaTeX 报告
- [ ] 控制系统解耦分析
- [ ] LQR 与最优控制接口

---

[Meta (Meeta-factor)](https://github.com/Meeta-factor) · 控制工程专业学生 · [MIT 许可证](LICENSE)
