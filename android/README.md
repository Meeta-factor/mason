# Mason Solver for Android

这是可离线使用的 Android 测试版。安装后直接启动，所有计算均在设备上完成。从 0.3.0 起，应用申请网络权限用于查询版本。WebView 仍然阻止网络加载，求解和排版均可离线使用。默认构建面向 Pixel 7 等 ARM64 设备，最低 Android 8.0，推荐使用新版 Android System WebView。

## 界面与启动动画（0.12.0）

冷启动时，五个节点依次亮起，正向支路绘出 M，返回支路闭合。动画约 1.2 秒，轻触即可跳过。关闭系统动画或开启减少动态效果时跳过应用内动画。切回应用、旋转屏幕及恢复文件选择流程时不重播。Android 12 及以上的系统启动画面由系统管理。

- 顶栏从左到右依次为语言、主题、检查更新和模型库。更新图标上的橙点表示有新版本。
- 图上方显示输入输出类型，例如 SISO 或 MIMO。有下拉箭头时点模型名可展开简介，再点收起。
- 图下方保留画图编辑、导入 CSV 和导出 CSV。点图中箭头或公式可定位支路，点右下角「论文插图」可导出。横屏宽度足够时，左侧显示图，右侧显示编辑区或求解结果。

## 论文插图 / Export figure / 論文用の図（0.11.0）

在普通视图点信号流图右下角的「论文插图」。选择配色、印刷宽度、公式大小和节点名的显示方式，检查预览，再点「保存插图」选择本机文件位置。预览支持 2× 放大和拖动标注。切换节点名显示方式或公式大小会重新排版，关闭面板会清除微调。图中有选中支路时可勾选「保留高亮」。导出不改动草稿、主题、求解输入或 CSV。

- PDF 适合 LaTeX 的 `\includegraphics`，单页尺寸以毫米设定。纯黑方案使用灰度绘图指令。
- SVG 按支路、箭头、增益和节点拆分路径，便于在矢量软件中调整。SVG 和 PDF 都将公式转为轮廓，无法直接作为文字编辑。无需安装 KaTeX 字体。
- PNG 支持 300 或 600 dpi，写入物理像素密度。为控制内存，位图上限为 1400 万像素，高度上限为 8192 像素。文件过大时可减小宽度或选用矢量格式。

印刷宽度预设为 85、120、180 mm，请按目标期刊调整。密集交叉图要检查标注归属及最终字号。导出沿用当前节点位置，图中增益无需先求解。绘图预览不会检查模型数学有效性。KaTeX 字形在构建时由 JDK 提取，中文及日文节点使用设备字体轮廓。

## 语言 / Language / 言語（0.10.0）

点击顶部地球图标，选择「跟随系统」、简体中文、English 或日本語。默认跟随系统，其他系统语言使用英文。设置保存在本机，切换时保留模型、选中的支路及求解通道。

Tap the globe to change the interface language. In **Edit graph**, tap empty space to add a node and drag between nodes to connect them. Tap a branch to edit its gain. Tap **Done**, then **Solve**.

画面上部の地球アイコンから言語を選べます。「グラフ編集」で余白をタップしてノードを追加し、ノード間をドラッグして接続します。枝をタップしてゲインを編集し、「完了」→「伝達関数を求める」を選びます。

节点名支持汉字、平假名和片假名，增益变量仍使用英文字母。导入 CSV 还可使用「始点,終点,ゲイン」表头。导出时保留通用英文表头和端口顺序，YAML 键、公式和模型数据不随界面语言改变。

## 画图编辑与导出 CSV（0.9.0）

在信号流图下点「画图编辑」。可以接着编辑现有模型，或点「清空」从零画图。「撤销」可恢复最近的改动，「取消」放弃本次画图，「完成」把节点位置和支路存入本机草稿并更新支路表。

