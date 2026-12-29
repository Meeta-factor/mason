import com.android.apksig.ApkSigner;
import com.android.apksig.ApkVerifier;
import com.android.apksig.apk.ApkUtils;
import com.android.apksig.util.DataSources;
import java.io.*;
import java.nio.ByteBuffer;
import java.nio.file.*;
import java.nio.file.attribute.PosixFilePermissions;
import java.security.*;
import java.security.cert.X509Certificate;
import java.util.*;

/** Run offline with JDK 17 and the unmodified Android Open Source Project apksig jar. */
public class SignInternational {
    static final String APP = "io.github.meetafactor.mason.international";
    static final String ALIAS = "mason-international";
    static final Path STORE = Path.of(System.getProperty("user.home"), ".mason-solver", ALIAS + ".p12");

    static void require(boolean ok, String why) {
        if (!ok) throw new IllegalArgumentException(why);
    }

    static void createKey(char[] password) throws Exception {
        Path folder = Files.createDirectories(STORE.getParent());
        Path temp = Files.createTempDirectory(folder, "new-key-");
        Path file = temp.resolve("release.p12");
        try {
            String tool = File.separatorChar == '/' ? "keytool" : "keytool.exe";
            Process p = new ProcessBuilder(Path.of(System.getProperty("java.home"), "bin", tool).toString(),
                    "-genkeypair", "-keystore", file.toString(), "-storetype", "PKCS12",
                    "-alias", ALIAS, "-keyalg", "RSA", "-keysize", "3072", "-validity", "10000",
                    "-dname", "CN=Mason Solver International")
                    .redirectOutput(ProcessBuilder.Redirect.DISCARD)
                    .redirectError(ProcessBuilder.Redirect.DISCARD).start();
            // Use a private pipe. No passwords in command arguments, files or logs.
            try (OutputStream pipe = p.getOutputStream()) {
                for (int i = 0; i < 2; ++i) {
                    for (char ch : password) pipe.write(ch);
                    pipe.write(10);
                }
            }
            require(p.waitFor() == 0, "keytool failed. Check your JDK and password.");
            if (File.separatorChar == '/')
                Files.setPosixFilePermissions(file, PosixFilePermissions.fromString("rw-------"));
            Files.move(file, STORE); // Never replace a previous key.
            System.out.println("Back up this key and its password separately: " + STORE);
        } finally {
            Files.deleteIfExists(file);
            Files.deleteIfExists(temp);
        }
    }

    static void sign(Path input, Path output, char[] password) throws Exception {
        KeyStore ks = KeyStore.getInstance("PKCS12");
        try (InputStream stream = Files.newInputStream(STORE)) { ks.load(stream, password); }
        PrivateKey key = (PrivateKey) ks.getKey(ALIAS, password);
        X509Certificate cert = (X509Certificate) ks.getCertificate(ALIAS);
        require(key != null && cert != null, "Missing signing entry");
        cert.checkValidity();
        var config = new ApkSigner.SignerConfig.Builder(ALIAS, key, List.of(cert)).build();
        Path temp = Files.createTempFile(output.getParent(), ".pending-", ".apk");
        try {
            new ApkSigner.Builder(List.of(config)).setInputApk(input.toFile()).setOutputApk(temp.toFile())
                    .setV1SigningEnabled(false).setV2SigningEnabled(true).setV3SigningEnabled(true)
                    .setV4SigningEnabled(false).setLibraryPageAlignmentBytes(16384).build().sign();
            var check = new ApkVerifier.Builder(temp.toFile()).build().verify();
            require(check.isVerified() && check.isVerifiedUsingV2Scheme() && check.isVerifiedUsingV3Scheme()
                    && check.getSignerCertificates().equals(List.of(cert)), "Signature verification failed");
            Files.move(temp, output);
            System.out.println("Verified APK: " + output);
            System.out.println("Certificate SHA-256: " + HexFormat.of().formatHex(
                    MessageDigest.getInstance("SHA-256").digest(cert.getEncoded())));
        } finally { Files.deleteIfExists(temp); }
    }

    public static void main(String[] args) throws Exception {
        boolean create = args.length == 2 && "--new".equals(args[0]);
        require(create || args.length == 1, "Usage: SignInternational.java [--new] <unsigned.apk>");
        Path input = Path.of(args[args.length-1]).toAbsolutePath();
        String name = input.getFileName().toString();
        require(name.matches("MasonSolver-[0-9]+[.][0-9]+[.][0-9]+-international-arm64-unsigned[.]apk"),
                "Use the original unsigned International filename.");
        Path output = input.resolveSibling(name.replace("-unsigned.apk", ".apk"));
        require(!Files.exists(output), "Output already exists. Move it before signing.");
        try (RandomAccessFile f = new RandomAccessFile(input.toFile(), "r")) {
            ByteBuffer manifest = ApkUtils.getAndroidManifest(DataSources.asDataSource(f));
            require(APP.equals(ApkUtils.getPackageNameFromBinaryAndroidManifest(manifest.duplicate()))
                    && !ApkUtils.getDebuggableFromBinaryAndroidManifest(manifest.duplicate()),
                    "Wrong package or debuggable build");
            System.out.println(APP + " versionCode " + ApkUtils.getVersionCodeFromBinaryAndroidManifest(manifest));
        }
        require(!new ApkVerifier.Builder(input.toFile()).build().verify().isVerified(), "Already signed");
        require(create ? !Files.exists(STORE) : Files.isRegularFile(STORE),
                create ? "Key exists. Omit --new." : "Restore your key or use --new for the first release.");
        Console console = System.console();
        require(console != null, "Run in a terminal, without redirecting input.");
        char[] password = console.readPassword(create ? "New key password (16+ printable ASCII characters): " : "Key password: ");
        require(password != null, "Cancelled");
        try {
            if (create) {
                require(password.length >= 16, "Password too short");
                for (char c : password) require(c >= 32 && c <= 126, "Use printable ASCII");
                char[] again = console.readPassword("Repeat password: ");
                boolean same = Arrays.equals(password, again);
                if (again != null) Arrays.fill(again, (char)0);
                require(same, "Passwords differ");
                createKey(password);
            }
            sign(input, output, password);
        } finally { Arrays.fill(password, (char)0); }
    }
}
