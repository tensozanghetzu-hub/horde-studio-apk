package com.hordestudio.mobile;

import android.Manifest;
import android.app.Activity;
import android.app.DownloadManager;
import android.content.BroadcastReceiver;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.provider.Settings;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.util.Log;
import android.view.KeyEvent;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceError;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.BufferedReader;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.FileReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipFile;

/**
 * Offline-first WebView host for Horde Studio Mobile.
 *
 * The whole UI (HTML/CSS/JS) ships inside the APK as assets and is served to the
 * WebView from http://localhost/ - a real HTTP origin, so localStorage, IndexedDB,
 * service workers and CORS all behave exactly like they do on the web version.
 * Only provider traffic (your chosen LLM endpoint and the AI Horde) leaves the phone.
 */
public class MainActivity extends Activity {

    private static final String TAG = "HordeStudio";
    private static final String APP_HOST = "localhost";
    private static final int REQ_FILE = 1001;
    private static final int REQ_PERM = 1002;
    private static final int REQ_UPDATE = 1003;
    /* v1.48.56: the card picker asks for storage access when its window opens,
       so a denial (or a first run where the start-up dialog was dismissed) gets
       a second chance from inside the window rather than a silent empty list. */
    private static final int REQ_PICK_PERM = 1004;

    /* ---- self-update ----
     * The UI is HTML/CSS/JS in assets, which are read-only. An update is a small
     * zip unpacked into private storage and served ahead of the bundled files,
     * so fixes arrive without a reinstall. The overlay is strictly additive:
     * any file it does not contain, and the whole thing if it misbehaves, falls
     * back to the copy that shipped in the APK. */
    private static final String OVERLAY = "web";
    private static final String OVERLAY_REV = "web/.rev";
    private static final String OVERLAY_APK = "web/.apk";
    private static final String OVERLAY_PENDING = "web/.pending";
    private static final long ROLLBACK_AFTER_MS = 60000L;

    /* the job waiting on the file picker, for Apply from a file */
    private int updateJob = 0;
    /* the job waiting on the picker window's storage-permission request (v1.48.56) */
    private int permJob = 0;
    private NativeBridge bridge = null;

    /* Held while a reply is being generated (chat or world turn). The moment
       the app leaves the foreground Android may sleep the CPU and freeze the
       process; a frozen process ticks no timers, so the in-flight request —
       the Horde queue poll, the open stream, its deadlines — all stop and the
       reply looks hung. A partial wake lock keeps the CPU running and exempts
       the process from the background freeze on Android 12+. Refcounted on the
       JS side (a chat reply and a world turn can overlap); capped at 30 minutes
       here, so a lost release can never drain the battery. */
    private android.os.PowerManager.WakeLock replyWakeLock = null;

    private WebView web;
    private ValueCallback<Uri[]> fileCallback;

    @Override
    protected void onDestroy() {
        try {
            if (replyWakeLock != null && replyWakeLock.isHeld()) replyWakeLock.release();
        } catch (Exception ignored) { }
        super.onDestroy();
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        dropStaleOverlay();
        rollbackIfBroken();

        web = new WebView(this);
        setContentView(web);

        WebSettings ws = web.getSettings();
        ws.setJavaScriptEnabled(true);
        ws.setDomStorageEnabled(true);
        ws.setDatabaseEnabled(true);
        ws.setAllowFileAccess(true);
        ws.setAllowContentAccess(true);
        ws.setUseWideViewPort(true);
        ws.setLoadWithOverviewMode(false);
        ws.setSupportZoom(false);
        ws.setBuiltInZoomControls(false);
        ws.setMediaPlaybackRequiresUserGesture(false);
        ws.setCacheMode(WebSettings.LOAD_DEFAULT);
        ws.setUserAgentString(ws.getUserAgentString() + " HordeStudioMobile/1.0");
        try {
            ws.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        } catch (Throwable ignored) { }

        web.setWebViewClient(new LocalClient());
        web.setWebChromeClient(new WebChromeClient() {
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams params) {
                if (fileCallback != null) fileCallback.onReceiveValue(null);
                fileCallback = cb;
                try {
                    Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                    i.addCategory(Intent.CATEGORY_OPENABLE);
                    /* v1.28.2: keep the picker open unless the page asks for
                       exactly one well-known family. The old code kept only
                       the FIRST accept type, so a multi-format import
                       (".horde_world,.json,application/json") narrowed
                       pickers like Xplore to a single type - and extension
                       types have no MIME of their own, so a .horde_world
                       file could never even be shown. The app validates
                       whatever comes back. */
                    String type = "*/*";
                    String[] accept = params.getAcceptTypes();
                    if (accept != null && accept.length == 1 && accept[0] != null) {
                        String t = accept[0].trim();
                        if (t.startsWith("image/") || t.equals("application/json")) {
                            type = t;
                        }
                    }
                    i.setType(type);
                    startActivityForResult(Intent.createChooser(i, "Choose file"), REQ_FILE);
                    return true;
                } catch (Exception e) {
                    fileCallback = null;
                    cb.onReceiveValue(null);
                    return false;
                }
            }
        });

        bridge = new NativeBridge();
        web.addJavascriptInterface(bridge, "HSAndroid");

        /* v1.48.55: the in-app card picker lists the phone's storage through the
           bridge, which needs read access to shared storage. Pre-29 a grant of
           WRITE_EXTERNAL_STORAGE implies READ.
           v1.48.57: from API 30 on, an app that targets 30+ cannot list shared
           storage with READ_EXTERNAL_STORAGE, and Android shows no dialog for it
           at all - that was the empty picker on a new phone. The switch there is
           "All files access", which lives in the system settings, so the dialog
           is only asked for below API 30. */
        List<String> perms = new ArrayList<String>();
        if (Build.VERSION.SDK_INT < 29 &&
                checkSelfPermission(Manifest.permission.WRITE_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
            perms.add(Manifest.permission.WRITE_EXTERNAL_STORAGE);
        }
        if (Build.VERSION.SDK_INT < 30 &&
                checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE) != PackageManager.PERMISSION_GRANTED) {
            perms.add(Manifest.permission.READ_EXTERNAL_STORAGE);
        }
        if (!perms.isEmpty()) requestPermissions(perms.toArray(new String[0]), REQ_PERM);

