package com.sirbigsad.folio;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.ClipData;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.Insets;
import android.net.ConnectivityManager;
import android.net.NetworkCapabilities;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.util.Base64;
import android.view.HapticFeedbackConstants;
import android.view.View;
import android.view.WindowInsets;
import android.view.WindowInsetsController;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.window.BackEvent;
import android.window.OnBackAnimationCallback;
import android.window.OnBackInvokedCallback;
import android.window.OnBackInvokedDispatcher;

import androidx.browser.customtabs.CustomTabColorSchemeParams;
import androidx.browser.customtabs.CustomTabsIntent;

import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.security.KeyStore;
import java.util.Iterator;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import javax.crypto.Cipher;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** Folio's one screen: a WebView with the reader in it, and a small bridge called "Native". No analytics, no ads. */
public class MainActivity extends Activity {
    static final String ORIGIN = "https://folio.app";
    static final int SAVE_FILE = 41, OPEN_FILE = 42;
    static final String KEY_ALIAS = "folio-secrets";

    private WebView web;
    private FrameLayout box;
    private RedditPipe pipe;
    static String VERSION = "1";
    private boolean ready;
    private final ExecutorService net = Executors.newFixedThreadPool(4);
    private final Handler main = new Handler(Looper.getMainLooper());
    private volatile String pendingOAuth, outgoing, user = "";
    private int barsBg = 0xFFF7F4EF;
    private boolean barsLight = true;
    private float density = 1;
    private Object backCb;
    private boolean backOn;

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        density = getResources().getDisplayMetrics().density;
        user = getSharedPreferences("folio", MODE_PRIVATE).getString("user", "");
        try { VERSION = getPackageManager().getPackageInfo(getPackageName(), 0).versionName; } catch (Exception ignored) { }
        box = new FrameLayout(this);
        setContentView(box);
        pipe = new RedditPipe(this, box, new RedditPipe.Sink() {
            @Override public void deliver(String id, String result) { js("F.NAT._done(" + JSONObject.quote(id) + "," + result + ")"); }
            @Override public void tell(String code) { js(code); }
        });
        edgeToEdge();
        takeIntent(getIntent());
        makeWeb();
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void makeWeb() {
        ready = false;
        web = new WebView(this);
        web.setBackgroundColor(barsBg);
        web.setVerticalScrollBarEnabled(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        box.removeAllViews();
        box.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setTextZoom(100);
        web.addJavascriptInterface(new Bridge(), "Native");
        web.setWebViewClient(new WebViewClient() {
            @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                Uri u = r.getUrl();
                if (u.toString().startsWith(ORIGIN)) return false;
                openTab(u.toString());
                return true;
            }
            @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest r) { return serve(r.getUrl()); }
            @Override public void onPageFinished(WebView v, String url) {
                if (v != web) return;
                ready = true;
                sendInsets();
            }
            @Override public boolean onRenderProcessGone(WebView v, RenderProcessGoneDetail d) {
                if (v == web) web = null;
                try { v.destroy(); } catch (Throwable ignored) { }
                main.post(MainActivity.this::makeWeb);
                return true;
            }
        });
        web.loadUrl(ORIGIN + "/index.html");
    }

    // ---------- edge to edge ----------
    private int insetTop, insetBottom, topPx;
    int topInsetPx() { return topPx; }
    private void edgeToEdge() {
        if (Build.VERSION.SDK_INT < 30) {
            getWindow().setStatusBarColor(barsBg);
            getWindow().setNavigationBarColor(barsBg);
            return;
        }
        getWindow().setDecorFitsSystemWindows(false);
        getWindow().setStatusBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarColor(Color.TRANSPARENT);
        getWindow().setNavigationBarContrastEnforced(false);
        box.setOnApplyWindowInsetsListener((v, ins) -> {
            Insets i = ins.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.displayCutout());
            Insets ime = ins.getInsets(WindowInsets.Type.ime());
            insetTop = Math.round(i.top / density);
            // With the keyboard up the page is made shorter, and the gesture bar's space is not added again.
            boolean kb = ime.bottom > i.bottom;
            insetBottom = kb ? 0 : Math.round(i.bottom / density);
            v.setPadding(0, 0, 0, kb ? ime.bottom : 0);
            topPx = i.top;
            sendInsets();
            return ins;
        });
    }
    private void sendInsets() {
        if (web != null && ready) web.evaluateJavascript("window.F&&F.APP&&F.APP.insets(" + insetTop + "," + insetBottom + ")", null);
    }
    private void applyBars() {
        if (Build.VERSION.SDK_INT >= 30) {
            WindowInsetsController c = getWindow().getInsetsController();
            if (c != null) {
                int m = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS | WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                c.setSystemBarsAppearance(barsLight ? m : 0, m);
            }
        } else {
            getWindow().setStatusBarColor(barsBg);
            getWindow().setNavigationBarColor(barsBg);
            int f = getWindow().getDecorView().getSystemUiVisibility();
            if (Build.VERSION.SDK_INT >= 26) f = barsLight ? (f | View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR) : (f & ~View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR & ~View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR);
            getWindow().getDecorView().setSystemUiVisibility(f);
        }
        getWindow().getDecorView().setBackgroundColor(barsBg);
        if (web != null) web.setBackgroundColor(barsBg);
    }

    // ---------- the back gesture ----------
    // While the page has somewhere to go back to, Folio takes the gesture (and on Android 14 shows the page shrinking
    // as you swipe). On the main feed it lets go, so Android's own back closes the app.
    /** While Reddit's page is shown, the back gesture closes it. */
    void holdBack(boolean on) { if (on) setBack(true); else js("F.APP.backState()"); }
    private void setBack(boolean on) {
        if (Build.VERSION.SDK_INT < 33 || on == backOn) { backOn = on; return; }
        backOn = on;
        OnBackInvokedDispatcher d = getOnBackInvokedDispatcher();
        if (on) {
            if (Build.VERSION.SDK_INT >= 34) {
                backCb = new OnBackAnimationCallback() {
                    @Override public void onBackInvoked() { if (pipe.showing()) pipe.closeOverlay(); else js("F.APP.back()"); }
                    @Override public void onBackProgressed(BackEvent e) { js("F.APP.backProgress(" + e.getProgress() + "," + (e.getSwipeEdge() == BackEvent.EDGE_LEFT) + ")"); }
                    @Override public void onBackCancelled() { js("F.APP.backCancel()"); }
                };
            } else {
                backCb = (OnBackInvokedCallback) () -> { if (pipe.showing()) pipe.closeOverlay(); else js("F.APP.back()"); };
            }
            d.registerOnBackInvokedCallback(OnBackInvokedDispatcher.PRIORITY_DEFAULT, (OnBackInvokedCallback) backCb);
        } else if (backCb != null) {
            d.unregisterOnBackInvokedCallback((OnBackInvokedCallback) backCb);
            backCb = null;
        }
    }
    @SuppressWarnings("deprecation")
    @Override public void onBackPressed() {
        if (pipe != null && pipe.showing()) { pipe.closeOverlay(); return; }
        if (web == null || !ready) { super.onBackPressed(); return; }
        web.evaluateJavascript("F.APP.back()", v -> { if (!"true".equals(v)) MainActivity.super.onBackPressed(); });
    }
    private void js(String code) { if (web != null && ready) web.evaluateJavascript(code, null); }

    // ---------- signing in: folio://oauth-callback ----------
    @Override protected void onNewIntent(Intent i) {
        super.onNewIntent(i);
        takeIntent(i);
        if (pendingOAuth != null && ready) {
            String u = pendingOAuth;
            pendingOAuth = null;
            js("F.APP.oauth(" + JSONObject.quote(u) + ")");
        }
    }
    private void takeIntent(Intent i) {
        if (i == null || i.getData() == null) return;
        Uri u = i.getData();
        if ("folio".equals(u.getScheme()) && "oauth-callback".equals(u.getHost())) pendingOAuth = u.toString();
    }

    @Override protected void onPause() {
        super.onPause();
        try { android.webkit.CookieManager.getInstance().flush(); } catch (Exception ignored) { }
    }

    @Override protected void onResume() {
        super.onResume();
        js("F.APP.look()");
    }

    private void openTab(String url) {
        try {
            CustomTabColorSchemeParams p = new CustomTabColorSchemeParams.Builder().setToolbarColor(barsBg).build();
            CustomTabsIntent t = new CustomTabsIntent.Builder().setDefaultColorSchemeParams(p).setShowTitle(true).build();
            t.launchUrl(this, Uri.parse(url));
        } catch (Exception e) {
            try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception ignored) { }
        }
    }

    // ---------- the app's own files ----------
    private WebResourceResponse serve(Uri u) {
        if (!u.toString().startsWith(ORIGIN)) return null;
        String path = u.getPath() == null ? "/" : u.getPath();
        try {
            String name = path.equals("/") ? "index.html" : path.substring(1);
            if (name.contains("..")) throw new IllegalArgumentException("bad path");
            InputStream in = getAssets().open(name);
            String mime = name.endsWith(".js") ? "text/javascript" : name.endsWith(".css") ? "text/css"
                    : name.endsWith(".html") ? "text/html" : name.endsWith(".ttf") ? "font/ttf" : name.endsWith(".woff2") ? "font/woff2" : "application/octet-stream";
            return new WebResourceResponse(mime, mime.startsWith("font/") ? null : "utf-8", in);
        } catch (Exception e) {
            WebResourceResponse res = new WebResourceResponse("text/plain", "utf-8", new ByteArrayInputStream(new byte[0]));
            res.setStatusCodeAndReasonPhrase(404, "Not found");
            return res;
        }
    }
    private File dataFile(String name) {
        File d = new File(getFilesDir(), "data");
        if (!d.exists()) d.mkdirs();
        return new File(d, name.replaceAll("[^A-Za-z0-9._-]", "_"));
    }
    static String readAll(InputStream in) throws Exception {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
        return new String(out.toByteArray(), StandardCharsets.UTF_8);
    }

    // ---------- secrets (the Reddit sign-in), sealed with a key kept in the Android Keystore ----------
    private SecretKey key() throws Exception {
        KeyStore ks = KeyStore.getInstance("AndroidKeyStore");
        ks.load(null);
        if (ks.containsAlias(KEY_ALIAS)) return ((KeyStore.SecretKeyEntry) ks.getEntry(KEY_ALIAS, null)).getSecretKey();
        KeyGenerator g = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore");
        g.init(new KeyGenParameterSpec.Builder(KEY_ALIAS, KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build());
        return g.generateKey();
    }
    private SharedPreferences secrets() { return getSharedPreferences("secrets", MODE_PRIVATE); }

    // ---------- the bridge ----------
    class Bridge {
        /** An HTTP request off the main thread; the answer goes to F.NAT._done(id, {status, headers, body}). */
        @JavascriptInterface public void fetch(final String id, final String url, final String opts) {
            // Guest reading of www.reddit.com goes through the hidden browser, which can pass Reddit's check.
            if (url != null && ((url.startsWith("https://www.reddit.com/") || url.startsWith("https://old.reddit.com/")) && !url.contains("/api/v1/access_token"))) { pipe.fetch(id, url, opts); return; }
            net.execute(() -> {
                JSONObject res = new JSONObject();
                HttpURLConnection c = null;
                try {
                    JSONObject o = new JSONObject(opts == null || opts.isEmpty() ? "{}" : opts);
                    String method = o.optString("method", "GET");
                    if (!url.startsWith("https://")) throw new IllegalArgumentException("https only");
                    c = (HttpURLConnection) new URL(url).openConnection();
                    c.setConnectTimeout(15000);
                    c.setReadTimeout(25000);
                    c.setInstanceFollowRedirects(true);
                    c.setRequestMethod(method);
                    // Signed in (oauth.reddit.com and the token call): Reddit's API name for the app.
                    // Guest reading: the phone's own browser name, as Reddit refuses app names that are not signed in.
                    boolean api = url.startsWith("https://oauth.reddit.com/") || url.contains("/api/v1/access_token");
                    String ua = null;
                    try { ua = android.webkit.WebSettings.getDefaultUserAgent(MainActivity.this).replace("; wv)", ")"); } catch (Exception ignored) { }
                    if (ua == null || ua.isEmpty()) ua = "Mozilla/5.0 (Linux; Android " + Build.VERSION.RELEASE + "; SM-S948B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36";
                    c.setRequestProperty("User-Agent", api
                            ? "android:com.sirbigsad.folio:v" + VERSION + " (by /u/" + (user.isEmpty() ? "folio_personal_reader" : user) + ")"
                            : ua);
                    c.setRequestProperty("Accept-Language", "en-US,en;q=0.9");
                    if (!api) c.setRequestProperty("Accept", url.contains(".rss") ? "application/atom+xml,application/xml;q=0.9,*/*;q=0.8" : url.contains(".json") ? "application/json,text/plain;q=0.9,*/*;q=0.8" : "text/html,application/xhtml+xml,*/*;q=0.8");
                    JSONObject h = o.optJSONObject("headers");
                    if (h != null) for (Iterator<String> it = h.keys(); it.hasNext(); ) { String k = it.next(); c.setRequestProperty(k, h.getString(k)); }
                    String body = o.optString("body", "");
                    if ("POST".equals(method)) {
                        c.setDoOutput(true);
                        try (OutputStream os = c.getOutputStream()) { os.write(body.getBytes(StandardCharsets.UTF_8)); }
                    }
                    int code = c.getResponseCode();
                    InputStream in = code >= 400 ? c.getErrorStream() : (code == 304 ? null : c.getInputStream());
                    String text = in == null ? "" : readAll(in);
                    JSONObject hs = new JSONObject();
                    for (Map.Entry<String, List<String>> e : c.getHeaderFields().entrySet()) {
                        if (e.getKey() != null && e.getValue() != null && !e.getValue().isEmpty()) hs.put(e.getKey().toLowerCase(), e.getValue().get(0));
                    }
                    res.put("status", code);
                    res.put("headers", hs);
                    res.put("body", text);
                } catch (Exception e) {
                    try { res.put("status", 0); res.put("headers", new JSONObject()); res.put("body", ""); res.put("error", String.valueOf(e)); } catch (Exception ignored) { }
                } finally {
                    if (c != null) c.disconnect();
                }
                final String call = "F.NAT._done(" + JSONObject.quote(id) + "," + res + ")";
                main.post(() -> js(call));
            });
        }

        @JavascriptInterface public String get(String name) {
            File f = dataFile(name);
            if (!f.exists()) return "";
            try (FileInputStream in = new FileInputStream(f)) { return readAll(in); } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public boolean put(String name, String text) {
            File f = dataFile(name), tmp = new File(f.getPath() + ".tmp");
            try (FileOutputStream out = new FileOutputStream(tmp)) {
                out.write(text.getBytes(StandardCharsets.UTF_8));
                out.getFD().sync();
            } catch (Exception e) { return false; }
            return tmp.renameTo(f);
        }
        @JavascriptInterface public boolean del(String name) { return dataFile(name).delete(); }

        @JavascriptInterface public void haptic(String kind) {
            main.post(() -> {
                if (web == null) return;
                int k;
                switch (kind == null ? "" : kind) {
                    case "heavy": k = HapticFeedbackConstants.LONG_PRESS; break;
                    case "confirm": k = Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.CONFIRM : HapticFeedbackConstants.CONTEXT_CLICK; break;
                    case "reject": k = Build.VERSION.SDK_INT >= 30 ? HapticFeedbackConstants.REJECT : HapticFeedbackConstants.LONG_PRESS; break;
                    case "seg": k = Build.VERSION.SDK_INT >= 34 ? HapticFeedbackConstants.SEGMENT_TICK : HapticFeedbackConstants.CLOCK_TICK; break;
                    default: k = HapticFeedbackConstants.CLOCK_TICK;
                }
                web.performHapticFeedback(k);
            });
        }
        @JavascriptInterface public void openUrl(String url) {
            if (url == null) return;
            if (url.startsWith("https://www.reddit.com/api/v1/authorize")) {
                // Sign in happens in the phone's browser, which then hands folio://oauth-callback back to Folio.
                main.post(() -> { try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse(url))); } catch (Exception ignored) { } });
                return;
            }
            main.post(() -> openTab(url));
        }
        @JavascriptInterface public void share(String title, String url) {
            main.post(() -> {
                Intent i = new Intent(Intent.ACTION_SEND);
                i.setType("text/plain");
                i.putExtra(Intent.EXTRA_SUBJECT, title);
                i.putExtra(Intent.EXTRA_TEXT, title + "\n" + url);
                try { startActivity(Intent.createChooser(i, "Share")); } catch (Exception ignored) { }
            });
        }
        @JavascriptInterface public boolean wifi() {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            NetworkCapabilities nc = cm == null ? null : cm.getNetworkCapabilities(cm.getActiveNetwork());
            return nc != null && (nc.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) || nc.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) || !cm.isActiveNetworkMetered());
        }
        @JavascriptInterface public boolean online() {
            ConnectivityManager cm = (ConnectivityManager) getSystemService(Context.CONNECTIVITY_SERVICE);
            NetworkCapabilities nc = cm == null ? null : cm.getNetworkCapabilities(cm.getActiveNetwork());
            return nc != null && nc.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        }
        @JavascriptInterface public void bars(String bg, boolean light) {
            main.post(() -> {
                try { barsBg = Color.parseColor(bg); } catch (Exception ignored) { }
                barsLight = light;
                applyBars();
            });
        }
        @JavascriptInterface public void showReddit() { pipe.show(); }
        @JavascriptInterface public void pipeRetry() { pipe.retry(); }
        @JavascriptInterface public String pipeState() { return String.valueOf(pipe.state); }
        @JavascriptInterface public String pipeReport() { return pipe.report; }
        @JavascriptInterface public void canBack(boolean on) { main.post(() -> setBack(on)); }
        @JavascriptInterface public String takeOAuth() { String u = pendingOAuth; pendingOAuth = null; return u == null ? "" : u; }
        @JavascriptInterface public void setUser(String u) {
            user = u == null ? "" : u.replaceAll("[^A-Za-z0-9_-]", "");
            getSharedPreferences("folio", MODE_PRIVATE).edit().putString("user", user).apply();
        }

        @JavascriptInterface public String secretGet(String name) {
            String v = secrets().getString(name, "");
            if (v.isEmpty()) return "";
            try {
                byte[] all = Base64.decode(v, Base64.NO_WRAP);
                Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
                c.init(Cipher.DECRYPT_MODE, key(), new GCMParameterSpec(128, all, 0, 12));
                return new String(c.doFinal(all, 12, all.length - 12), StandardCharsets.UTF_8);
            } catch (Exception e) { return ""; }
        }
        @JavascriptInterface public boolean secretPut(String name, String value) {
            if (value == null || value.isEmpty()) { secrets().edit().remove(name).apply(); return true; }
            try {
                Cipher c = Cipher.getInstance("AES/GCM/NoPadding");
                c.init(Cipher.ENCRYPT_MODE, key());
                byte[] iv = c.getIV(), ct = c.doFinal(value.getBytes(StandardCharsets.UTF_8));
                byte[] all = new byte[iv.length + ct.length];
                System.arraycopy(iv, 0, all, 0, iv.length);
                System.arraycopy(ct, 0, all, iv.length, ct.length);
                secrets().edit().putString(name, Base64.encodeToString(all, Base64.NO_WRAP)).apply();
                return true;
            } catch (Exception e) { return false; }
        }

        /** The backup file: the phone's own "save to" and "open" pickers. Nothing else is touched. */
        @JavascriptInterface public String saveFile(String name, String text) {
            outgoing = text;
            main.post(() -> {
                Intent i = new Intent(Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("application/json");
                i.putExtra(Intent.EXTRA_TITLE, name);
                try { startActivityForResult(i, SAVE_FILE); } catch (Exception e) { js("F.APP.toast('No file picker on this phone')"); }
            });
            return "ok";
        }
        @JavascriptInterface public String openFile() {
            main.post(() -> {
                Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                i.putExtra(Intent.EXTRA_MIME_TYPES, new String[]{"application/json", "text/plain", "application/octet-stream"});
                try { startActivityForResult(i, OPEN_FILE); } catch (Exception e) { js("F.APP.toast('No file picker on this phone')"); }
            });
            return "ok";
        }
    }

    @Override protected void onActivityResult(int code, int res, Intent data) {
        super.onActivityResult(code, res, data);
        if (res != RESULT_OK || data == null || data.getData() == null) return;
        Uri u = data.getData();
        if (code == SAVE_FILE && outgoing != null) {
            try (OutputStream out = getContentResolver().openOutputStream(u, "wt")) {
                out.write(outgoing.getBytes(StandardCharsets.UTF_8));
                js("F.APP.toast('Backup saved')");
            } catch (Exception e) { js("F.APP.toast('Could not save the backup')"); }
            outgoing = null;
        } else if (code == OPEN_FILE) {
            try (InputStream in = getContentResolver().openInputStream(u)) {
                String text = readAll(in);
                js("F.APP.imported(" + JSONObject.quote(text) + ")");
            } catch (Exception e) { js("F.APP.toast('Could not read that file')"); }
        }
    }
}
