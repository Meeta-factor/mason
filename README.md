# Mason Solver

**English** · [简体中文](README.zh.md) · [日本語](README.ja.md)

Derive symbolic transfer functions and matrices from signal flow graphs. Draw a model on Android, or use Python to inspect the paths, loops and gains behind each result.

[Download Android APK](https://github.com/Meeta-factor/mason/releases/latest) · [Android guide](https://github.com/Meeta-factor/mason/blob/android-parallel-branches/android/INTERNATIONAL.md) · [Python notebooks](examples/)

![Python](https://img.shields.io/badge/python-3.10+-blue) [![MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

![Signal flow graph with three local feedback loops](mason/tikz/loop3.png)

The **Android app** solves models offline. Drag between nodes to connect them, tap a parallel branch to edit its gain, then export the model as CSV or save a figure for a paper.

The **Python toolkit** on `main` uses NetworkX and SymPy. Solve a single input–output pair (SISO) or a full transfer matrix (MIMO) with Mason’s gain formula or the Shannon–Happ method.

## Install the Python toolkit

Use Python 3.10 or later for the examples below. Run the commands from the repository root after cloning.

```bash
git clone https://github.com/Meeta-factor/mason.git
cd mason
python -m venv .venv
source .venv/bin/activate
python -m pip install -e .
```

In Windows PowerShell, replace the `source` command with `.\.venv\Scripts\Activate.ps1`. For a regular installation, use `python -m pip install .`.

## Solve a negative feedback loop

Each branch is a `(start, end, gain)` tuple. Use a SymPy expression or a trusted string such as `"G1*G2"`. Write multiplication explicitly.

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

The forward path `R → x → C` has gain $G/(s+1)$. The loop `x → C → x` has gain $-H/(s+1)$. Subtracting the loop gain from one gives the denominator in Mason’s formula.

$$
\frac{C(s)}{R(s)} = \frac{G/(s+1)}{1-(-H/(s+1))} = \frac{G}{s+1+H}
$$

Use `transfer_function` for a specific pair of nodes. To study a disturbance, add an input `D` at `x` and solve for its effect on `C`.

```python
expanded, _ = solver.transfer_function("R", "C", expand_result=True)
solver.add_edge("D", "x", 1)
Td, _ = solver.disturbance_transfer_function("D", "C")
print(Td)  # 1/(H + s + 1)
```

## Check the result with Shannon–Happ

For several forward paths, Mason’s gain formula weights each path gain $P_k$ by its cofactor $\Delta_k$.

$$
T = \frac{\sum_k P_k \Delta_k}{\Delta}
$$

Build $\Delta$ by starting at 1, subtracting individual loop gains, adding products of two non-touching loops and continuing with alternating signs. For $\Delta_k$, keep only loops that share no node with path $k$.

Shannon–Happ temporarily connects the output back to the input with gain $1/T$ and solves $\Delta_{\mathrm{closed}}(T)=0$. Reuse the original `data` to compare the two results.

```python
import sympy as sp
from mason.solver import ShannonHappSolver

check = ShannonHappSolver()
check.load_from_dict(data)
T_check, check_info = check.solve(T_symbol="T")
assert sp.simplify(T_check - T) == 0
```

## Build a MIMO transfer matrix

In $\mathbf{y}=G(s)\mathbf{u}$, **rows are outputs** and **columns are inputs**. Here the first index on each branch label denotes the input. The branch `R2 → C1` is labeled `G21`, so `G21` appears in row 1, column 2.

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

Set the order with `model.transfer_matrix(sources=["R2", "R1"], sinks=["C1", "C2"])`. To use Shannon–Happ for each entry, initialize the model with `MIMOSFGSolver(ShannonHappSolver)`.

## Inspect a derivation in Jupyter

Each solver returns `(result, info)`. Run these cells after the examples above. For a matrix entry, use `(sink, source)` or zero-based indices such as `entry=(0, 1)`.

```python
from mason.visualize import show_result

show_result(info)
show_result(check_info)
show_result(matrix_info, entry=("C1", "R2"))
```

## Convert to a state-space model

The [python-control adapter](mason/adapters/control.py) accepts a SymPy transfer matrix. Use `subs_dict` to replace any symbolic parameters other than the Laplace variable `s`.

```python
import sympy as sp
from mason.adapters.control import matrix_to_control_ss

s = sp.Symbol("s")
Gsym = sp.Matrix([[10 / (s + 2)]])
sys = matrix_to_control_ss(Gsym, s)
A, B, C, D = sys.A, sys.B, sys.C, sys.D
```

Use `matrix_to_control_tf` for a transfer function object or `matrix_to_ss_matrices` for the four matrices directly. A minimal realization with `minimal=True` may require Slycot.

## Use the web interface

```bash
streamlit run app.py
```

Enter a graph in [Streamlit](app.py) or upload a CSV file. This CSV recreates the negative feedback example.

```csv
start,end,gain
R,x,G
x,C,1/(s+1)
C,x,-H
```

The app also accepts `from` or `u` for `start`, `to` or `v` for `end`, and `G` or `weight` for `gain`. Set `source` and `sink` for SISO, or `sources` and `sinks` for MIMO.

## Generate a TikZ figure from CSV

The [drawing script](mason/tikz/mason_build.py) reads `start,end,gain` and lays out forward paths, feedback and cross-couplings. Compile the [three-loop example](mason/tikz/loop3.csv) with a LaTeX installation that includes TikZ and the `standalone` class.

```bash
python mason/tikz/mason_build.py mason/tikz/loop3.csv
pdflatex mason/tikz/loop3.tex
```

If you use Tectonic, replace the last command with `tectonic mason/tikz/loop3.tex`.

To choose the output path, run `python mason/tikz/mason_build.py input.csv output.tex`.

![Single-channel feedback model](mason/tikz/data.png)

<details>
<summary>View a MIMO graph with cross-coupling</summary>

![Coupled loops](mason/tikz/ex.png)

</details>

## Limits of the Python solver on `main`

- `networkx.DiGraph` keeps one branch per ordered pair of nodes. A later branch overwrites the previous gain. Combine parallel gains as `G1+G2` before loading the graph, or use Android to edit them individually.
- If no forward path connects the input to the output, the solver raises `ValueError`.
- Shannon–Happ needs the `sink → source` branch for its temporary connection. If that branch already exists, use Mason’s formula.
- Enumerating loops and non-touching combinations can become expensive on densely connected graphs.

## Notebooks and source code

[Getting started](examples/solver.ipynb) · [Control models](examples/control.ipynb) · [Load frequency control](examples/load.ipynb) · [Multiple loops](examples/loop3.ipynb) · [Shannon–Happ](examples/shannon.ipynb)

[Solvers](mason/solver.py) · [Result display](mason/visualize.py) · [Type definitions](mason/typing_defs.py)

## Roadmap

- [x] State-space conversion
- [ ] Automatic LaTeX reports
- [ ] Decoupling analysis
- [ ] LQR and optimal control interfaces

---

[Meta (Meeta-factor)](https://github.com/Meeta-factor) · Control engineering student · [MIT License](LICENSE)
