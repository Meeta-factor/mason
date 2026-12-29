'use strict';
// Source strings are also the zh-CN fallback. Only translate UI strings, never model data.
const messages = {
  "语言": ["Language", "言語"],
  "选择语言": ["Choose language", "言語を選択"],
  "跟随系统": ["System default", "システム設定"],
  "切换主题": ["Change theme", "テーマを切り替え"],
  "切换主题，当前": ["Current theme · ", "現在のテーマ · "],
  "检查更新": ["Updates", "更新"],
  "算例库 ˅": ["Examples ˅", "例題 ˅"],
  "外观主题": ["Appearance", "外観"],
  "关闭主题设置": ["Close theme settings", "テーマ設定を閉じる"],
  "浅色": ["Light", "ライト"],
  "深色": ["Dark", "ダーク"],
  "导入 YAML 样式文件": ["Import YAML style", "YAML スタイルを読み込む"],
  "自定义样式": ["Customize style", "スタイルの編集"],
  "取消配色": ["Cancel color changes", "色の変更を取り消す"],
  "支路颜色预览": ["Branch color preview", "枝の色のプレビュー"],
  "正向": ["Forward", "順方向"],
  "返回": ["Return", "戻り"],
  "高亮": ["Highlight", "強調"],
  "节点名称": ["Node labels", "ノード名"],
  "全部显示": ["Show all", "すべて表示"],
  "仅输入输出": ["Inputs & outputs", "入出力のみ"],
  "全部隐藏": ["Hide all", "すべて非表示"],
  "选择要调整的颜色": ["Choose a color to edit", "変更する色を選択"],
  "主色": ["Accent", "基本色"],
  "图背景": ["Canvas", "背景"],
  "常用颜色": ["Color presets", "プリセットカラー"],
  "红色": ["Red", "赤"],
  "绿色": ["Green", "緑"],
  "蓝色": ["Blue", "青"],
  "恢复默认": ["Reset", "初期設定に戻す"],
  "保存样式": ["Save style", "保存"],
  "算例库": ["Examples", "例題一覧"],
  "关闭算例库": ["Close examples", "例題一覧を閉じる"],
  "搜索算例": ["Search examples", "例題を検索"],
  "搜索文件名、节点或增益": ["Search files, nodes or gains", "ファイル名・ノード・ゲインで検索"],
  "载入后可撤销一次": ["You can undo once", "読み込み後は1回だけ元に戻せます"],
  "＋ 空白模型": ["＋ New model", "＋ 新規モデル"],
  "撤销载入": ["Undo load", "読込を取り消す"],
  "信号流图": ["Signal flow graph", "信号流れ図"],
  "全屏": ["Expand", "全画面"],
  "退出全屏": ["Exit full screen", "全画面表示を終了"],
  "×　退出": ["× Exit", "× 閉じる"],
  "正向支路": ["Forward", "順方向の枝"],
  "返回支路": ["Return", "戻りの枝"],
  "随输入更新": ["Live preview", "自動更新"],
  "缩小": ["Zoom out", "縮小"],
  "放大": ["Zoom in", "拡大"],
  "适应全图": ["Fit to screen", "全体表示"],
  "画图编辑": ["Edit graph", "グラフ編集"],
  "取消": ["Cancel", "キャンセル"],
  "完成": ["Done", "完了"],
  "连线": ["Connect", "接続"],
  "移动": ["Move", "移動"],
  "撤销": ["Undo", "元に戻す"],
  "清空": ["Clear", "クリア"],
  "信号流图编辑画布": ["Signal flow graph canvas", "信号流れ図の編集領域"],
  "支路增益": ["Branch gain", "枝のゲイン"],
  "例如 G1 或 -H": ["e.g. G1 or -H", "例：G1 または -H"],
  "节点类型": ["Node type", "ノードの種類"],
  "中间节点": ["Internal node", "中間ノード"],
  "输入节点": ["Input nodes", "入力ノード"],
  "输出节点": ["Output nodes", "出力ノード"],
  "＋ 添加自环": ["＋ Add self-loop", "＋ 自己ループを追加"],
  "删除": ["Delete", "削除"],
  "确定": ["OK", "決定"],
  "导入 CSV": ["Import CSV", "CSV 読込"],
  "导出 CSV": ["Export CSV", "CSV 出力"],
  "支路表": ["Branches", "枝の一覧"],
  "＋ 添加支路": ["＋ Add branch", "＋ 枝を追加"],
  "起点": ["From", "始点"],
  "终点": ["To", "終点"],
  "增益": ["Gain", "ゲイン"],
  "用 Shannon–Happ 复核": ["Verify with Shannon–Happ", "Shannon–Happ 法で検算"],
  "怎么输入模型？": ["How do I enter a model?", "モデルの入力方法"],
  "复制纯文本": ["Copy text", "テキストをコピー"],
  "查看 LaTeX 源码": ["Show LaTeX source", "LaTeX ソースを表示"],
  "求解过程": ["Solution steps", "計算手順"],
  "选择通道": ["Select channel", "入出力ペアを選択"],
  "插入下标": ["Insert subscript", "下付き文字を挿入"],
  "下标": ["Subscript", "下付き"],
  "求解传递函数": ["Solve", "伝達関数を求める"],
  "←　返回编辑": ["← Edit", "← 編集に戻る"],
  "复制 LaTeX": ["Copy LaTeX", "LaTeX をコピー"],
  "导入本地 CSV": ["Import local CSV", "端末から CSV を読み込む"],
  "取消导入": ["Cancel import", "読み込みをキャンセル"],
  "请确认输入、输出节点与顺序。反馈系统的输出也可能连接到其他节点。": ["Check the input and output nodes and their order. In a feedback system, an output can also feed another node.", "入出力ノードとその順序を確認してください。フィードバック系の出力は他のノードにも接続されることがあります。"],
  "载入模型": ["Load model", "モデルを読み込む"],
  "版本更新": ["App updates", "アプリの更新"],
  "关闭": ["Close", "閉じる"],
  "在浏览器中下载新版": ["Download in browser", "ブラウザで最新版をダウンロード"],
  "启动时自动检查更新": ["Check for updates on startup", "起動時に更新を確認"],
  "自动检查每 24 小时最多一次。仅向 GitHub 查询版本，不上传模型。下载和安装需手动确认。": ["Checks GitHub at most once every 24 hours. Your model stays on this device. You confirm downloads and installation.", "自動確認は24時間に1回までです。GitHub にはバージョンのみを問い合わせ、モデルは送信しません。ダウンロードとインストールには確認が必要です。"],
  "查看发布页 ↗": ["Releases ↗", "リリース一覧 ↗"],
  "重新检查": ["Check again", "再確認"],
  "删除此支路": ["Delete branch", "この枝を削除"],
  "在下方添加第一条支路": ["Add a branch below", "下の表に枝を追加してください"],
  "复制此通道 LaTeX": ["Copy channel LaTeX", "この入出力ペアの LaTeX をコピー"],
  "回路 · ": ["Loops · ", "ループ · "],
  "回路和前向通路按同向支路的合计增益计算。": ["Loops and paths use the sum of parallel branch gains.", "ループと順方向経路の計算には、同じ向きの並列枝のゲインの和を使います。"],
  "互不接触组合": ["Non-touching loop combinations", "互いに接しないループの組み合わせ"],
  "前向通路 · ": ["Forward paths · ", "順方向経路 · "],
  "Mason 增益公式": ["Mason’s gain formula", "メイソンのゲイン公式"],
  "无前向通路，该通道传递函数为 0。": ["No forward path. The transfer function is zero.", "順方向経路がないため、この入出力間の伝達関数は 0 です。"],
  "出 / 入": ["Out / In", "出力 / 入力"],
  "传递矩阵": ["Transfer matrix", "伝達関数行列"],
  "传递函数": ["Transfer function", "伝達関数"],
  "点选通道查看公式 · 底栏复制完整矩阵": ["Tap a channel for its formula. Copy the full matrix below.", "入出力ペアをタップすると式が表示されます。下のボタンで行列全体をコピーできます。"],
  "行 · ": ["Rows · ", "行 · "],
  "　列 · ": ["  Columns · ", "　列 · "],
  "正在本机求解…": ["Solving on device…", "端末で計算中…"],
  "节点 {0} 没有连接，请在画图编辑里连线或删除。": ["Node {0} is disconnected. Connect or delete it in Edit graph.", "ノード {0} は未接続です。グラフ編集で接続または削除してください。"],
  "报错": ["Error", "エラー"],
  "没有匹配的用例，请试试文件名或节点名。": ["No matches. Try a file or node name.", "一致する例題がありません。ファイル名やノード名で検索してください。"],
  " 项": [" examples", " 件"],
  "无法解析 CSV": ["Could not parse the CSV file.", "CSV を解析できません。"],
  "可用节点：": ["Available nodes: ", "使用可能なノード："],
  "输入与输出各填 1 至 5 个不同的已有节点，两组不能重叠。": ["Select 1–5 existing nodes per group. Do not repeat a node within or across groups.", "入出力それぞれに既存のノードを1～5個指定してください。同じノードは重複して使えません。"],
  "撤销画图": ["Undo drawing", "編集を取り消す"],
  "自绘信号流图": ["Custom graph", "作成した信号流れ図"],
  "空白模型": ["New model", "新規モデル"],
  " · 已编辑": [" · Edited", " · 編集済み"],
  "预期报错 · ": ["Expected error · ", "エラー例 · "],
  "本地 CSV · 不上传文件": ["Local CSV · Kept on device", "端末内の CSV · 外部送信なし"],
  "正在检查 GitHub 上的版本…": ["Checking GitHub for updates…", "GitHub で更新を確認中…"],
  "发现新版本 v": ["New version v", "新しいバージョン v"],
  "当前已是最新版本。": ["You’re up to date.", "最新バージョンです。"],
  "发布页暂时没有可用的 Android 安装包。": ["No Android package is available yet.", "Android 版はまだ公開されていません。"],
  "GitHub 暂时限制了请求次数，请稍后再试。": ["GitHub request limit reached. Try again later.", "GitHub のリクエスト上限に達しました。しばらくしてから再試行してください。"],
  "无法连接更新服务，请检查网络后重试。离线求解仍然可用。": ["Could not check for updates. Check your connection and try again. Offline solving is still available.", "更新を確認できません。接続を確認して再試行してください。オフラインでの計算は引き続き可能です。"],
  "有新版本": ["Update", "新版あり"],
  "界面主色": ["Accent color", "テーマカラー"],
  "信号流图背景": ["Graph background", "グラフの背景"],
  "选中高亮": ["Selection", "選択時の強調色"],
  "与图背景颜色接近。": [" — low contrast against the graph background.", " は背景色に近い色です。"],
  "请输入六位十六进制颜色值，例如 #3562D5": ["Enter six hex digits, e.g. #3562D5.", "6桁の16進数で入力してください（例：#3562D5）。"],
  "左右滑动查看": ["Swipe to scroll", "左右にスクロール"],
  "第 {0} 行": ["Row {0}", "{0} 行目"],
  "入": ["In", "入"],
  "出": ["Out", "出"],
  "　输入 ": ["　In ", "　入力 "],
  "　输出 ": ["　Out ", "　出力 "],
  "拖动节点调整位置，拖动空白处平移画布。": ["Drag a node to move it. Drag empty space to pan.", "ノードをドラッグして移動します。余白をドラッグすると表示範囲が移動します。"],
  "点空白处加节点，拖到另一节点连线。点节点设端口，点支路改增益。": ["Tap to add a node. Drag between nodes to connect. Tap a node to set its role or a branch to edit its gain.", "余白をタップしてノードを追加し、ノード間をドラッグして接続します。ノードをタップして入出力を設定し、枝をタップしてゲインを変更します。"],
  "已清空，可撤销。第一个节点默认为输入，最后一个为输出。": ["Cleared. Tap Undo to restore. The first node is the input and the last is the output by default.", "クリアしました。元に戻せます。初期設定では最初のノードが入力、最後が出力です。"],
  "请先补齐或删除起点、终点不完整的支路。": ["Complete or remove branches with missing endpoints first.", "始点または終点が空欄の枝を補完または削除してください。"],
  "最多 64 个节点": ["Up to 64 nodes.", "ノードは最大64個です。"],
  "两个节点太近，请点远一点。": ["Too close to another node. Tap farther away.", "他のノードから少し離れた場所をタップしてください。"],
  "删除节点及连线": ["Delete node and links", "ノードと枝を削除"],
  "删除支路": ["Delete branch", "枝を削除"],
  "节点 ": ["Node ", "ノード "],
  "每组最多 5 个端口": ["Up to 5 ports per group.", "入出力はそれぞれ最大5個です。"],
  "最多 32 条支路。": ["Up to 32 branches.", "枝は最大32本です。"],
  "新支路": ["New branch", "新しい枝"],
  "请输入增益": ["Enter a gain.", "ゲインを入力してください。"],
  "请拖到目标节点上松手。": ["Release on the target node.", "接続先のノード上で指を離してください。"],
  "GitHub · CSV 模型": ["GitHub · CSV models", "GitHub · CSV モデル"],
  "GitHub · README 与网页": ["GitHub · README and web", "GitHub · README とウェブ版"],
  "GitHub · 早期单元测试": ["GitHub · Early unit tests", "GitHub · 初期の単体テスト"],
  "Android · 基础与边界": ["Android · Basics and edge cases", "Android · 基本例と境界条件"],
  "输入校验 · 预期报错": ["Validation · Expected errors", "入力チェック · エラー例"],
  "load.csv · 双区域负荷频率控制": ["load.csv · Two-area load frequency control", "load.csv · 2地域の負荷周波数制御"],
  "ex.csv · 双通道交叉耦合": ["ex.csv · Two coupled channels", "ex.csv · 2チャネル間の干渉"],
  "ex2.8.csv · 例 2.8 · 三环反馈": ["ex2.8.csv · Example 2.8 · Three feedback loops", "ex2.8.csv · 例 2.8 · 3重フィードバック"],
  "loop3.csv · 三个互不接触的回路": ["loop3.csv · Three non-touching loops", "loop3.csv · 互いに接しない3つのループ"],
  "data.csv · 动态增益与双支路": ["data.csv · Dynamic gains and two branches", "data.csv · 動的ゲインと2本の枝"],
  "test · 2 × 2 传递矩阵": ["test · 2 × 2 transfer matrix", "test · 2 × 2 伝達関数行列"],
  "Shannon–Happ · 单回路": ["Shannon–Happ · Single loop", "Shannon–Happ · 単一ループ"],
  "shannon.ipynb · P 与 H": ["shannon.ipynb · P and H", "shannon.ipynb · P と H"],
  "shannon.ipynb · 按输出编号排列": ["shannon.ipynb · In output order", "shannon.ipynb · 出力番号順"],
  "control · 一阶传递矩阵": ["control · First-order transfer matrix", "control · 1次系の伝達関数行列"],
  "control · 第一通道": ["control · First channel", "control · 第1チャネル"],
  "control · 控制与扰动": ["control · Control and disturbance", "control · 制御と外乱"],
  "control · 控制通道": ["control · Control channel", "control · 制御チャネル"],
  "control · 扰动通道": ["control · Disturbance channel", "control · 外乱チャネル"],
  "双反馈回路": ["Two feedback loops", "二重フィードバック"],
  "一阶反馈系统": ["First-order feedback system", "1次フィードバック系"],
  "两级串联": ["Two stages in series", "2段直列接続"],
  "一阶环节 10/(s+2)": ["First-order element 10/(s+2)", "1次要素 10/(s+2)"],
  "简单串联": ["Simple cascade", "直列接続"],
  "正反馈": ["Positive feedback", "正帰還"],
  "两个不接触自环": ["Two non-touching self-loops", "互いに接しない2つの自己ループ"],
  "扰动注入节点": ["Disturbance injection node", "外乱入力ノード"],
  "对角传递矩阵": ["Diagonal transfer matrix", "対角伝達関数行列"],
  "单环负反馈": ["Single-loop negative feedback", "単一ループの負帰還"],
  "双反馈 · a / b": ["Dual feedback · a / b", "二重フィードバック · a / b"],
  "互不接触回路": ["Non-touching loops", "互いに接しないループ"],
  "二阶系统": ["Second-order system", "2次系"],
  "非平凡余因子": ["Nontrivial cofactor", "非自明な余因子"],
  "零传递通道": ["Zero transfer channel", "伝達がゼロのチャネル"],
  "小数与有理数": ["Decimals and fractions", "小数と分数"],
  "已有反向支路": ["Existing reverse branch", "既存の逆方向の枝"],
  "同向平行支路与负反馈": ["Parallel branches with negative feedback", "並列枝と負帰還"],
  "行列式为零": ["Zero determinant", "行列式がゼロ"],
  "属性访问": ["Attribute access", "属性参照"],
  "函数调用": ["Function call", "関数呼び出し"],
  "索引访问": ["Indexing", "インデックス参照"],
  "零分母": ["Zero denominator", "分母がゼロ"],
  "指数过大": ["Exponent too large", "指数が大きすぎる"],
  "异常数值": ["Invalid number", "不正な数値"],
  "空增益": ["Missing gain", "ゲイン未入力"],
  "增益最多 100 个字符": ["A gain can have at most 100 characters.", "ゲインは100文字以内で入力してください。"],
  "请用字母、数字、括号和 + - * / ^ 输入增益": ["Use letters, digits, parentheses and + - * / ^ for gains.", "ゲインには英数字、括弧、+ - * / ^ を使ってください。"],
  "分母不能为零": ["The denominator cannot be zero.", "分母は 0 にできません。"],
  "指数须为 −12 到 12 的整数": ["The exponent must be an integer from −12 to 12.", "指数は −12～12 の整数にしてください。"],
  "零不能取负次幂": ["Zero cannot have a negative exponent.", "0 の負のべき乗は定義されません。"],
  "请先合并嵌套的幂次": ["Simplify nested powers first.", "入れ子のべき乗を先に整理してください。"],
  "不支持该表达式，乘法请写成 G1*G2": ["Unsupported expression. Write products as G1*G2.", "未対応の式です。積は G1*G2 と書いてください。"],
  "检查括号和运算符，例如 1/(s+1)": ["Check parentheses and operators, e.g. 1/(s+1).", "括弧と演算子を確認してください（例：1/(s+1)）。"],
  "表达式过长，请先化简": ["Expression too long. Simplify it first.", "式が長すぎます。先に簡略化してください。"],
  "输入和输出各填 1 至 5 个不同节点，用逗号分隔": ["Enter 1–5 distinct nodes for each port group, separated by commas.", "入出力それぞれに異なるノードを1～5個、コンマ区切りで指定してください。"],
  "输入和输出不能使用同一节点": ["Inputs and outputs cannot share a node.", "入出力に同じノードは使えません。"],
  "请设置 1 至 32 条支路": ["Enter 1–32 branches.", "枝を1～32本指定してください。"],
  "第 {0} 行节点需填 1 至 12 个字母、数字、汉字、假名或下划线": ["Row {0}: use 1–12 letters, digits, CJK characters, kana or underscores for node names.", "{0} 行目：ノード名は英数字、漢字、かな、アンダースコアで1～12文字にしてください。"],
  "第 {0} 行增益有误，{1}": ["Row {0}, invalid gain: {1}", "{0} 行目のゲインが不正です。{1}"],
  "支路中找不到节点 {0}": ["Node {0} does not occur in any branch.", "ノード {0} が枝に見つかりません。"],
  "简单回路超过 10 个，请先合并部分支路": ["More than 10 simple loops. Combine some branches first.", "単純ループが10個を超えています。一部の枝を先にまとめてください。"],
  "系统行列式 Δ 为零，无法得到唯一传递函数": ["The determinant Δ is zero. There is no unique transfer function.", "行列式 Δ が 0 のため、伝達関数が一意に定まりません。"],
  "{0} 超过 32 条前向通路，请简化模型": ["{0} has more than 32 forward paths. Simplify the model.", "{0} の順方向経路が32本を超えています。モデルを簡略化してください。"],
  "零传递，跳过复核": ["Zero transfer, verification skipped", "伝達がゼロのため検算を省略"],
  "闭图回路过多，跳过复核": ["Too many loops in the closed graph, verification skipped", "閉グラフのループ数が多いため検算を省略"],
  "两种算法一致": ["Both methods agree", "両手法の結果が一致"],
  "结果待核对": ["Check the results", "結果を要確認"],
  "结果待核对，Shannon–Happ 得到 {0}": ["Check the result. Shannon–Happ gave {0}", "結果を要確認。Shannon–Happ 法の結果は {0}"],
  "Shannon–Happ 未求出结果": ["Shannon–Happ returned no result", "Shannon–Happ 法で解が得られませんでした"],
  "请先添加 1 至 32 条支路": ["Add 1–32 branches first.", "枝を1～32本追加してください。"],
  "第 {0} 行支路尚未填写完整": ["Complete the branch in row {0}.", "{0} 行目の枝に未入力の項目があります。"],
  "CSV 为空或超过 256 KiB": ["CSV file is empty or exceeds 256 KiB.", "CSV が空か、256 KiB を超えています。"],
  "请选择文本 CSV 文件（UTF-8、GB18030 或 UTF-16 BOM）": ["Select a CSV file encoded as UTF-8, GB18030 or UTF-16 with BOM.", "UTF-8、GB18030 または BOM 付き UTF-16 の CSV を選んでください。"],
  "CSV 缺少表头": ["Missing CSV header.", "CSV のヘッダーがありません。"],
  "表头必须各有一个起点、终点、增益列（start,end,gain）": ["Include exactly one column each for start, end and gain.", "始点、終点、ゲインの列を1つずつ指定してください（start,end,gain）。"],
  "CSV 端口列不完整或重复": ["CSV port columns are missing or duplicated.", "CSV の入出力列に不足または重複があります。"],
  "CSV 第 {0} 行列数与表头不一致": ["CSV row {0} has a different column count from the header.", "CSV の {0} 行目の列数がヘッダーと異なります。"],
  "最多导入 32 条支路": ["Import up to 32 branches.", "読み込める枝は最大32本です。"],
  "CSV 端口只应填写在首条支路": ["Specify CSV ports on the first branch only.", "CSV の入出力は最初の枝の行にのみ記入してください。"],
  "CSV 第 {0} 行节点名称不符合输入规则": ["Invalid node name in CSV row {0}.", "CSV の {0} 行目のノード名が不正です。"],
  "CSV 第 {0} 行增益有误：{1}": ["CSV row {0}, invalid gain: {1}", "CSV の {0} 行目のゲインが不正です。{1}"],
  "CSV 没有支路": ["No branches found in the CSV file.", "CSV に枝がありません。"],
  "CSV 输入输出须为不同的已有节点": ["CSV inputs and outputs must be distinct existing nodes.", "CSV の入出力には既存の異なるノードを指定してください。"],
  "请使用 YAML 键值对": ["Use YAML key–value pairs.", "YAML のキーと値の組を使用してください。"],
  "第 {0} 行包含未知字段": ["Unknown field on line {0}.", "{0} 行目に不明な項目があります。"],
  "第 {0} 行重复定义了 {1}": ["Duplicate key {1} on line {0}.", "{0} 行目で {1} が重複しています。"],
  "样式文件为空或超过 16 KiB": ["Style file is empty or exceeds 16 KiB.", "スタイルファイルが空か、16 KiB を超えています。"],
  "仅支持 version: 1": ["Only version: 1 is supported.", "version: 1 のみ対応しています。"],
  "node_labels 请填写 all、ports 或 none": ["Set node_labels to all, ports or none.", "node_labels は all、ports、none のいずれかにしてください。"],
  "colors 下至少需要一种颜色": ["Specify at least one color under colors.", "colors に1色以上指定してください。"],
  "{0} 请使用带引号的六位颜色值，例如 \"#237C93\"": ["For {0} use a quoted hex color such as \"#237C93\".", "{0} には \"#237C93\" のように引用符付きの6桁の色を指定してください。"],
  "请使用 UTF-8 编码的 YAML 文件": ["Select a UTF-8 YAML file.", "UTF-8 の YAML ファイルを選択してください。"],
  "YAML 格式有误，请检查缩进、引号和字段层级": ["Invalid YAML. Check indentation, quotes and nesting.", "YAML が不正です。インデント、引用符、階層を確認してください。"],
  "点「画图编辑」即可直接绘图。点空白处添加节点，拖动连线，点节点改端口，点支路编辑增益。点「完成」自动填写下方表格，点「导出 CSV」选择保存位置。也可以手动输入，每行填一条有向支路。相同名称表示同一节点。在外观主题的「自定义样式」里可隐藏节点名，支路表仍需填写起点和终点。节点和增益都支持下标，例如 R1、R_1、R_{1}、R₁ 表示同一名称。字母下标可写 G_in 或 H_{1b}。乘法写成 G1*G2，反馈用负号，例如 -H。支持 1/(s^2+2*s+1) 这样的有理式，指数范围为 −12 到 12。同向平行支路可以分行输入，求解时自动相加。多个输入或输出每行一个，也可用逗号隔开，如 R1,R2。点击连线、箭头或增益公式高亮支路，再点一次或点空白处取消。全屏时可双指缩放，单指拖动。模型保存在本机，载入示例会替换当前草稿。": ["In Edit graph, tap empty space to add a node and drag between nodes to connect them. Tap a node to set its role or a branch to edit its gain. Done fills the table. Use Export CSV to save a file. You can also enter one directed branch per row. Matching names refer to the same node. Hide labels under Appearance › Customize style. The table still needs both endpoints. R1, R_1, R_{1} and R₁ are equivalent in node names and gains. Try G_in or H_{1b} for letter subscripts. Use G1*G2 for products, -H for negative feedback and 1/(s^2+2*s+1) for rational expressions. Exponents must be integers from −12 to 12. Enter parallel branches on separate rows. Their gains are added when solving. Separate multiple inputs or outputs with commas or new lines, e.g. R1,R2. Tap a branch, arrow or gain to highlight it. Tap again or tap empty space to clear. In full screen, pinch to zoom and drag to pan. Models stay on this device. Loading an example replaces your draft.", "「グラフ編集」で余白をタップするとノードが追加されます。ノード間をドラッグして接続し、ノードをタップして入出力を設定します。枝をタップするとゲインを編集できます。「完了」で表に反映し、「CSV 出力」で保存先を選択します。表には有向枝を1行に1本ずつ入力することもできます。同じ名前は同じノードを表します。「外観」の「スタイルの編集」でノード名を非表示にしても、表には始点と終点が必要です。ノード名とゲインでは R1、R_1、R_{1}、R₁ は同じ意味です。英字の添字は G_in、H_{1b} と書けます。積は G1*G2、負帰還は -H、有理式は 1/(s^2+2*s+1) のように入力してください。指数は −12～12 の整数です。同じ向きの並列枝は別々の行に入力します。計算時にゲインが加算されます。複数の入力や出力は改行またはコンマで区切ります（例：R1,R2）。枝、矢印、ゲインをタップすると強調表示され、もう一度タップするか余白をタップすると解除されます。全画面では2本指で拡大・縮小、1本指で移動できます。モデルは端末に保存されます。例題を読み込むと現在の下書きが置き換わります。"],
  "输入端": ["Input", "入力ノード"],
  "输出端": ["Output", "出力ノード"],
};