1. 在「连线」模式点空白处创建节点，程序依次分配 x1、x2 等名称。新建图默认首节点为输入、末节点为输出。
2. 从起点拖到终点，松手后确认或修改增益。相同两点之间可重复连线。点曲线或公式可修改增益、删除单条支路。
3. 点节点设置输入、输出或中间节点，也可添加自环或删除该节点及相连的支路。手动改过端口后，新增节点默认为中间节点。多端口按加入各组的顺序排列。
4. 切换到「移动」后拖动节点。大图可拖动空白处平移。编辑时始终显示编号，完成后按主题设置显示。修改支路表中的增益会保留坐标，手动输入新节点名会恢复自动布局。
5. 完成后可直接求解或点「导出 CSV」，在 Android 系统窗口选择保存位置。孤立节点可以暂存在草稿中，求解或导出前需连接或删除。

CSV 使用 UTF-8 编码。前三列为 `start,end,gain`，每条物理支路各占一行。首行数据的 `mason_inputs,mason_outputs` 保存有序端口列表，闭环系统也能恢复输入输出。坐标和配色保存在本机，重新导入 CSV 时自动排图。

## 本地 CSV 导入（0.8.0）

在支路表点「导入 CSV」，通过 Android 系统文件选择器从本地 Downloads 或其他文档提供程序选取 CSV。支持 UTF-8（含 BOM）、GB18030、带 BOM 的 UTF-16。表头 `start,end,gain` 与桌面版相同，也接受 `from,to,weight`、`u,v,G` 或 `起点,终点,增益`；可调整列顺序。确认输入和输出节点及其顺序，然后「载入模型」；反馈图中某些输出并非零出度节点，需手工填写。导入失败或取消不会替换当前草稿；成功载入可撤销一次。文件最大 256 KiB、最多 32 条支路，不申请存储权限，不上传文件。

## 外观主题

点击顶栏的半圆图标，选择「跟随系统」「浅色」或「深色」。首次使用默认跟随系统。应用会在本机记住选择，切换时保留当前草稿、求解结果和支路高亮。

在「外观主题」里点「自定义样式」，分别调整界面主色、信号流图背景、正向支路、返回支路和高亮颜色。可以点选色块、拖动 RGB 滑块或输入六位十六进制颜色值。点「保存样式」后，浅色和深色模式共用已修改的颜色。点「恢复默认」再保存可清除自定义颜色。

「自定义样式 → 节点名称」可选「全部显示」「仅输入输出」「全部隐藏」。隐藏的节点画成小圆点，点击支路仍可查看起点、终点和行号。支路表中仍需填写节点名，相同的名称表示同一个连接点。

### 导入 YAML 样式文件

示例文件可直接下载 [深海蓝](themes/Mason-Ocean.yaml) 和 [浅色图纸](themes/Mason-Paper.yaml)。

点「导入 YAML 样式文件」选择本地 `.yaml` 或 `.yml` 文件，预览后点「保存样式」。关闭预览会放弃修改。使用 UTF-8 编码，文件最大 16 KiB。可单独导入 [教材式节点](themes/Mason-Textbook.yaml)，保留现有配色。顶层 `node_labels` 可填 `all`、`ports` 或 `none`，省略时沿用当前设置。提供 `colors` 时至少保留一个颜色字段。未填写的颜色会恢复为当前模式的默认值。含 `#` 的颜色值需要引号。

```yaml
version: 1
node_labels: ports
colors:
  accent: "#3562D5"       # 界面主色
  background: "#101D39"   # 信号流图背景
  forward: "#70D9FF"      # 正向支路
  reverse: "#FF9E86"      # 返回支路
  highlight: "#FFE16F"    # 高亮
```

## 下标输入与显示

0.7.0 预览版支持在端口、节点和增益中输入单层下标。点输入框后，点底部「下标」插入 `_`，再输入数字或字母。例如 `G_12`、`x_in`、`H_{1b}`。图上的节点和增益、选中支路的两端、通道标题、前向通路和回路都会显示下标。

`R1`、`R_1`、`R_{1}`、`R₁` 表示同一个节点，增益符号也按相同规则合并。若旧模型用 `G1` 和 `G_1` 表示两个不同的变量，请先改名。增益仍使用计算表达式，例如 `G_{12}/(s+1)`，不支持任意 LaTeX 命令。

