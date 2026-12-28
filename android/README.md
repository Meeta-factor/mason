# Mason Solver for Android

这是可离线使用的 Android 测试版。安装后直接启动，所有计算均在设备上完成。从 0.3.0 起，应用申请网络权限用于查询版本。WebView 仍然阻止网络加载，求解和排版均可离线使用。默认构建面向 Pixel 7 等 ARM64 设备，最低 Android 8.0，推荐使用新版 Android System WebView。

## 检查更新

点顶部「检查更新」查询 [GitHub Releases](https://github.com/Meeta-factor/mason/releases)。可以选择「启动时自动检查更新」，默认关闭。开启后，启动时每 24 小时最多自动查询一次，发现新版后顶部显示「有新版本」。手动检查不受此限制。网络不可用时可继续编辑和求解。查询使用公开的 GitHub 接口，不发送模型或计算结果。

点「在浏览器中下载新版」后，手机浏览器负责下载，用户手动打开 APK 并确认安装。应用不会自动安装或申请安装应用权限。查看发布页也会打开外部浏览器。

### 发布兼容版本

仅推送分支代码不会触发更新。维护者需按以下约定创建 GitHub Release。

1. 递增 `versionCode` 和三段式 `versionName`。例如下一版可使用 `4` 和 `0.4.0`。
2. 构建 ARM64 包，核对包名和签名证书。用于覆盖现有安装的 APK 必须延用原签名，签名私钥不得提交仓库。可用 Android Build Tools 的 `apksigner verify --print-certs` 比较新旧 APK。
3. 以对应的 Android 提交为目标创建正式发布，标签格式为 `android-v0.4.0`。上传 `MasonSolver-0.4.0-arm64.apk` 或 `MasonSolver-0.4.0-arm64-debug.apk`，版本必须和标签一致。公开测试包应明确标注调试构建。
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
5. 从右上角载入 2 × 2 传递矩阵，检查行对应输出、列对应输入，切换通道查看前向通路。可复制纯文本公式或 LaTeX。

手机保存最近一份草稿。载入示例会替换当前草稿，卸载应用会删除草稿。普通 debug 构建使用本机调试密钥，不同电脑构建的 APK 可能无法互相覆盖安装。

## 输入规则

- 每行给出起点、终点、增益。按支路表自动排图，宽图可以左右滑动。输入或输出有多个节点时用逗号隔开。
- 增益支持英文变量名、精确小数、四则运算、括号和整数幂。例如 `-H`、`G1*G2`、`1/(s^2+2*s+1)`。请显式写出乘号。输入只通过限定的算术语法转换成 SymPy 对象。
- 同方向平行支路需先合并。无通路的矩阵元素按零处理。已有输出到输入的支路时，保留 Mason 结果并跳过该通道的 Shannon–Happ 复核。
- 此版本面向中小型教学例题。最多 24 条支路、4 个输入、4 个输出、10 个简单回路、每通道 32 条前向通路。复核闭图超过 10 个回路时跳过。复杂符号化简可能较慢，未提供中途取消。
- 当前以支路表编辑模型，图为自动预览。桌面端的 python-control、TikZ 和 Streamlit 未打包。

## 构建

完整克隆仓库，在 Android Studio 中打开 `android/` 目录，或者使用命令行。需要 JDK 17 或 21、Python 3.12、Android SDK 35 和 Build Tools 35.0.0。首次构建需联网下载构建工具与依赖。设置 `ANDROID_HOME` 或在 `local.properties` 中指定 `sdk.dir`。

```bash
cd android
./gradlew :app:assembleDebug
# Windows PowerShell
# .\gradlew.bat :app:assembleDebug
```

默认产物位于 `android/app/build/outputs/apk/debug/app-debug.apk`。在已授权的设备上可用 `adb install -r app/build/outputs/apk/debug/app-debug.apk` 安装。x86_64 模拟器需单独执行 `./gradlew :app:assembleDebug -PmasonAbi=x86_64`，这会覆写同一输出路径。

## 实现与测试

Java Activity 承载随包分发的 HTML、CSS 和 JavaScript，WebView 负责交互、SVG 与 KaTeX 排版。Chaquopy 将 Python 3.12、SymPy、mpmath 和 NetworkX 打包。Gradle 的 `syncCore` 从仓库的 `mason/` 复制 `solver.py` 与 `typing_defs.py`，用精简包入口避开桌面展示依赖。单线程工作队列在界面线程之外调用求解器。

在仓库根目录运行以下命令验证移动端计算接口。

```bash
python3.12 -m pip install sympy==1.14.0 mpmath==1.3.0 networkx==3.7
python3.12 android/tests/test_bridge.py -v
```
