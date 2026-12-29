# Mason Solver

[English](README.md) · [简体中文](README.zh.md) · **日本語**

信号流れ図から伝達関数や伝達行列を記号のまま求めます。Android では画面上に図を描いて計算でき、Python では前向き経路やループごとにゲインを確認できます。

[Android APK をダウンロード](https://github.com/Meeta-factor/mason/releases/latest) · [Android 版の使い方](https://github.com/Meeta-factor/mason/blob/android-parallel-branches/android/README.ja.md) · [Python の実行例](examples/)

![Python](https://img.shields.io/badge/python-3.10+-blue) [![MIT](https://img.shields.io/badge/license-MIT-green)](LICENSE)

![局所フィードバックループを 3 つ持つ信号流れ図](mason/tikz/loop3.png)

**Android 版**ではオフラインで計算できます。ノード間をドラッグして接続し、並列の枝をタップして個別にゲインを編集できます。モデルは CSV 形式で、図は論文用の画像として出力できます。

**Python 版**は `main` ブランチにあり、NetworkX と SymPy を使用します。メイソンのゲイン公式または Shannon–Happ 法で、1 入力 1 出力（SISO）系の伝達関数や多入力多出力（MIMO）系の伝達行列を求められます。

## Python 版のインストール

以下の例では Python 3.10 以降を推奨します。リポジトリをクローンしたら、ルートディレクトリで実行してください。

```bash
git clone https://github.com/Meeta-factor/mason.git
cd mason
python -m venv .venv
source .venv/bin/activate
python -m pip install -e .
```

Windows PowerShell では `source` の行を `.\.venv\Scripts\Activate.ps1` に置き換えます。通常のインストールには `python -m pip install .` を使います。

## 負帰還系の伝達関数を求める

枝は `(始点, 終点, ゲイン)` の組で表します。ゲインには SymPy の式、または信頼できる文字列を使います。積は `"G1*G2"` のように乗算記号を明示します。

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

前向き経路 `R → x → C` のゲインは $G/(s+1)$、ループ `x → C → x` のゲインは $-H/(s+1)$ です。1 からループゲインを引くと、メイソンの公式の分母が得られます。

$$
\frac{C(s)}{R(s)} = \frac{G/(s+1)}{1-(-H/(s+1))} = \frac{G}{s+1+H}
$$

`transfer_function` では入出力ノードを直接指定できます。外乱の影響を調べるには、`x` に外乱入力 `D` を加え、`D` から `C` への伝達関数を求めます。

```python
expanded, _ = solver.transfer_function("R", "C", expand_result=True)
solver.add_edge("D", "x", 1)
Td, _ = solver.disturbance_transfer_function("D", "C")
print(Td)  # 1/(H + s + 1)
```

## Shannon–Happ 法で検算する

前向き経路が複数ある場合、メイソンのゲイン公式では、各経路のゲイン $P_k$ に対応する余因子 $\Delta_k$ を掛けて足し合わせます。

$$
T = \frac{\sum_k P_k \Delta_k}{\Delta}
$$

$\Delta$ は 1 から各ループのゲインの和を引き、互いに接しない 2 つのループのゲインの積を足し、以降も符号を交互に変えて求めます。$\Delta_k$ には経路 $k$ とノードを共有しないループだけを使います。

Shannon–Happ 法では、出力から入力へゲイン $1/T$ の枝を一時的に追加し、$\Delta_{\mathrm{closed}}(T)=0$ を解きます。最初の `data` を使って両手法の結果を比較します。

```python
import sympy as sp
from mason.solver import ShannonHappSolver

check = ShannonHappSolver()
check.load_from_dict(data)
T_check, check_info = check.solve(T_symbol="T")
assert sp.simplify(T_check - T) == 0
```

## MIMO 系の伝達行列を求める

$\mathbf{y}=G(s)\mathbf{u}$ では、**行が出力、列が入力**に対応します。この例の枝名は入力番号を先に記すため、`R2 → C1` のゲイン `G21` は第 1 行第 2 列に入ります。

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

`model.transfer_matrix(sources=["R2", "R1"], sinks=["C1", "C2"])` で順序を指定できます。各要素を Shannon–Happ 法で計算する場合は、`MIMOSFGSolver(ShannonHappSolver)` でモデルを作成します。

## Jupyter で導出過程を確認する

各ソルバーは `(result, info)` を返します。上記の例に続けて以下を実行します。行列要素は `(出力ノード, 入力ノード)` または `entry=(0, 1)` のように 0 から始まる添字で指定します。

```python
from mason.visualize import show_result

show_result(info)
show_result(check_info)
show_result(matrix_info, entry=("C1", "R2"))
```

## 状態空間モデルに変換する

[python-control 用アダプター](mason/adapters/control.py)は SymPy の伝達行列を受け取ります。ラプラス変数 `s` 以外の記号には `subs_dict` で数値を代入してください。

```python
import sympy as sp
from mason.adapters.control import matrix_to_control_ss

s = sp.Symbol("s")
Gsym = sp.Matrix([[10 / (s + 2)]])
sys = matrix_to_control_ss(Gsym, s)
A, B, C, D = sys.A, sys.B, sys.C, sys.D
```

伝達関数オブジェクトは `matrix_to_control_tf` で、4 つの行列は `matrix_to_ss_matrices` で直接取得できます。`minimal=True` で最小実現を求める場合は Slycot が必要になることがあります。

## ブラウザーで操作する

```bash
streamlit run app.py
```

[Streamlit 画面](app.py)でグラフを直接入力するか、CSV ファイルを読み込みます。次の CSV は先ほどの負帰還系を表します。

```csv
start,end,gain
R,x,G
x,C,1/(s+1)
C,x,-H
```

始点には `from` または `u`、終点には `to` または `v`、ゲインには `G` または `weight` も使えます。SISO では `source` と `sink` を、MIMO では `sources` と `sinks` を指定します。

## CSV から TikZ の図を作成する

[作図スクリプト](mason/tikz/mason_build.py)は `start,end,gain` の 3 列を読み込み、主経路、帰還経路、交差結合を自動配置します。[3 ループの例](mason/tikz/loop3.csv)のコンパイルには TikZ と `standalone` クラスを含む LaTeX 環境が必要です。

```bash
python mason/tikz/mason_build.py mason/tikz/loop3.csv
pdflatex mason/tikz/loop3.tex
```

Tectonic を使う場合は、最後のコマンドを `tectonic mason/tikz/loop3.tex` に置き換えます。

出力先は `python mason/tikz/mason_build.py input.csv output.tex` で指定できます。

![単一チャネルの帰還モデル](mason/tikz/data.png)

<details>
<summary>交差結合のある MIMO 系の信号流れ図を表示</summary>

![結合ループ](mason/tikz/ex.png)

</details>

## `main` ブランチの Python 版の制約

- `networkx.DiGraph` では同じ始点と終点を持つ枝を追加すると、元のゲインが上書きされます。読み込む前に並列の枝のゲインを `G1+G2` としてまとめてください。Android 版では個別に編集できます。
- 入力から出力への前向き経路がない場合、`ValueError` が発生します。
- Shannon–Happ 法は `sink → source` の枝を一時的に追加します。すでにこの枝がある場合はメイソンの公式を使ってください。
- 結合が密なグラフでは、ループや互いに接しないループの組み合わせの列挙に時間がかかることがあります。

## ノートブックとソースコード

[基本操作](examples/solver.ipynb) · [制御モデル](examples/control.ipynb) · [負荷周波数制御](examples/load.ipynb) · [複数のループ](examples/loop3.ipynb) · [Shannon–Happ 法](examples/shannon.ipynb)

[ソルバー](mason/solver.py) · [結果の表示](mason/visualize.py) · [型定義](mason/typing_defs.py)

## 開発計画

- [x] 状態空間モデルへの変換
- [ ] LaTeX レポートの自動生成
- [ ] 制御系の非干渉化解析
- [ ] LQR・最適制御用インターフェース

---

[Meta (Meeta-factor)](https://github.com/Meeta-factor) · 制御工学専攻の学生 · [MIT ライセンス](LICENSE)