## 支路公式与高亮

0.6.0 在信号流图中使用离线 KaTeX 排版支路增益。支路表仍填写 `G1/(s^2+1)`、`-H_2` 等计算表达式，图上会显示分式、上标和下标。编辑时尚未写完的表达式会暂时显示原文。公式预览只负责排版，求解仍使用 Python 端的校验与计算。

轻点箭头、连线或公式，选中的支路、增益和两端节点会以黄色突出显示，图顶端显示支路方向和完整增益。同时标出对应的支路表行，方便分别修改平行支路的增益、端点或删除其中一条。点另一条支路切换，点同一条或空白处清除。多条支路交叉时，可以直接点公式。旋转、全屏缩放和拖动保留选中状态，编辑模型或切换算例会清除高亮。

## 信号流图与全屏

从 0.5.0 起，多输入或多输出的模型在图的左侧纵向排列输入，右侧纵向排列输出。输入顺序对应矩阵列，输出顺序对应矩阵行。端口编辑框每行填写一个节点，也可以粘贴以逗号或空格分隔的列表。中间节点按到输出的最短有向距离分层。支路增益的正负以标注为准，颜色只表示连线方向。

点击图右上角「全屏」，可以双指缩放、单指拖动，也可以用底部的加减按钮。「适应全图」会重新居中。横竖屏切换遵循系统旋转设置，全屏时旋转会重新适配全图。点「退出」或按系统返回键回到编辑页或求解结果页。

## 离线模型库（0.13.0）

点右上角「模型库」。内置 40 个可求解模型，保留原有 31 个，新增并联增益、直流电机调速和 7 个考研真题模型。点分类筛选，点星标收藏，点卡片加载，载入后可撤销一次。卡片上的缩略图用于辨认拓扑，点击进入画布查看完整方向和增益。

- 「基础模型」「经典控制」「多变量系统」「工程应用」按用途分类。可用名称、输入输出类型、节点、增益或原始 CSV 文件名检索。
- 「考研真题」包含山东大学 2016 年 908、2018 年 847 和南京理工大学 2017、2022、2023 年 873 的信号流图。仅收录按题意建模的支路和端口。可组合搜索院校、年份、科目和题型，例如「南京理工大学 2023 扰动」。
- 「保存当前模型」将画布布局、节点、支路、端口顺序及复核设置保存到「我的模型」。编辑已存模型后，再点「保存当前模型」可更新或另存为新名称。改名、修改简介和删除都在个人模型的卡片下方。删除前需确认，当前画布保留。
- 收藏与个人模型仅保存在本机应用数据中。清除数据或卸载会删除它们。导出 CSV 可备份支路和端口，不包含手绘坐标和收藏状态。
- 内置模型位于 [examples.json](app/src/main/assets/examples.json)。原有 8 项异常输入移至 [invalid_examples.json](tests/invalid_examples.json)，继续在自动化测试中检查。

