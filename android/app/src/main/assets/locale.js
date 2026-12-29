'use strict';
// Source strings are also the zh-CN fallback. Only translate UI strings, never model data.
const messages = {
  "模型库": ["Models", "モデル集"],
  "关闭模型库": ["Close model library", "モデル集を閉じる"],
  "搜索模型": ["Search models", "モデルを検索"],
  "搜索模型、院校、节点或增益": ["Model, school, node or gain", "モデル・大学・ノード・ゲインを検索"],
  "模型分类": ["Model categories", "モデルの分類"],
  "全部": ["All", "すべて"],
  "收藏": ["Favorites", "お気に入り"],
  "我的模型": ["My models", "マイモデル"],
  "考研真题": ["Exams", "院試過去問"],
  "基础模型": ["Basics", "基礎"],
  "经典控制": ["Classical", "古典制御"],
  "多变量系统": ["Multivariable", "多変数系"],
  "工程应用": ["Applied", "応用"],
  "关于与更新": ["About & updates", "このアプリと更新"],
  "保存当前模型": ["Save current", "現在のモデルを保存"],
  "模型名称": ["Model name", "モデル名"],
  "简介（选填）": ["Description (optional)", "説明（任意）"],
  "保存": ["Save", "保存"],
  "另存为": ["Save copy", "別名で保存"],
  "更新模型": ["Update model", "モデルを更新"],
  "编辑信息": ["Edit details", "詳細を編集"],
  "删除模型": ["Delete model", "モデルを削除"],
  "删除": ["Delete", "削除"],
  "删除「{0}」？当前画布不会被清空。": ["Delete “{0}”? Your canvas will stay intact.", "「{0}」を削除しますか？キャンバスはそのまま残ります。"],
  "保存在本机的「我的模型」中。": ["Stored on this device under My models.", "この端末の「マイモデル」に保存します。"],
  "将替换「{0}」的内容。要保留原模型，请另存为。": ["This replaces “{0}”. Save a copy to keep the original.", "「{0}」を上書きします。元のモデルを残すには別名で保存してください。"],
  "请输入模型名称": ["Enter a model name", "モデル名を入力してください"],
  "名称已存在，请换个名称": ["That name is in use. Choose another.", "別のモデル名を入力してください"],
  "请先添加节点或支路": ["Add a node or branch first.", "先にノードまたは枝を追加してください"],
  "本机保存失败，请检查存储空间后重试。": ["Could not save. Check device storage and retry.", "保存できません。空き容量を確認してください。"],
  "没有匹配的模型": ["No matching models", "一致するモデルはありません"],
  "点卡片上的星标即可收藏模型": ["Tap a star to add a favorite.", "星をタップしてお気に入りに追加できます"],
  "点下方「保存当前模型」即可保留画布和支路": ["Tap Save current to keep the canvas and branches.", "下の保存ボタンでキャンバスと枝を保存できます"],
  "收藏模型": ["Add to favorites", "お気に入りに追加"],
  "取消收藏": ["Remove from favorites", "お気に入りから削除"],
  "拖动公式或节点名微调位置": ["Drag formulas or labels to adjust.", "数式やラベルをドラッグして調整"],
  "重置标注": ["Reset labels", "位置を戻す"],
  "论文插图": ["Export figure", "論文用の図"],
  "印刷配色": ["Print palette", "印刷用の配色"],
  "海蓝赤铜": ["Sea & copper", "紺と銅色"],
  "纯黑": ["Black", "黒一色"],
  "松绿藤紫": ["Pine & violet", "深緑と紫"],
  "文件格式": ["Format", "形式"],
  "PDF · 矢量": ["PDF · Vector", "PDF · ベクター"],
  "SVG · 矢量": ["SVG · Vector", "SVG · ベクター"],
  "PNG · 位图": ["PNG · Raster", "PNG · 画像"],
  "印刷宽度": ["Print width", "印刷幅"],
  "单栏 · 85 mm": ["Single · 85 mm", "1段 · 85 mm"],
  "中幅 · 120 mm": ["Medium · 120 mm", "中幅 · 120 mm"],
  "双栏 · 180 mm": ["Double · 180 mm", "2段 · 180 mm"],
  "分辨率": ["Resolution", "解像度"],
  "公式大小": ["Math size", "数式サイズ"],
  "紧凑": ["Compact", "小"],
  "标准": ["Standard", "標準"],
  "大号": ["Large", "大"],
  "透明背景": ["Transparent", "背景を透明に"],
  "保留高亮": ["Keep highlight", "強調を保持"],
  "保存插图": ["Save figure", "図を保存"],
  "正在生成插图…": ["Preparing figure…", "図を作成中…"],
  "请先填写完整的支路和增益。": ["Complete the branches and gains first.", "枝とゲインをすべて入力してください。"],
  "请检查公式或节点名，无法生成插图。": ["Cannot render the figure. Check gains and node names.", "作図できません。ゲインとノード名を確認してください。"],
  "文件过大，请减小宽度或使用矢量格式。": ["Image too large. Reduce width or choose a vector format.", "画像が大きすぎます。幅を小さくするかベクター形式を選んでください。"],
  "保存失败，请重新选择保存位置。": ["Could not save. Choose a different location.", "保存できません。保存先を変更してください。"],
  "插图已保存": ["Figure saved", "図を保存しました"],
  "标注较密，请检查预览或调整节点位置。": ["Check crowded labels or move nodes before exporting.", "ラベルの重なりを確認し、必要に応じてノードを移動してください。"],
  "字号较小，建议加宽或放大公式。": ["Small type. Increase width or math size.", "文字が小さいため、幅または数式サイズを大きくしてください。"],
  "语言": ["Language", "言語"],
  "选择语言": ["Choose language", "言語を選択"],
  "跟随系统": ["System default", "システム設定"],
  "切换主题": ["Change theme", "テーマを切り替え"],
  "切换主题，当前": ["Current theme · ", "現在のテーマ · "],
  "检查更新": ["Updates", "更新"],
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
  "无法解析 CSV": ["Could not parse the CSV file.", "CSV を解析できません。"],
  "可用节点：": ["Available nodes: ", "使用可能なノード："],
  "输入与输出各填 1 至 5 个不同的已有节点，两组不能重叠。": ["Select 1–5 existing nodes per group. Do not repeat a node within or across groups.", "入出力それぞれに既存のノードを1～5個指定してください。同じノードは重複して使えません。"],
  "撤销画图": ["Undo drawing", "編集を取り消す"],
  "自绘信号流图": ["Custom graph", "作成した信号流れ図"],
  "空白模型": ["New model", "新規モデル"],
  " · 已编辑": [" · Edited", " · 編集済み"],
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
