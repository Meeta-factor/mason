# Mason Solver 国际版离线签名

**ZH** · [EN](README.en.md) · [JA](README.ja.md)

[使用指南](../README.md) · [隐私说明](../PRIVACY.zh.md) · [版本说明](../releases/0.17.0.zh.md)

在 Windows 11 或 Ubuntu 终端运行。需要完整 JDK 17，含 java 和 keytool。请先解压整个压缩包，进入解压目录。签名过程不需要 Android Studio、Android SDK、Python 或联网。使用源码自行组装工具时，从 Google Maven 获取原版 `com.android.tools.build:apksig:8.9.2`，与 Java 源文件和未签名的 APK 放在同一目录。

## 首次创建正式密钥

确认这是你自己构建或已核验来源的国际版 APK。使用已有密钥更新时请跳到下一节。首次签名只执行一次以下命令。

```sh
java -cp apksig-8.9.2.jar SignInternational.java --new MasonSolver-0.17.0-international-arm64-unsigned.apk
```

按提示两次输入至少 16 位可打印 ASCII 字符的强密码。建议由密码管理器生成。密码不会回显。工具使用 JDK 自带的 keytool 创建 RSA 3072 位 PKCS12 密钥，拒绝覆盖已有密钥或目标文件。

- Windows 密钥位于 `%USERPROFILE%\.mason-solver\mason-international.p12`
- Ubuntu 密钥位于 `~/.mason-solver/mason-international.p12`
- 当前目录生成可安装的 `MasonSolver-0.17.0-international-arm64.apk`

保存终端显示的证书 SHA-256 指纹，单独备份密码及密钥。丢失密钥或密码会影响以后覆盖升级。只分发验证通过的已签名 APK。不要把密钥、密码上传到 GitHub、网盘共享目录或聊天窗口。

## 以后更新

在同一用户账户下省略 `--new`，把文件名换成对应的新版本。换电脑时先把原密钥安全恢复到上面的目录。遇到密钥不存在的提示时不要直接新建。

```sh
java -cp apksig-8.9.2.jar SignInternational.java MasonSolver-0.17.0-international-arm64-unsigned.apk
```

脚本核对包名并拒绝可调试包，签名后用 apksig 检查 v2、v3 及证书。请将终端的证书指纹与首次记录对照。应用版本号也必须递增。此工具用于直接分发 APK，不会向商店提交应用。

## 依赖

Android Open Source Project 的 apksig 8.9.2 采用 Apache License 2.0。离线包中包含未经修改的 JAR 和许可证。可以通过 JDK 17 的源码运行模式直接执行 SignInternational.java。
