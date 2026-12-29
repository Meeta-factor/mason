# Sign the international APK locally

[ZH](README.md) · **EN** · [JA](README.ja.md)

[User guide](../INTERNATIONAL.md) · [Privacy](../PRIVACY.md) · [Release notes](../releases/0.17.0.en.md)

Use a full JDK 17 with `java` and `keytool` on Windows 11 or Ubuntu. Extract the signing kit, open a terminal in its directory and check the source of the APK before signing. The signing step works offline.

If you are assembling the kit yourself, place `SignInternational.java`, the unsigned APK and the unmodified `com.android.tools.build:apksig:8.9.2` JAR from Google Maven in the same directory.

## First release

Create a key only once. If you already have a key, go to the update instructions below.

```sh
java -cp apksig-8.9.2.jar SignInternational.java --new MasonSolver-0.17.0-international-arm64-unsigned.apk
```

Enter the same strong password twice. Use at least 16 printable ASCII characters. Input is hidden. The tool uses JDK keytool to create a 3072-bit RSA key in a PKCS12 keystore. It refuses to overwrite an existing key or output file.

- Windows　`%USERPROFILE%\.mason-solver\mason-international.p12`
- Ubuntu　`~/.mason-solver/mason-international.p12`

The signed output is `MasonSolver-0.17.0-international-arm64.apk`. Record the certificate SHA-256 fingerprint and back up the key and password separately. Keep both private. Distribute only the verified, signed APK.

## Updates

Run this command under the same user account, substituting the new APK filename. On a new machine, restore the original key first. If a key is missing, recover it before proceeding.

```sh
java -cp apksig-8.9.2.jar SignInternational.java MasonSolver-0.17.0-international-arm64-unsigned.apk
```

The tool checks the package ID, rejects debuggable builds and verifies the v2 and v3 signatures and certificate. Compare the fingerprint with your first release. Increase the version code for each update. The tool does not submit apps to a store.

## Library

The kit includes the original Android Open Source Project apksig 8.9.2 JAR and its Apache License 2.0 notice.