// Android stores the override separately from the diagram and style preferences.
const languagePanel=document.getElementById('languagePanel');
const languageOptions=[...languagePanel.querySelectorAll('input')];
let language;
function tr(key,...args){
  const entry=messages[key];
  const value=(language==='en'?entry?.[0]:language==='ja'?entry?.[1]:null)??key;
  return args.length?value.replace(/\{(\d+)\}/g,(_,i)=>args[i]):value;
}
function listSeparator(){return language==='en'?', ':'、';}
function branchCount(n){
  if(language==='en') return n+(n===1?' branch':' branches');
  return language==='ja'?'枝 '+n:n+' 条支路';
}
function graphCount(n,b){
  if(language==='zh') return n+' 节点 · '+b+' 支路';
  const nodes=language==='ja'?'ノード '+n:n+(n===1?' node':' nodes');
  return nodes+' · '+branchCount(b);
}

// The offline Python API returns Chinese diagnostics. Parse only its known
// formats. Never translate captured node names, keys, or symbolic expressions.
const diagnostics=Object.keys(messages).filter(key=>key.includes('{0}')).map(key=>{
  const parts=key.split(/\{\d+\}/).map(s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&'));
  return [key,new RegExp('^'+parts.join('(.+?)')+'$')];
});
function bridgeMessage(text){
  if(!text||language==='zh') return text;
  if(Object.prototype.hasOwnProperty.call(messages,text)) return tr(text);
  for(const [key,re] of diagnostics){
    const match=re.exec(text);
    if(!match) continue;
    if(key.includes('增益有误')) match[2]=tr(match[2]);
    return tr(key,...match.slice(1));
  }
  return text;
}

// Capture only the original template, before any model, filenames or math are inserted.
const staticLabels=[];
for(const el of document.body.querySelectorAll('*:not(script):not(style)')){
  for(const node of el.childNodes){
    if(node.nodeType!==Node.TEXT_NODE) continue;
    const raw=node.data, key=raw.trim();
    if(Object.prototype.hasOwnProperty.call(messages,key))
      staticLabels.push(()=>{node.data=raw.replace(key,()=>tr(key));});
  }
  for(const attr of ['aria-label','placeholder']){
    const key=el.getAttribute(attr);
    if(key && Object.prototype.hasOwnProperty.call(messages,key))
      staticLabels.push(()=>el.setAttribute(attr,tr(key)));
  }
}
function applyLanguage(mode){
  const locale=mode==='system'?(Mason.systemLanguage?.()||'zh'):mode;
  language=['zh','ja'].includes(locale)?locale:'en';
  document.documentElement.lang=language==='zh'?'zh-CN':language;
  for(const update of staticLabels) update();
  for(const option of languageOptions) option.checked=option.value===mode;
}
applyLanguage(Mason.language?.()||'system');