        if (savedInstanceState == null) {
            web.loadUrl("http://" + APP_HOST + "/index.html");
        }
    }

    /** v1.48.57: true when the card picker may list shared storage on this
        phone. From API 30 on that is the "All files access" switch; before it,
        the READ permission the dialog grants. */
    private boolean hasStorageAccess() {
        if (Build.VERSION.SDK_INT >= 30) {
            try { return Environment.isExternalStorageManager(); }
            catch (Throwable t) { return false; }
        }
        return checkSelfPermission(Manifest.permission.READ_EXTERNAL_STORAGE) == PackageManager.PERMISSION_GRANTED;
    }

    /** Open the system screen that carries the storage switch: the app's own
        "All files access" page from API 30 on, its app page before that. */
    private void openStorageAccessSettings() {
        if (Build.VERSION.SDK_INT >= 30) {
            Intent i = new Intent(Settings.ACTION_MANAGE_APP_ALL_FILES_ACCESS_PERMISSION,
                    Uri.parse("package:" + getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try { startActivity(i); return; }
            catch (Exception ignored) { }
        }
        try {
            Intent i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.parse("package:" + getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
        } catch (Exception e) {
            try {
                Toast.makeText(this, "Could not open the settings: " + e.getMessage(),
                        Toast.LENGTH_LONG).show();
            } catch (Throwable ignored) { }
        }
    }

    /** v1.48.57: the storage switch is set outside the app, so the picker's
        pending request is answered here, when the user comes back from the
        settings screen. Only the settings route is settled here - below API 30
        the permission dialog answers itself. */
    @Override
    protected void onResume() {
        super.onResume();
        if (Build.VERSION.SDK_INT < 30) return;
        int id = permJob;
        if (id == 0) return;
        permJob = 0;
        Job job;
        synchronized (jobs) { job = jobs.get(id); }
        if (job == null) return;
        jobDone(job, "{" + Q + "granted" + Q + ":" + hasStorageAccess() + "}");
    }

    @Override
    protected void onSaveInstanceState(Bundle out) {
        super.onSaveInstanceState(out);
        if (web != null) web.saveState(out);
    }

    @Override
    protected void onRestoreInstanceState(Bundle in) {
        super.onRestoreInstanceState(in);
        if (web != null) web.restoreState(in);
    }

    /** v1.48.56: the card picker's storage-access request answers here. The job
        stays pending until the user answers the system dialog, so the window can
        wait on it and re-list the moment access is granted. */
    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] grantResults) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults);
        if (requestCode != REQ_PICK_PERM) return;
        Job job;
        synchronized (jobs) { job = jobs.get(permJob); }
        permJob = 0;
        if (job == null) return;
        boolean granted = grantResults != null && grantResults.length > 0 &&
                grantResults[0] == PackageManager.PERMISSION_GRANTED;
        jobDone(job, "{" + Q + "granted" + Q + ":" + granted + "}");
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILE && fileCallback != null) {
            Uri[] results = null;
            if (resultCode == Activity.RESULT_OK && data != null && data.getData() != null) {
                results = new Uri[]{data.getData()};
            } else if (resultCode == Activity.RESULT_OK && data != null && data.getClipData() != null) {
                int n = data.getClipData().getItemCount();
                results = new Uri[n];
                for (int i = 0; i < n; i++) results[i] = data.getClipData().getItemAt(i).getUri();
            }
            fileCallback.onReceiveValue(results);
            fileCallback = null;
        } else if (requestCode == REQ_UPDATE) {
            Job picked = null;
            synchronized (jobs) { picked = jobs.get(updateJob); }
            updateJob = 0;
            final Job job = picked;
            if (job == null) return;
            if (resultCode != Activity.RESULT_OK || data == null || data.getData() == null) {
                jobFail(job, "No file chosen");
                return;
            }
            final Uri uri = data.getData();
            new Thread(new Runnable() {
                @Override public void run() {
                    File zip = new File(getCacheDir(), "hs-picked.zip");
                    zip.delete();
                    InputStream in = null;
                    OutputStream os = null;
                    try {
                        in = getContentResolver().openInputStream(uri);
                        if (in == null) { jobFail(job, "Could not read that file"); return; }
                        os = new FileOutputStream(zip);
                        byte[] buf = new byte[16384];
                        int n;
                        while ((n = in.read(buf)) > 0) os.write(buf, 0, n);
                    } catch (Exception e) {
                        jobFail(job, "Could not read that file: " + e.getMessage());
                        return;
                    } finally {
                        try { if (in != null) in.close(); } catch (Exception ignored) { }
                        try { if (os != null) { os.flush(); os.close(); } } catch (Exception ignored) { }
                    }
                    job.progress = 40;
                    if (bridge == null) { jobFail(job, "Update is not ready yet"); return; }
                    String rev = bridge.revFromBundle(zip);
                    if (rev == null || rev.length() == 0) rev = String.valueOf(System.currentTimeMillis());
                    bridge.finishSwap(zip, rev, job);
                }
            }).start();
        }
    }

    /** System back: let the web UI pop its own screens first, then exit. */
    @Override
    public void onBackPressed() {
        if (web == null) { super.onBackPressed(); return; }
        web.evaluateJavascript(
            "(function(){ try { if (window.__hsBack && window.__hsBack()) return 'true'; } catch(e){} return 'false'; })()",
            value -> {
                if (value == null || !value.contains("true")) finish();
            });
    }

    @Override
    public boolean onKeyDown(int keyCode, KeyEvent event) {
        if (keyCode == KeyEvent.KEYCODE_BACK && web != null) {
            onBackPressed();
            return true;
        }
        return super.onKeyDown(keyCode, event);
    }

    /* ------------------------------------------------------------------ */

    private final class LocalClient extends WebViewClient {

        private boolean usedFallback = false;

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (url == null) return null;
            String host = url.getHost();
            if (host == null || !host.equals(APP_HOST)) return null;

            String path = url.getPath() == null ? "" : url.getPath();
            while (path.startsWith("/")) path = path.substring(1);
            if (path.isEmpty() || path.endsWith("/")) path += "index.html";

            try {
                File over = overlayFile(path);
                if (over != null && over.isFile()) {
                    return new WebResourceResponse(mimeFor(path), "UTF-8", 200, "OK", headers(path),
                            new FileInputStream(over));
                }
            } catch (IOException e) {
                Log.w(TAG, "overlay read failed: " + path);
            }

            try {
                InputStream in = getAssets().open(path);
                return new WebResourceResponse(mimeFor(path), "UTF-8", 200, "OK", headers(path), in);
            } catch (IOException e) {
                Log.w(TAG, "asset miss: " + path);
                try {
                    InputStream fallback = getAssets().open("index.html");
                    return new WebResourceResponse("text/html", "UTF-8", 200, "OK", headers("index.html"), fallback);
                } catch (IOException ignored) {
                    return null;
                }
            }
        }

        /** Last-resort fallback: if asset interception ever fails, serve the app over file://. */
        private void fallbackToFile(WebView view) {
            if (usedFallback) return;
            usedFallback = true;
            Log.w(TAG, "falling back to file:///android_asset");
            try {
                view.getSettings().setAllowUniversalAccessFromFileURLs(true);
            } catch (Throwable ignored) { }
            view.loadUrl("file:///android_asset/index.html");
        }

        @Override
        public void onReceivedError(WebView view, WebResourceRequest request, WebResourceError error) {
            if (request.isForMainFrame() && APP_HOST.equals(request.getUrl().getHost())) {
                try {
                    logError("web: main frame failed to load (" + error.getErrorCode()
                            + " " + String.valueOf(error.getDescription()) + ")");
                } catch (Throwable ignored) { }
                fallbackToFile(view);
            }
        }

        @Override
        public void onReceivedHttpError(WebView view, WebResourceRequest request, WebResourceResponse errorResponse) {
            if (request.isForMainFrame() && APP_HOST.equals(request.getUrl().getHost())) fallbackToFile(view);
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (url == null) return false;
            if (APP_HOST.equals(url.getHost())) return false;
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, url));
            } catch (Exception ignored) { }
            return true;
        }

        private Map<String, String> headers(String path) {
            Map<String, String> h = new HashMap<>();
            h.put("Access-Control-Allow-Origin", "*");
            h.put("Cache-Control", "no-cache");
            return h;
        }

        private String mimeFor(String path) {
            String p = path.toLowerCase(Locale.US);
            if (p.endsWith(".html") || p.endsWith(".htm")) return "text/html";
            if (p.endsWith(".js")) return "application/javascript";
            if (p.endsWith(".css")) return "text/css";
            if (p.endsWith(".json")) return "application/json";
            if (p.endsWith(".webmanifest") || p.endsWith(".manifest")) return "application/manifest+json";
            if (p.endsWith(".png")) return "image/png";
            if (p.endsWith(".jpg") || p.endsWith(".jpeg")) return "image/jpeg";
            if (p.endsWith(".gif")) return "image/gif";
            if (p.endsWith(".webp")) return "image/webp";
            if (p.endsWith(".svg")) return "image/svg+xml";
            if (p.endsWith(".woff2")) return "font/woff2";
            if (p.endsWith(".woff")) return "font/woff";
            if (p.endsWith(".txt") || p.endsWith(".md")) return "text/plain";
            if (p.endsWith(".mp3")) return "audio/mpeg";
            if (p.endsWith(".wav")) return "audio/wav";
            if (p.endsWith(".ogg")) return "audio/ogg";
            if (p.endsWith(".mp4")) return "video/mp4";
            return "application/octet-stream";
        }
    }


    /* ================= self-update ================= */

    private File overlayDir() { return new File(getFilesDir(), OVERLAY); }

    /** Resolve a path inside the overlay, refusing anything that escapes it. */
    private File overlayFile(String path) {
        if (path == null || path.length() == 0 || path.startsWith("/")) return null;
        if (path.contains("..") || path.contains("\\")) return null;
        try {
            File f = new File(overlayDir(), path);
            String root = overlayDir().getCanonicalPath();
            String want = f.getCanonicalPath();
            if (!want.equals(root) && !want.startsWith(root + File.separator)) return null;
            return f;
        } catch (IOException e) { return null; }
    }

    private static String readFile(File f) {
        if (f == null || !f.isFile()) return null;
        BufferedReader r = null;
        try {
            StringBuilder sb = new StringBuilder();
            r = new BufferedReader(new FileReader(f));
            String line;
            while ((line = r.readLine()) != null) sb.append(line);
            return sb.toString();
        } catch (Exception e) { return null; }
        finally { if (r != null) try { r.close(); } catch (IOException ignored) { } }
    }

    private static boolean writeFile(File f, String body) {
        try {
            f.getParentFile().mkdirs();
            FileOutputStream os = new FileOutputStream(f);
            os.write(body.getBytes("UTF-8"));
            os.flush();
            os.close();
            return true;
        } catch (Exception e) { return false; }
    }

    private static void deleteDir(File f) {
        if (f == null || !f.exists()) return;
        File[] kids = f.listFiles();
        if (kids != null) for (File k : kids) deleteDir(k);
        f.delete();
    }

    /** An update stamped for an older build is stale once the APK itself changes. */
    private void dropStaleOverlay() {
        try {
            if (!overlayDir().isDirectory()) return;
            String stamped = readFile(new File(getFilesDir(), OVERLAY_APK));
            String now = String.valueOf(getPackageManager().getPackageInfo(getPackageName(), 0).versionCode);
            if (stamped != null && !stamped.equals(now)) {
                deleteDir(overlayDir());
                Log.i(TAG, "dropped an overlay left over from build " + stamped);
            }
        } catch (Exception e) { Log.w(TAG, "overlay staleness check failed", e); }
    }

    /** If an update was applied but the app never got far enough to confirm it,
     *  undo it — otherwise a bad update would wedge the app for good. */
    private void rollbackIfBroken() {
        try {
            File pending = new File(getFilesDir(), OVERLAY_PENDING);
            if (!pending.exists()) return;
            if (System.currentTimeMillis() - pending.lastModified() < ROLLBACK_AFTER_MS) return;
            deleteDir(overlayDir());
            deleteDir(new File(getFilesDir(), "web.tmp"));
            Log.w(TAG, "rolled back an update that never started");
        } catch (Throwable t) { Log.w(TAG, "rollback check failed", t); }
    }

    private static String httpGet(String urlStr, File out, Job job) {
        HttpURLConnection c = null;
        InputStream in = null;
        OutputStream os = null;
        try {
            URL u = new URL(urlStr);
            String proto = u.getProtocol();
            if (!"https".equals(proto) && !"http".equals(proto)) return "Only http(s) addresses are supported";
            c = (HttpURLConnection) u.openConnection();
            c.setInstanceFollowRedirects(true);
            c.setConnectTimeout(15000);
            c.setReadTimeout(60000);
            c.setRequestProperty("User-Agent", "HordeStudioMobile");
            int code = c.getResponseCode();
            if (code == 401 || code == 403) return "The server refused the request (" + code +
                    "). That address looks protected - put one you control in Settings, "
                    + "or use Apply from a file, which needs no network at all.";
            if (code >= 400) return "The server answered " + code;
            int len = c.getContentLength();
            in = new BufferedInputStream(c.getInputStream());
            os = new FileOutputStream(out);
            byte[] buf = new byte[16384];
            long done = 0;
            int n;
            while ((n = in.read(buf)) > 0) {
                os.write(buf, 0, n);
                done += n;
                if (job != null && len > 0) job.progress = (int) (100L * done / len);
            }
            os.flush();
            return null;
        } catch (Exception e) {
            String m = e.getMessage();
            return (m == null || m.isEmpty()) ? e.toString() : m;
        } finally {
            if (os != null) try { os.close(); } catch (IOException ignored) { }
            if (in != null) try { in.close(); } catch (IOException ignored) { }
            if (c != null) c.disconnect();
        }
    }

    private static String unzip(File zip, File dest) {
        ZipInputStream zis = null;
        try {
            zis = new ZipInputStream(new BufferedInputStream(new FileInputStream(zip)));
            byte[] buf = new byte[16384];
            ZipEntry e;
            while ((e = zis.getNextEntry()) != null) {
                String name = e.getName();
                if (name.contains("..") || name.startsWith("/")) continue;
                File f = new File(dest, name);
                if (e.isDirectory()) { f.mkdirs(); continue; }
                if (f.getParentFile() != null) f.getParentFile().mkdirs();
                FileOutputStream os = new FileOutputStream(f);
                int n;
                while ((n = zis.read(buf)) > 0) os.write(buf, 0, n);
                os.flush();
                os.close();
            }
            return null;
        } catch (Exception ex) {
            String m = ex.getMessage();
            return (m == null || m.isEmpty()) ? ex.toString() : m;
        } finally {
            if (zis != null) try { zis.close(); } catch (IOException ignored) { }
        }
    }

    /** A background download the web UI can poll. */
    private static final class Job {
        final int id;
        int progress;
        String state = "running";
        String message = "";
        String result = "";
        Job(int id) { this.id = id; }
    }

    private final Map<Integer, Job> jobs = new HashMap<>();
    private int nextJobId = 1;

    private Job newJob() {
        Job j = new Job(nextJobId++);
        synchronized (jobs) { jobs.put(j.id, j); }
        return j;
    }

    private void jobFail(Job j, String message) {
        j.state = "error";
        j.message = message == null ? "failed" : message;
        logError("update: " + j.message);
    }

    private static void jobDone(Job j, String result) {
        j.state = "done";
        j.progress = 100;
        j.result = result == null ? "" : result;
    }

    /* ---- error log ----
     * The last LOG_MAX things that go wrong, one JSON object per line in
     * private storage: Settings → App updates shows it, and it is the only
     * place an error is still readable after the toast has gone. The whole
     * thing is best-effort — a broken disk must never take the app down,
     * and the file is rewritten from memory on every add, so it cannot grow
     * past LOG_MAX no matter what. */
    private static final int LOG_MAX = 200;
    private final Object logLock = new Object();

    /* Deliberately a method, not a field: a field initializer would run while
       the Activity is being constructed, before it has a context, and
       getFilesDir() there throws NPE on every launch (v1.22.0 crash). */
    private File logFile() {
        return new File(getFilesDir(), "errorlog.jsonl");
    }

    private void logError(String msg) {
        if (msg == null) return;
        msg = msg.trim();
        if (msg.isEmpty()) return;
        synchronized (logLock) {
            try {
                java.util.List<String> lines = readLogLines();
                lines.add("{\"t\":" + System.currentTimeMillis()
                        + ",\"m\":" + jsonString(msg) + "}");
                while (lines.size() > LOG_MAX) lines.remove(0);
                java.io.BufferedWriter bw = new java.io.BufferedWriter(new java.io.FileWriter(logFile()));
                try {
                    for (String l : lines) { bw.write(l); bw.newLine(); }
                } finally { bw.close(); }
            } catch (Exception ignored) { }
        }
    }

    private java.util.List<String> readLogLines() {
        java.util.List<String> lines = new java.util.ArrayList<>();
        File lf = logFile();
        if (!lf.exists()) return lines;
        try {
            java.io.BufferedReader br = new java.io.BufferedReader(new java.io.FileReader(lf));
            try {
                String l;
                while ((l = br.readLine()) != null) if (!l.trim().isEmpty()) lines.add(l);
            } finally { br.close(); }
        } catch (Exception ignored) { }
        return lines;
    }

    /** The whole log, newest first, as a JSON array. */
    private String errorLogJson() {
        synchronized (logLock) {
            java.util.List<String> lines = readLogLines();
            StringBuilder sb = new StringBuilder("[");
            for (int i = lines.size() - 1; i >= 0; i--) {
                if (i < lines.size() - 1) sb.append(",");
                sb.append(lines.get(i));
            }
            return sb.append("]").toString();
        }
    }

    private void clearErrorLog() {
        synchronized (logLock) {
            File lf = logFile();
            try { if (lf.exists()) lf.delete(); } catch (Exception ignored) { }
        }
    }

    /* JSON is assembled by hand here; these keep quotes and newlines out of it
       without a single backslash in the source. */
    private static final String Q  = String.valueOf((char) 34);
    private static final String NL = String.valueOf((char) 10);
    private static final String CR = String.valueOf((char) 13);
    private static final String BS = String.valueOf((char) 92);

    /** Encode a string so it survives being embedded in a JSON string.
     *  Escapes, rather than substitutes: a job result can be a whole JSON
     *  document (the version file), and swapping its quotes out destroys it.
     *  jsonEscape below is for text nobody has to parse. */
    private static String jsonString(String v) {
        if (v == null) return "";
        StringBuilder sb = new StringBuilder(v.length() + 16);
        for (int i = 0; i < v.length(); i++) {
            char ch = v.charAt(i);
            if (ch == '"') sb.append("\\\"");
            else if (ch == '\\') sb.append("\\\\");
            else if (ch == '\n') sb.append("\\n");
            else if (ch == '\r') sb.append("\\r");
            else if (ch == '\t') sb.append("\\t");
            else if (ch < 0x20) sb.append(String.format("\\u%04x", (int) ch));
            else sb.append(ch);
        }
        return sb.toString();
    }

    private static String jsonEscape(String v) {
        if (v == null) return "";
        return v.replace(Q, "'").replace(BS, "'").replace(NL, " ").replace(CR, " ");
    }

    /* ---- export filenames -------------------------------------------------
       MediaStore corrects a display name whose extension does not match the MIME
       type it was given: for `text/plain` the canonical extension is `txt`, so an
       export that asked for `chat.md` landed as `chat.md.txt` and every transcript
       needed renaming by hand. Both decisions are plain statics with no Android
       types in them, because tests/export-name-test.js compiles this block with
       javac and runs it — a grep over Java would only prove a string is in a file.
     */
    static String mimeForExport(String name) {
        String n = name == null ? "" : name.toLowerCase(java.util.Locale.US);
        if (n.endsWith(".md")) return "text/markdown";
        if (n.endsWith(".txt")) return "text/plain";
        if (n.endsWith(".json")) return "application/json";
        if (n.endsWith(".png")) return "image/png";
        if (n.endsWith(".jpg") || n.endsWith(".jpeg")) return "image/jpeg";
        if (n.endsWith(".webp")) return "image/webp";
        if (n.endsWith(".gif")) return "image/gif";
        return "application/octet-stream";
    }

    /** Whether the name MediaStore kept is the name we asked for with an extension
        appended — the one case the app can put back by itself. Anything else
        ("chat (1).md", a different file entirely) is the system's business and is
        reported as it is rather than fought over. */
    static boolean renamedByThePlatform(String wanted, String stored) {
        if (wanted == null || stored == null || wanted.length() == 0) return false;
        if (wanted.equals(stored)) return false;
        String w = wanted.toLowerCase(java.util.Locale.US);
        String st = stored.toLowerCase(java.util.Locale.US);
        if (!st.startsWith(w)) return false;
        return stored.substring(wanted.length()).matches("(?i)\\.(txt|json|png|jpe?g|webp|gif|bin)");
    }

    /* -- end of the block the test compiles -- */

    /** Lets the web UI write exports (backups, character cards, transcripts) to Downloads. */
    private final class NativeBridge {
        @JavascriptInterface
        public boolean saveFile(final String name, final String base64) {
            String savedName = name;
            try {
                byte[] bytes = Base64.decode(base64, Base64.DEFAULT);
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentValues cv = new ContentValues();
                    cv.put(MediaStore.Downloads.DISPLAY_NAME, name);
                    cv.put(MediaStore.Downloads.MIME_TYPE, guessMime(name));
                    cv.put(MediaStore.Downloads.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/HordeStudio");
                    cv.put(MediaStore.Downloads.IS_PENDING, 1);
                    Uri uri = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, cv);
                    if (uri == null) return false;
                    OutputStream out = getContentResolver().openOutputStream(uri);
                    if (out == null) return false;
                    out.write(bytes);
                    out.flush();
                    out.close();
                    cv.clear();
                    cv.put(MediaStore.Downloads.IS_PENDING, 0);
                    getContentResolver().update(uri, cv, null, null);
                    /* Ask what it is called now, rather than assume. If the platform
                       appended an extension anyway, take it back once; if it will not
                       be taken back, the toast below says the truth either way. */
                    String stored = queryDisplayName(uri);
                    if (renamedByThePlatform(name, stored)) {
                        cv.clear();
                        cv.put(MediaStore.Downloads.DISPLAY_NAME, name);
                        getContentResolver().update(uri, cv, null, null);
                        stored = queryDisplayName(uri);
                    }
                    /* report what the provider says the file is called. Only fall back
                       to the wanted name when there was nothing to read back — after a
                       rename attempt that the platform refused, "chat.md" would be the
                       toast lying about the phone. */
                    savedName = stored == null ? name : stored;
                } else {
                    File dir = new File(Environment.getExternalStoragePublicDirectory(
                            Environment.DIRECTORY_DOWNLOADS), "HordeStudio");
                    if (!dir.exists() && !dir.mkdirs()) return false;
                    File f = new File(dir, name);
                    FileOutputStream out = new FileOutputStream(f);
                    out.write(bytes);
                    out.flush();
                    out.close();
                }
                final String shown = savedName;
                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        "Saved to Downloads/HordeStudio/" + shown, Toast.LENGTH_SHORT).show());
                return true;
            } catch (Exception e) {
                Log.e(TAG, "saveFile failed", e);
                runOnUiThread(() -> Toast.makeText(MainActivity.this,
                        "Save failed: " + e.getMessage(), Toast.LENGTH_LONG).show());
                return false;
            }
        }

        @JavascriptInterface
        public String version() {
            try {
                return getPackageManager().getPackageInfo(getPackageName(), 0).versionName;
            } catch (Exception e) {
                return "?";
            }
        }

        /* ---- self-update ---- */

        /** What is installed right now: APK version, and which web revision is live. */
        @JavascriptInterface
        public String updateInfo() {
            String apk = "?", rev = "", overlay = "false";
            int code = 0;
            try {
                android.content.pm.PackageInfo pi = getPackageManager().getPackageInfo(getPackageName(), 0);
                apk = pi.versionName;
                code = pi.versionCode;
            } catch (Exception ignored) { }
            String r = readFile(new File(getFilesDir(), OVERLAY_REV));
            if (r != null && r.length() > 0) { rev = r.replace(Q, ""); overlay = "true"; }
            return "{" + Q + "apk" + Q + ":" + Q + apk + Q
                    + "," + Q + "apkCode" + Q + ":" + code
                    + "," + Q + "overlay" + Q + ":" + overlay
                    + "," + Q + "rev" + Q + ":" + Q + rev + Q + "}";
        }

        /* ---- error log (Settings → App updates → Error log) ---- */

        @JavascriptInterface
        public void logError(String msg) { logError(msg); }

        /** The whole log, newest first: [{"t":…,"m":…}, …] */
        @JavascriptInterface
        public String errorLog() { return errorLogJson(); }

        @JavascriptInterface
        public void clearErrorLog() { clearErrorLog(); }

        /** JS refcount went to/from zero: keep the CPU awake while any reply
         *  is in flight, so backgrounding the app can't freeze the request. */
        @JavascriptInterface
        public void setReplyInFlight(boolean inFlight) {
            try {
                if (inFlight) {
                    if (replyWakeLock == null || !replyWakeLock.isHeld()) {
                        if (replyWakeLock == null) {
                            android.os.PowerManager pm =
                                    (android.os.PowerManager) getSystemService(POWER_SERVICE);
                            replyWakeLock = pm.newWakeLock(
                                    android.os.PowerManager.PARTIAL_WAKE_LOCK,
                                    "hordestudio:reply-in-flight");
                        }
                        /* 30-minute safety cap: the longest legitimate wait is
                           the Horde's 10-minute worker deadline plus retries.
                           If JS never calls us back, the lock still drops. */
                        replyWakeLock.acquire(30 * 60 * 1000L);
                    }
                } else if (replyWakeLock != null && replyWakeLock.isHeld()) {
                    replyWakeLock.release();
                }
            } catch (Exception ignored) { /* a battery lock must never break a reply */ }
        }

        /** Fetch a version manifest so the UI can compare. Returns a job id. */
        @JavascriptInterface
        public int checkUpdate(final String url) {
            final Job job = newJob();
            new Thread(new Runnable() {
                @Override public void run() {
                    File tmp = new File(getCacheDir(), "hs-version.json");
                    String err = httpGet(url, tmp, job);
                    if (err != null) { jobFail(job, err); return; }
                    String body = readFile(tmp);
                    tmp.delete();
                    if (body == null || body.length() == 0) { jobFail(job, "The server sent nothing"); return; }
                    jobDone(job, body);
                }
            }).start();
            return job.id;
        }

        /** Fetch any URL for the card importer (GET, or POST with a text body).
         *  The bytes come back as base64 in the job result, so the web UI never
         *  hits CORS or bot walls that only let a real client through — the same
         *  reason Sillytavern fetches card links on its server. Returns a job id. */
        @JavascriptInterface
        public int fetchUrl(final String url, final String method, final String contentType, final String bodyText) {
            final Job job = newJob();
            new Thread(new Runnable() {
                @Override public void run() {
                    HttpURLConnection c = null;
                    InputStream in = null;
                    try {
                        URL u = new URL(url);
                        String proto = u.getProtocol();
                        if (!"https".equals(proto) && !"http".equals(proto)) { jobFail(job, "Only http(s) addresses are supported"); return; }
                        c = (HttpURLConnection) u.openConnection();
                        c.setInstanceFollowRedirects(true);
                        c.setConnectTimeout(15000);
                        c.setReadTimeout(45000);
                        c.setRequestProperty("User-Agent", "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36");
                        c.setRequestProperty("Accept", "*/*");
                        String m = (method == null || method.trim().isEmpty()) ? "GET" : method.trim().toUpperCase(Locale.US);
                        c.setRequestMethod(m);
                        byte[] body = null;
                        if (bodyText != null && !bodyText.isEmpty()) {
                            body = bodyText.getBytes("UTF-8");
                            c.setDoOutput(true);
                            if (contentType != null && !contentType.trim().isEmpty()) c.setRequestProperty("Content-Type", contentType.trim());
                            c.setFixedLengthStreamingMode(body.length);
                        }
                        if (body != null) {
                            OutputStream os = c.getOutputStream();
                            os.write(body);
                            os.close();
                        }
                        int code = c.getResponseCode();
                        String ct = c.getContentType();
                        in = new BufferedInputStream(code >= 400 ? c.getErrorStream() : c.getInputStream());
                        if (in == null) { jobFail(job, "The server answered " + code); return; }
                        ByteArrayOutputStream bos = new ByteArrayOutputStream();
                        byte[] buf = new byte[16384];
                        long total = 0;
                        int n;
                        while ((n = in.read(buf)) > 0) {
                            total += n;
                            if (total > 25L * 1024 * 1024) { jobFail(job, "That file is too large to import (over 25 MB)"); return; }
                            bos.write(buf, 0, n);
                        }
                        String b64 = Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP);
                        jobDone(job, "{" + Q + "status" + Q + ":" + code
                                + "," + Q + "contentType" + Q + ":" + Q + jsonString(ct == null ? "" : ct) + Q
                                + "," + Q + "body" + Q + ":" + Q + b64 + Q + "}");
                    } catch (Exception e) {
                        String msg = e.getMessage();
                        jobFail(job, (msg == null || msg.isEmpty()) ? e.toString() : msg);
                    } finally {
                        if (in != null) try { in.close(); } catch (IOException ignored) { }
                        if (c != null) c.disconnect();
                    }
                }
            }).start();
            return job.id;
        }

        /* ---- in-app card picker (v1.48.55) ----
         * The system file dialog on some WebView builds will not offer a
         * multi-select even when the page asks for it, so "Import multiple card
         * files" ships its own window instead of the system picker. These two
         * jobs are what that window runs on: list a folder of shared storage,
         * and read the bytes of a file the user checked. Both are confined to
         * the external storage root — a path from outside it is refused, so the
         * page can never be steered anywhere else by a crafted path. */

        /** The shared-storage root the picker is confined to. */
        private String rootPath() {
            try {
                return Environment.getExternalStorageDirectory().getAbsolutePath();
            } catch (Exception e) {
                return "/";
            }
        }

        /** A path the picker may read: anywhere under the shared-storage mounts, or
         *  null when it points outside. A bare or empty path means the primary
         *  root. v1.48.56: besides the primary root, every mounted storage under
         *  /storage (SD cards) is readable too, so the window can see cards kept
         *  on removable storage. The picker's own listings only ever produce
         *  paths inside this set. */
        private String underStorage(String p, String root) {
            String s = (p == null || p.trim().isEmpty() || "/".equals(p.trim())) ? root : p.trim();
            String clean = s.endsWith("/") && s.length() > 1 ? s.substring(0, s.length() - 1) : s;
            if (clean.equals(root) || clean.startsWith(root + "/")) return clean;
            if (clean.startsWith("/storage/")) return clean;
            return null;
        }

        /** List one folder of shared storage: a JSON map of root/path/entries,
         *  directories first, each entry {name, path, dir, size}. Returns a job id. */
        @JavascriptInterface
        public int listFiles(final String dirPath) {
            final Job job = newJob();
            new Thread(new Runnable() {
                @Override public void run() {
                    try {
                        final String root = rootPath();
                        String p = underStorage(dirPath, root);
                        if (p == null) { jobFail(job, "That path is outside the phone's storage"); return; }
                        File dir = new File(p);
                        if (!dir.isDirectory()) { jobFail(job, "That folder no longer exists"); return; }
                        File[] kids = dir.listFiles();
                        if (kids == null) {
                            jobFail(job, "This phone will not let the app read that folder — grant storage access in Android settings, then try again");
                            return;
                        }
                        final int CAP = 800;
                        boolean truncated = kids.length > CAP;
                        if (truncated) kids = Arrays.copyOf(kids, CAP);
                        Arrays.sort(kids, new Comparator<File>() {
                            @Override public int compare(File a, File b) {
                                boolean ad = a.isDirectory(), bd = b.isDirectory();
                                if (ad != bd) return ad ? -1 : 1;
                                return a.getName().toLowerCase(Locale.US)
                                        .compareTo(b.getName().toLowerCase(Locale.US));
                            }
                        });
                        StringBuilder sb = new StringBuilder();
                        sb.append('{').append(Q).append("root").append(Q).append(':').append(Q)
                                .append(jsonString(root)).append(Q)
                                .append(',').append(Q).append("path").append(Q).append(':').append(Q)
                                .append(jsonString(p)).append(Q)
                                .append(',').append(Q).append("truncated").append(Q).append(':')
                                .append(truncated)
                                .append(',').append(Q).append("entries").append(Q).append(':').append('[');
                        for (int i = 0; i < kids.length; i++) {
                            File k = kids[i];
                            if (i > 0) sb.append(',');
                            sb.append('{').append(Q).append("name").append(Q).append(':').append(Q)
                                    .append(jsonString(k.getName())).append(Q)
                                    .append(',').append(Q).append("path").append(Q).append(':').append(Q)
                                    .append(jsonString(k.getAbsolutePath())).append(Q)
                                    .append(',').append(Q).append("dir").append(Q).append(':')
                                    .append(k.isDirectory())
                                    .append(',').append(Q).append("size").append(Q).append(':')
                                    .append(k.isDirectory() ? 0L : k.length())
                                    .append('}');
                        }
                        sb.append(']').append('}');
                        jobDone(job, sb.toString());
                    } catch (Exception e) {
                        String msg = e.getMessage();
                        jobFail(job, (msg == null || msg.isEmpty()) ? e.toString() : msg);
                    }
                }
            }).start();
            return job.id;
        }

        /** Read one file the picker selected, as base64 in the job result so the
         *  web UI can build a File for the importer. Returns a job id. */
        @JavascriptInterface
        public int readFileBytes(final String filePath) {
            final Job job = newJob();
            new Thread(new Runnable() {
                @Override public void run() {
                    try {
                        String root = rootPath();
                        String p = underStorage(filePath, root);
                        if (p == null) { jobFail(job, "That path is outside the phone's storage"); return; }
                        File f = new File(p);
                        if (!f.isFile()) { jobFail(job, "That file is gone or was moved"); return; }
                        long len = f.length();
                        if (len > 30L * 1024 * 1024) {
                            jobFail(job, "That card file is too large to import (over 30 MB)");
                            return;
                        }
                        ByteArrayOutputStream bos = new ByteArrayOutputStream((int) Math.min(len, 1 << 20));
                        FileInputStream in = null;
                        try {
                            in = new FileInputStream(f);
                            byte[] buf = new byte[16384];
                            int n;
                            while ((n = in.read(buf)) > 0) bos.write(buf, 0, n);
                        } finally {
                            if (in != null) try { in.close(); } catch (IOException ignored) { }
                        }
                        String b64 = Base64.encodeToString(bos.toByteArray(), Base64.NO_WRAP);
                        jobDone(job, "{" + Q + "name" + Q + ":" + Q + jsonString(f.getName()) + Q
                                + "," + Q + "size" + Q + ":" + len
                                + "," + Q + "base64" + Q + ":" + Q + b64 + Q + "}");
                    } catch (Exception e) {
                        String msg = e.getMessage();
                        jobFail(job, (msg == null || msg.isEmpty()) ? e.toString() : msg);
                    }
                }
            }).start();
            return job.id;
        }

        /** The storages the picker can browse, as [{name,path}]: the primary
         *  shared storage ("Internal storage") plus every mounted removable
         *  storage under /storage ("SD card"). v1.48.56 — the window shows these
         *  as drives, so cards on a memory card are reachable. */
        @JavascriptInterface
        public String storageRoots() {
            String primary = rootPath();
            /* v1.48.58 — do not depend on a listing of /storage. From Android 11
               on the parent folder of the volumes cannot be listed, even with All
               files access: listFiles() came back null, the drive list was empty
               and the picker opened on a window with nothing to press. The volume
               roots now come from this app's own external files dirs (one entry
               per mounted volume, no permission needed); a /storage listing is
               only an extra, for the phones that still allow one. */
            java.util.LinkedHashMap<String, String> found = new java.util.LinkedHashMap<String, String>();
            addRoot(found, primary, primary);
            File[] own = null;
            try { own = getExternalFilesDirs(null); } catch (Throwable t) { own = null; }
            if (own != null) {
                for (File d : own) {
                    if (d == null) continue;
                    String p = d.getAbsolutePath();
                    int cut = p.indexOf("/Android/");
                    addRoot(found, cut > 0 ? p.substring(0, cut) : p, primary);
                }
            }
            File[] mounts = null;
            try { mounts = new File("/storage").listFiles(); } catch (Throwable t) { mounts = null; }
            if (mounts != null) {
                Arrays.sort(mounts, new Comparator<File>() {
                    @Override public int compare(File a, File b) {
                        return a.getName().compareTo(b.getName());
                    }
                });
                for (File m : mounts) {
                    if (m == null || !m.isDirectory()) continue;
                    addRoot(found, m.getAbsolutePath(), primary);
                }
            }
            if (found.isEmpty()) {
                /* last resort: the primary root, so the window always has one
                   drive to open even when nothing reports as mounted */
                found.put(primary == null ? "/storage/emulated/0" : primary, "Internal storage");
            }
            StringBuilder sb = new StringBuilder();
            sb.append('[');
            boolean first = true;
            for (java.util.Map.Entry<String, String> e : found.entrySet()) {
                if (!first) sb.append(',');
                first = false;
                sb.append('{').append(Q).append("name").append(Q).append(':').append(Q)
                        .append(jsonString(e.getValue())).append(Q)
                        .append(',').append(Q).append("path").append(Q).append(':').append(Q)
                        .append(jsonString(e.getKey())).append(Q).append('}');
            }
            sb.append(']');
            return sb.toString();
        }

        /** Add one mounted storage volume to the picker's drive list. */
        private void addRoot(java.util.Map<String, String> found, String path, String primary) {
            if (path == null) return;
            String clean = path.trim();
            if (clean.endsWith("/")) clean = clean.substring(0, clean.length() - 1);
            if (clean.length() <= 1 || found.containsKey(clean)) return;
            try {
                if (!"mounted".equals(Environment.getStorageState(new File(clean)))) return;
            } catch (Throwable t) {
                return;
            }
            found.put(clean, clean.equals(primary) ? "Internal storage" : "SD card");
        }

        /** Ask for storage read access on the UI thread and report the answer
         *  through a job ({granted:true|false}). v1.48.56 — the picker window
         *  calls this when its grant button is pressed, so a denial shows an
         *  in-window way to grant it instead of an empty list. Already granted:
         *  answers immediately. v1.48.57 — from API 30 on there is no dialog, so
         *  this opens the "All files access" screen and answers when the user
         *  comes back (see onResume). */
        @JavascriptInterface
        public int requestStorageAccess() {
            final Job job = newJob();
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    try {
                        if (hasStorageAccess()) {
                            jobDone(job, "{" + Q + "granted" + Q + ":true}");
                        } else if (Build.VERSION.SDK_INT >= 30) {
                            permJob = job.id;
                            openStorageAccessSettings();
                        } else {
                            permJob = job.id;
                            requestPermissions(new String[]{Manifest.permission.READ_EXTERNAL_STORAGE},
                                    REQ_PICK_PERM);
                        }
                    } catch (Exception e) {
                        jobFail(job, "Could not ask for storage access: " + e.getMessage());
                    }
                }
            });
            return job.id;
        }

        /** Whether the picker may list shared storage right now. The window asks
         *  this when it opens, so an ungranted phone gets the notice and the
         *  button instead of being thrown into the system settings unasked. */
        @JavascriptInterface
        public boolean storageGranted() {
            return hasStorageAccess();
        }

        /** Open the app's page in the system settings, where storage access can
         *  be granted after a denial. */
        @JavascriptInterface
        public void openAppSettings() {
            openStorageAccessSettings();
        }


        /** Download the web bundle and switch to it. Returns a job id. */
        @JavascriptInterface
        public int applyWebUpdate(final String zipUrl, final String rev) {
            final Job job = newJob();
            new Thread(new Runnable() {
                @Override public void run() {
                    File zip = new File(getCacheDir(), "hs-update.zip");
                    zip.delete();
                    String err = httpGet(zipUrl, zip, job);
                    if (err != null) { zip.delete(); jobFail(job, err); return; }
                    job.progress = 40;
                    finishSwap(zip, rev, job);
                }
            }).start();
            return job.id;
        }

        /** Called by the web UI once it has booted on a new bundle. */
        @JavascriptInterface
        public void confirmUpdate() {
            new File(getFilesDir(), OVERLAY_PENDING).delete();
        }

        /** Throw the overlay away and go back to the files bundled in the APK. */
        @JavascriptInterface
        public void clearWebUpdate() {
            deleteDir(overlayDir());
            deleteDir(new File(getFilesDir(), "web.tmp"));
        }

        @JavascriptInterface
        public String jobStatus(int id) {
            Job j;
            synchronized (jobs) { j = jobs.get(id); }
            if (j == null) return jsonError("no such job");
            String r = "{" + Q + "state" + Q + ":" + Q + j.state + Q
                    + "," + Q + "progress" + Q + ":" + j.progress
                    + "," + Q + "message" + Q + ":" + Q + jsonString(j.message) + Q
                    + "," + Q + "result" + Q + ":" + Q + jsonString(j.result) + Q + "}";
            if (!"running".equals(j.state)) synchronized (jobs) { jobs.remove(id); }
            return r;
        }

        private String jsonError(String msg) {
            return "{" + Q + "state" + Q + ":" + Q + "error" + Q
                    + "," + Q + "message" + Q + ":" + Q + jsonString(msg) + Q
                    + "," + Q + "progress" + Q + ":0"
                    + "," + Q + "result" + Q + ":" + Q + Q + "}";
        }

        /** Hand a new APK to Android's installer (only needed when the wrapper changes).
         *  Returns "settings" when it sent the player to allow installs, "started"
         *  when the download began, or "error: …" when it could not start. */
        @JavascriptInterface
        public String installApk(final String url) {
            try {
                if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
                    Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES,
                            Uri.parse("package:" + getPackageName()));
                    i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    try {
                        startActivity(i);
                        toast("Allow installing from this source, then press Install again");
                    } catch (Exception e) {
                        toast("Allow installs from this source for Horde Studio in Android settings");
                    }
                    return "settings";
                }
                final DownloadManager dm = (DownloadManager) getSystemService(DOWNLOAD_SERVICE);
                DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
                r.setTitle("Horde Studio update");
                r.setMimeType("application/vnd.android.package-archive");
                r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
                r.setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, "HordeStudio-update.apk");
                final long id;
                try {
                    id = dm.enqueue(r);
                } catch (Exception e) {
                    toast("Could not start the download: " + e.getMessage());
                    logError("install: could not start the download: " + e.getMessage());
                    return "error: could not start the download";
                }
                toast("Downloading the update…");
                BroadcastReceiver done = new BroadcastReceiver() {
                    @Override public void onReceive(Context ctx, Intent intent) {
                        if (intent.getLongExtra(DownloadManager.EXTRA_DOWNLOAD_ID, -1) != id) return;
                        try { unregisterReceiver(this); } catch (Throwable ignored) { }
                        Uri uri = dm.getUriForDownloadedFile(id);
                        if (uri == null) {
                            toast("The download did not finish");
                            /* The status query API moved between platform
                               versions (query(long[]) before 31, query(Query)
                               from 31 on), so no portable status code: the
                               URL in the log is enough to chase it down. */
                            logError("install: the download did not finish (" + url + ")");
                            return;
                        }
                        Intent i = new Intent(Intent.ACTION_VIEW);
                        i.setDataAndType(uri, "application/vnd.android.package-archive");
                        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
                        try { startActivity(i); }
                        catch (Exception e) {
                            toast("Could not open the installer");
                            logError("install: could not open the installer: " + e.getMessage());
                        }
                    }
                };
                /* DownloadManager broadcasts from a system process, so the
                   receiver must be visible to it. Android 14+ (targeting S+)
                   throws SecurityException when the flag is omitted — that
                   was the "Install failed: com.hordestudio…" toast, and it
                   left the receiver unregistered, so the finished download
                   was never handed to the installer. The constant is a
                   compile-time int, so the value is a harmless no-op on the
                   API 26-32 devices where the flag is unknown. */
                IntentFilter f = new IntentFilter(DownloadManager.ACTION_DOWNLOAD_COMPLETE);
                if (Build.VERSION.SDK_INT >= 26) {
                    registerReceiver(done, f, Context.RECEIVER_EXPORTED);
                } else {
                    registerReceiver(done, f);
                }
                return "started";
            } catch (Exception e) {
                toast("Install failed: " + e.getMessage());
                logError("install: " + e.getClass().getSimpleName() + ": " + e.getMessage());
                return "error: " + e.getClass().getSimpleName();
            }
        }

        /** Apply an update from a zip already on the phone - downloaded in a
         *  browser, sent over chat, copied from a computer. Needs no network at
         *  all, which is what makes it work when the update address is dead. */
        @JavascriptInterface
        public int pickUpdateZip() {
            final Job job = newJob();
            updateJob = job.id;
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    try {
                        Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                        i.setType("application/zip");
                        i.addCategory(Intent.CATEGORY_OPENABLE);
                        startActivityForResult(
                                Intent.createChooser(i, "Choose a Horde Studio update"), REQ_UPDATE);
                    } catch (Exception e) {
                        try {
                            Intent j = new Intent(Intent.ACTION_GET_CONTENT);
                            j.setType("*/*");
                            j.addCategory(Intent.CATEGORY_OPENABLE);
                            startActivityForResult(
                                    Intent.createChooser(j, "Choose a Horde Studio update"), REQ_UPDATE);
                        } catch (Exception e2) {
                            updateJob = 0;
                            jobFail(job, "No file picker is available on this device");
                        }
                    }
                }
            });
            return job.id;
        }

        /** Fallback when the in-app download is blocked: let the browser deal
         *  with it. Android's installer still asks before anything installs. */
        @JavascriptInterface
        public void openDownload(final String url) {
            try {
                Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse(url));
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(i);
            } catch (Exception e) {
                toast("Could not open the browser: " + e.getMessage());
                logError("install: could not open the browser: " + e.getMessage());
            }
        }

        /** Validate a bundle and switch to it. Shared by the network route and
         *  the pick-a-file route, so both get exactly the same guarantees: the
         *  bundle is checked before anything moves, the swap is a single rename,
         *  and the rollback watchdog is armed. */
        private void finishSwap(File zip, String rev, Job job) {
            File tmp = new File(getFilesDir(), "web.tmp");
            deleteDir(tmp);
            String un = unzip(zip, tmp);
            zip.delete();
            if (un != null) { deleteDir(tmp); jobFail(job, un); return; }
            if (!new File(tmp, "index.html").isFile() || !new File(tmp, "js/app.js").isFile()) {
                deleteDir(tmp);
                jobFail(job, "That download is not a Horde Studio bundle");
                return;
            }
            File live = overlayDir();
            File keep = new File(getFilesDir(), "web.old");
            deleteDir(keep);
            if (live.exists()) live.renameTo(keep);
            if (!tmp.renameTo(live)) {
                if (keep.exists()) keep.renameTo(live);
                jobFail(job, "Could not swap in the new files");
                return;
            }
            deleteDir(keep);
            String code = "0";
            try {
                code = String.valueOf(getPackageManager().getPackageInfo(getPackageName(), 0).versionCode);
            } catch (Exception ignored) { }
            String safeRev = (rev == null || rev.length() == 0)
                    ? String.valueOf(System.currentTimeMillis()) : jsonEscape(rev);
            writeFile(new File(getFilesDir(), OVERLAY_REV), safeRev);
            writeFile(new File(getFilesDir(), OVERLAY_APK), code);
            writeFile(new File(getFilesDir(), OVERLAY_PENDING), String.valueOf(System.currentTimeMillis()));
            job.progress = 100;
            jobDone(job, safeRev);
        }

        /** The revision a bundle claims, read without a JSON parser. Empty if
         *  the bundle does not say, in which case the caller invents one. */
        private String revFromBundle(File zip) {
            ZipFile zf = null;
            try {
                zf = new ZipFile(zip);
                ZipEntry e = zf.getEntry("version.json");
                if (e == null) return "";
                InputStream in = zf.getInputStream(e);
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                byte[] buf = new byte[4096];
                int n;
                while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
                in.close();
                String body = new String(out.toByteArray(), "UTF-8");
                int i = body.indexOf("webRev");
                if (i < 0) return "";
                int c = body.indexOf(':', i);
                if (c < 0) return "";
                int q = body.indexOf('"', c + 1);
                if (q < 0) return "";
                int end = body.indexOf('"', q + 1);
                if (end < 0) return "";
                return body.substring(q + 1, end);
            } catch (Exception ignored) {
                return "";
            } finally {
                if (zf != null) try { zf.close(); } catch (Exception ignored) { }
            }
        }

        private void toast(final String msg) {
            runOnUiThread(new Runnable() {
                @Override public void run() {
                    Toast.makeText(MainActivity.this, msg, Toast.LENGTH_LONG).show();
                }
            });
        }

        private String queryDisplayName(Uri uri) {
            android.database.Cursor c = null;
            try {
                c = getContentResolver().query(uri,
                        new String[]{MediaStore.Downloads.DISPLAY_NAME}, null, null, null);
                if (c != null && c.moveToFirst()) return c.getString(0);
            } catch (Exception ignored) { } finally {
                if (c != null) { try { c.close(); } catch (Exception ignored) { } }
            }
            return null;
        }

        private String guessMime(String name) {
            /* one table, shared with the rename-back check below and with the test */
            return mimeForExport(name);
        }
    }
}
