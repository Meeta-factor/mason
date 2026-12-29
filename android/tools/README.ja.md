# 国際版 APK のローカル署名

[ZH](README.md) · [EN](README.en.md) · **JA**

[使い方](../README.ja.md) · [プライバシー](../PRIVACY.ja.md) · [リリースノート](../releases/0.17.0.ja.md)

Windows 11 または Ubuntu で `java` と `keytool` を含む JDK 17 を用意します。署名キットを展開し、そのディレクトリで端末を開きます。署名前に APK の入手元を確認してください。署名作業はオフラインで行えます。

自分でキットを用意する場合は、`SignInternational.java`、未署名の APK、Google Maven から取得した未改変の `com.android.tools.build:apksig:8.9.2` の JAR を同じディレクトリに置きます。

## 初回の署名

新しい鍵の作成は初回だけです。すでに鍵がある場合は「更新時の署名」に進んでください。

```sh
java -cp apksig-8.9.2.jar SignInternational.java --new MasonSolver-0.17.0-international-arm64-unsigned.apk
```

印字可能な ASCII 文字を 16 文字以上使用した強いパスワードを 2 回入力します。入力内容は画面に表示されません。JDK の keytool で 3072 ビットの RSA 鍵を作成し、PKCS12 形式で保存します。既存の鍵や出力ファイルには上書きしません。

- Windows　`%USERPROFILE%\.mason-solver\mason-international.p12`
- Ubuntu　`~/.mason-solver/mason-international.p12`

署名済みのファイルは `MasonSolver-0.17.0-international-arm64.apk` です。証明書の SHA-256 フィンガープリントを記録し、鍵とパスワードは別々に保管します。どちらも公開しないでください。配布するのは検証済みの署名付き APK だけです。

## 更新時の署名

同じユーザーアカウントで、ファイル名を新しいバージョンに置き換えて実行します。別の端末では元の鍵を先に復元してください。鍵が見つからないときに新しい鍵を作成すると、上書き更新ができなくなります。

```sh
java -cp apksig-8.9.2.jar SignInternational.java MasonSolver-0.17.0-international-arm64-unsigned.apk
```

署名ツールはパッケージ名を確認し、デバッグ可能なビルドを拒否します。署名後は v2 と v3 の署名および証明書を検証します。初回のフィンガープリントと照合してください。更新のたびにバージョンコードを増やします。ストアへの送信は行いません。

## ライブラリ

キットには Android Open Source Project の apksig 8.9.2 のオリジナル JAR と Apache License 2.0 のライセンス表記が含まれています。