- 搜索 `load.csv` 可打开双区域负荷频率控制模型。25 条支路，输入为 PL1、PL2、Pref1、Pref2，输出为 w1、w2、P12、ACE1、ACE2。较长矩阵按输出行、输入列显示通道按钮，点选可查看并复制单个通道的 LaTeX，底栏复制完整矩阵。
- `loop3.ipynb` 读取的是 `ex2.8.csv`，与 `loop3.csv` 的三个互不接触回路分别收录。
- 当前 `data.csv` 没有扰动节点 D。`control.ipynb` 的扰动模型使用 [8467513 版本的 data.csv](https://github.com/Meeta-factor/mason/blob/8467513/mason/tikz/data.csv)，保留当前 CSV 作为单独算例。

## 检查更新

点顶部模型库左侧的圆形箭头查询 [GitHub Releases](https://github.com/Meeta-factor/mason/releases)。可以选择「启动时自动检查更新」，默认关闭。开启后，启动时每 24 小时最多自动查询一次，发现新版后顶部显示「有新版本」。手动检查不受此限制。网络不可用时可继续编辑和求解。查询使用公开的 GitHub 接口，不发送模型或计算结果。

点「在浏览器中下载新版」后，手机浏览器负责下载，用户手动打开 APK 并确认安装。应用不会自动安装或申请安装应用权限。查看发布页也会打开外部浏览器。

### 发布兼容版本

仅推送分支代码不会触发更新。维护者需按以下约定创建 GitHub Release。

1. 递增 `versionCode` 和三段式 `versionName`。例如下一版可使用 `8` 和 `0.8.0`。
2. 构建 ARM64 包，核对包名和签名证书。用于覆盖现有安装的 APK 必须沿用原签名，签名私钥不得提交仓库。可用 Android Build Tools 的 `apksigner verify --print-certs` 比较新旧 APK。
3. 以对应的 Android 提交为目标创建正式发布，标签格式为 `android-v0.8.0`。上传 `MasonSolver-0.8.0-arm64.apk` 或 `MasonSolver-0.8.0-arm64-debug.apk`，版本必须和标签一致。公开测试包应明确标注调试构建。
4. 客户端从最近 100 条发布记录中按数字版本选取最高的兼容条目，忽略草稿、预发布、其他架构和非本仓库下载地址。若没有符合条件的 APK，会明确提示暂无可用安装包。

可用 JDK 17+ 和 `org.json:json:20250517` 在仓库根目录运行更新逻辑测试。将 `JSON_JAR` 指向本地依赖文件。附加 `--live` 可额外访问实际发布接口。

```bash
javac --release 17 -cp "$JSON_JAR" -d build/update-tests android/app/src/main/java/io/github/meetafactor/mason/UpdateClient.java android/tests/UpdateChecks.java
java -cp "build/update-tests:$JSON_JAR" io.github.meetafactor.mason.UpdateChecks
```

## 离线公式排版

0.2.0 使用 KaTeX 排版传递函数、矩阵、各通道结果、回路增益、前向通路、行列式和余因子。较长的公式可在卡片内横向滑动。点「查看 LaTeX 源码」展开最终表达式，底栏可直接复制该表达式，右上角可复制纯文本。

支路增益仍按计算语法输入，例如 `G1/(s^2+1)`。LaTeX 用于显示和复制。遇到无法排版的表达式时，界面会显示纯文本。Gradle 从固定版本的 KaTeX WebJar 提取脚本、样式、WOFF2 字体和许可证，安装后无需下载字体或加载远程网页。

## 在手机上验证

1. 安装测试 APK 后开启飞行模式，首次打开应用。
2. 保留默认模型，点击「求解传递函数」。首次加载 Python 和符号库可能需要几秒。
3. 确认公式为 `G/(G*H + 1)`，系统行列式为 `G*H + 1`，且 Shannon–Happ 复核一致。
4. 点「返回编辑」，将第二行增益改为 `10/(s*(s+2))`，第三行改为 `-1`。结果应等价于 `10/(s^2+2*s+10)`。
5. 从右上角「模型库」载入「双输入双输出」，检查行对应输出、列对应输入，切换通道查看前向通路。可复制纯文本公式或 LaTeX。
6. 载入 `ex.csv` 后全屏横放，检查两行并行支路和交叉耦合线。缩放和拖动后旋转手机，检查全图是否重新居中。按系统返回键，检查系统栏是否恢复。
7. 求解 `load.csv`，选中 T54，再打开全屏、旋转和退出。确认仍在 Pref2 → ACE2 通道。

手机保存最近一份草稿。载入示例会替换当前草稿，载入后可撤销一次，卸载应用会删除草稿。普通 debug 构建使用本机调试密钥，不同电脑构建的 APK 可能无法互相覆盖安装。

## 输入规则

- 每行给出起点、终点、增益。按支路表自动排图，宽图可以左右滑动。多个输入或输出按行填写，兼容中英文逗号。
- 增益支持英文变量名、精确小数、四则运算、括号和整数幂。例如 `-H`、`G1*G2`、`1/(s^2+2*s+1)`。请显式写出乘号。输入只通过限定的算术语法转换成 SymPy 对象。
- 同方向平行支路可分行输入。Mason 回路和前向通路按同向增益之和计算，图中保留各支路的箭头和公式。无通路的矩阵元素按零处理。Shannon–Happ 复核会把闭合支路的增益加到已有反向支路上。
- 此版本面向中小型教学例题。最多 32 条原始支路、5 个输入和 5 个输出。同向增益合并后的拓扑最多有 10 个简单回路，每通道最多有 32 条前向通路。复核闭图超过 10 个回路时跳过。复杂符号化简可能较慢，未提供中途取消。
- 画布和支路表共用同一份模型。桌面端的 python-control、TikZ 和 Streamlit 未打包。

## 构建

完整克隆仓库，在 Android Studio 中打开 `android/` 目录，或者使用命令行。需要 JDK 17 或 21、Python 3.12、Android SDK 35 和 Build Tools 35.0.0。首次构建需联网下载构建工具与依赖。设置 `ANDROID_HOME` 或在 `local.properties` 中指定 `sdk.dir`。

```bash
cd android
./gradlew :app:assembleDebug
# Windows PowerShell
# .\gradlew.bat :app:assembleDebug
```

在需要保留旧版且签名不同时，运行 `./gradlew :app:assembleDebug -PmasonPreview`。这会生成可独立安装的 Mason Solver（包名 `io.github.meetafactor.mason.preview.parallel.theme`），使用独立草稿。预览包不作为常规安装包的覆盖更新发布。

默认产物位于 `android/app/build/outputs/apk/debug/app-debug.apk`。在已授权的设备上可用 `adb install -r app/build/outputs/apk/debug/app-debug.apk` 安装。x86_64 模拟器需单独执行 `./gradlew :app:assembleDebug -PmasonAbi=x86_64`，这会覆写同一输出路径。

## 实现与测试

Java Activity 承载随包分发的 HTML、CSS 和 JavaScript，WebView 负责交互、SVG 与 KaTeX 排版。Chaquopy 将 Python 3.12、SymPy、mpmath 和 NetworkX 打包。Gradle 的 `syncCore` 从仓库的 `mason/` 复制 `solver.py` 与 `typing_defs.py`，用精简包入口避开桌面展示依赖。单线程工作队列在界面线程之外调用求解器。

13 条及以上支路的图在多通道间复用回路增益、互不接触回路组合和余因子。测试会逐行对照 CSV，并用两组有理数代入独立的节点方程，核对所有算例的行列式和各通道传递函数。

在仓库根目录运行以下命令验证移动端计算接口。

```bash
python3.12 -m pip install sympy==1.14.0 mpmath==1.3.0 networkx==3.7 PyYAML==6.0.3
python3.12 -m unittest discover -s android/tests -p 'test_*.py' -v
```


在仓库根目录用 Playwright 加载 APK 内的网页和算例，检查支路公式排版、箭头与公式的点选、多端口排列、触控缩放、拖动、旋转与退出。此测试模拟 Android 接口，系统栏和系统返回手势需另外在设备上验证。可设置环境变量 `CHROMIUM` 指向本机 Chromium 可执行文件。

```bash
python3.12 -m pip install playwright
python3.12 -m playwright install chromium
python3.12 android/tests/library_check.py android/app/build/outputs/apk/debug/app-debug.apk
python3.12 android/tests/launch_check.py android/app/build/outputs/apk/debug/app-debug.apk
python3.12 android/tests/viewer_check.py android/app/build/outputs/apk/debug/app-debug.apk
python3.12 android/tests/figure_check.py android/app/build/outputs/apk/debug/app-debug.apk
python3.12 android/tests/language_check.py android/app/build/outputs/apk/debug/app-debug.apk
python3.12 android/tests/sketch_check.py android/app/build/outputs/apk/debug/app-debug.apk
```
