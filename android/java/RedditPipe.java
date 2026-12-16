package com.sirbigsad.folio;

import android.annotation.SuppressLint;
import android.graphics.Color;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebResourceRequest;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;

/**
 * Reddit checks guests with a small page that only a real browser can pass. This is that browser: a hidden WebView
 * that opens reddit.com once, lets Reddit's check run, and then asks for posts from inside reddit.com itself,
 * exactly as a browser tab would. If Reddit shows a puzzle, the page is shown to you to pass once (show()).
 */
class RedditPipe {
    interface Sink { void deliver(String id, String resultJson); void tell(String js); }

    static final String HOME = "https://www.reddit.com/";
    private final MainActivity act;
    private final FrameLayout box;
    private final Sink sink;
    private final Handler main = new Handler(Looper.getMainLooper());
    private WebView view;
    private LinearLayout overlay;
    /** 0 not started, 1 opening reddit.com, 2 ready, 3 Reddit wants you to look (or it never got ready). */
    int state = 0;
    private int step = 0;
    private final ArrayList<String[]> waiting = new ArrayList<>();
    /** Jobs run one at a time: opening a page would cut off a request running in the old one. */
    private final ArrayList<String[]> queue = new ArrayList<>();
    private String[] cur = null;
    private Runnable curTimer = null;

    RedditPipe(MainActivity a, FrameLayout box, Sink sink) { this.act = a; this.box = box; this.sink = sink; }

    /** A request for www.reddit.com. Runs now if the pipe is ready, or after it is. */
    void fetch(String id, String url, String opts) {
        main.post(() -> {
            if (state == 2) { queue.add(new String[]{id, url, opts}); pump(); return; }
            waiting.add(new String[]{id, url, opts});
            if (state == 0) open();
            else if (state == 3) flushFailed();
        });
    }

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    private void open() {
        state = 1;
        step = 0;
        if (view == null) {
            view = new WebView(act);
            WebSettings s = view.getSettings();
            s.setJavaScriptEnabled(true);
            s.setDomStorageEnabled(true);
            s.setBlockNetworkImage(true);
            s.setMediaPlaybackRequiresUserGesture(true);
            try { s.setUserAgentString(WebSettings.getDefaultUserAgent(act).replace("; wv)", ")")); } catch (Exception ignored) { }
            CookieManager.getInstance().setAcceptCookie(true);
            view.addJavascriptInterface(new Pipe(), "FolioPipe");
            view.setWebViewClient(new WebViewClient() {
                @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest r) {
                    String u = r.getUrl().toString();
                    return !(u.startsWith("https://www.reddit.com/") || u.startsWith("https://reddit.com/") || u.startsWith("https://old.reddit.com/"));
                }
                @Override public void onPageFinished(WebView v, String url) {
                    if (cur != null && isPage(cur)) watchPage(cur[0], cur[1].contains("/comments/"), cur[1].contains("#folio-more"));
                    else if (state != 2) probeSoon(900);
                }
            });
            // Behind the reader, full size but see-through and covered: Reddit loads comments only for a real-sized screen.
            FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(-1, -1);
            view.setAlpha(0f);
            box.addView(view, 0, lp);
        }
        // Light first (robots.txt); the full front page only if Reddit wants its check to run.
        view.loadUrl(HOME + "robots.txt");
        main.postDelayed(giveUp, 25000);
    }

    private final Runnable giveUp = this::giveUpNow;
    private final Runnable giveUpLater = this::giveUpLaterNow;
    private void giveUpNow() {
        if (state != 1) return;
        if (step == 0) { step = 1; view.loadUrl(HOME); main.postDelayed(giveUpLater, 20000); }
    }
    private void giveUpLaterNow() {
        if (state != 1) return;
        state = 3;
        flushFailed();
        sink.tell("F.APP.pipeNeedsYou && F.APP.pipeNeedsYou()");
    }

    /** What the last check found, shown in Settings, Check connection. */
    volatile String report = "";

    // Asks Reddit three ways from inside reddit.com: its JSON, its RSS, and its normal page. Any one that works will do.
    private void probeSoon(long ms) {
        main.postDelayed(() -> {
            if (state == 2 || view == null) return;
            view.evaluateJavascript("(function(){"
                    + "function get(u){return fetch(u,{credentials:'include'}).then(function(r){return r.text().then(function(t){return {s:r.status,t:t}})},function(){return {s:0,t:''}})}"
                    + "Promise.all([get('/r/books/hot.json?limit=1&raw_json=1'),get('/r/books/hot/.rss?limit=1'),get('/r/books/hot/')]).then(function(a){"
                    + "var j=false;try{JSON.parse(a[0].t);j=a[0].s===200}catch(e){}"
                    + "var r=a[1].s===200&&/<feed[\\s>]/.test(a[1].t.slice(0,600));"
                    + "var h=(a[2].s===200&&a[2].t.indexOf('<shreddit-post')>=0)||!!document.querySelector('shreddit-app');"
                    + "function cut(x){return x.t.replace(/<[^>]*>/g,' ').replace(/\\s+/g,' ').trim().slice(0,100)}"
                    + "FolioPipe.probe(j||r||h,JSON.stringify({page:location.href,json:[a[0].s,j,j?'':cut(a[0])],rss:[a[1].s,r,r?'':cut(a[1])],html:[a[2].s,h,h?'':cut(a[2])]}))})})()", null);
        }, ms);
    }

    private void ready() {
        if (state == 2) return;
        state = 2;
        hideOverlay();
        queue.addAll(waiting);
        waiting.clear();
        pump();
        sink.tell("F.APP.pipeReady && F.APP.pipeReady()");
    }
    private void notYet() {
        if (state == 2) return;
        // Robots.txt did not do it: open the front page so Reddit's check can run (once).
        if (step == 0) { step = 1; view.loadUrl(HOME); main.postDelayed(giveUpLater, 20000); }
    }

    /** Every request still waiting is answered "no", so the page can try its RSS route or say what happened. */
    private void flushFailed() {
        ArrayList<String[]> w = new ArrayList<>(waiting);
        w.addAll(queue);
        waiting.clear();
        queue.clear();
        String msg = "{\"status\":403,\"headers\":{},\"body\":\"Folio's browser could not read Reddit yet.\",\"pipe\":\"needs-you\"}";
        for (String[] r : w) sink.deliver(r[0], msg);
    }

    private static boolean isPage(String[] j) {
        String u = j[1], o = j[2] == null ? "" : j[2];
        return !o.contains("\"POST\"") && !u.contains(".json") && !u.contains(".rss") && !u.contains("/api/");
    }
    private void pump() {
        if (cur != null || queue.isEmpty() || state != 2 || overlay != null) return;
        cur = queue.remove(0);
        final String id = cur[0];
        if (isPage(cur)) {
            // A normal page is opened as you would open it, so Reddit's own check can run; then its posts are read.
            curTimer = () -> grab(id, false);
            main.postDelayed(curTimer, cur[1].contains("#folio-more") ? 60000 : cur[1].contains("/comments/") ? 30000 : 25000);
            view.loadUrl(cur[1]);
        } else {
            curTimer = () -> finish(id, "{\"status\":0,\"headers\":{},\"body\":\"\"}");
            main.postDelayed(curTimer, 30000);
            run(cur[0], cur[1], cur[2]);
        }
    }
    private void finish(String id, String result) {
        if (cur == null || !cur[0].equals(id)) return;
        if (curTimer != null) main.removeCallbacks(curTimer);
        cur = null;
        curTimer = null;
        sink.deliver(id, result);
        pump();
    }
    /** The page as it stands, without its scripts and styles. */
    private static final String SNAP = "(function(){var d=document.documentElement.cloneNode(true);"
            + "d.querySelectorAll('script,style,svg,link,noscript').forEach(function(e){e.remove()});return d.outerHTML})()";
    private void grab(String id, boolean ok) {
        if (cur == null || !cur[0].equals(id)) return;
        // Answer within 5 more seconds even if the page cannot be read.
        main.postDelayed(() -> finish(id, "{\"status\":0,\"headers\":{},\"body\":\"\"}"), 5000);
        view.evaluateJavascript(SNAP, v -> {
            String html = "";
            try { html = new JSONArray("[" + v + "]").getString(0); } catch (Exception ignored) { }
            finish(id, pageResult(html));
        });
    }
    private static String pageResult(String html) {
        try { return new JSONObject().put("status", 200).put("headers", new JSONObject()).put("body", html == null ? "" : html).toString(); }
        catch (Exception e) { return "{\"status\":0,\"headers\":{},\"body\":\"\"}"; }
    }
    /**
     * After each load (Reddit's check may reload the page), wait for posts to be on it. On a thread, Reddit sends only
     * the first few comments and loads the rest as you scroll: scroll, tap its "more replies" and "more comments"
     * buttons, and copy the page once no new comments have come for a few seconds (or at the limit).
     */
    private void watchPage(String id, boolean thread, boolean deep) {
        String send = "FolioPipe.page(" + JSONObject.quote(id) + "," + SNAP + ")";
        if (cur != null && cur[1].startsWith("https://old.reddit.com/")) {
            // Old Reddit writes most comments into the page. The rest sit behind "load more comments" (pressed here, Reddit's
            // own page script fetches them) and "continue this thread" (fetched here and put in place). Copy the page once
            // no new comments have come for a few seconds, or at the time limit.
            view.evaluateJavascript("(function(){var t0=Date.now(),last=-1,same=0,busy=0,limit=" + (deep ? 55000 : 22000) + ",deeps=" + (deep ? 40 : 12) + ";"
                    + "function n(){return document.querySelectorAll('.commentarea .thing.comment').length}"
                    + "function more(){document.querySelectorAll('.commentarea .morechildren a').forEach(function(a){if(!a.__f&&/load more/i.test(a.textContent)){a.__f=1;try{a.click()}catch(e){}}})}"
                    + "function cont(){document.querySelectorAll('.commentarea .deepthread a').forEach(function(a){if(a.__f||deeps<=0)return;a.__f=1;deeps--;busy++;"
                    + "var h=(a.getAttribute('href')||'').split('?')[0].split('#')[0],p=h.split('/').filter(Boolean),id='t1_'+p[p.length-1];"
                    + "fetch(h+(h.indexOf('?')<0?'?':'&')+'limit=500',{credentials:'include'}).then(function(r){return r.text()}).then(function(t){"
                    + "var d=new DOMParser().parseFromString(t,'text/html'),top=d.querySelector('.commentarea > .sitetable > .thing.comment');"
                    + "if(!top)return;var mine=document.querySelector('.commentarea .thing[data-fullname=\"'+top.getAttribute('data-fullname')+'\"]');"
                    + "var kids=top.querySelector(':scope > .child');"
                    + "if(mine&&kids){var mc=mine.querySelector(':scope > .child');if(mc)mc.innerHTML=kids.innerHTML;var dt=a.closest('.deepthread');if(dt&&!mine.contains(dt))dt.remove()}"
                    + "else{var dt2=a.closest('.deepthread');if(dt2)dt2.outerHTML=top.outerHTML}"
                    + "}).catch(function(){}).then(function(){busy--})})}"
                    + "function tick(){if(!document.querySelector('.commentarea, #siteTable .thing')){if(Date.now()-t0<20000)setTimeout(tick,500);return}"
                    + "var k=n();if(k===last&&!busy)same++;else{same=0;last=k}"
                    + "if(k>=1500||Date.now()-t0>limit||same>=5){" + send + ";return}"
                    + "more();cont();setTimeout(tick,700)}tick()})()", null);
            return;
        }
        if (!thread) {
            view.evaluateJavascript("(function(){var n=0;function tick(){if(document.querySelector('shreddit-post')){setTimeout(function(){" + send + "},400);return}"
                    + "if(n++<40)setTimeout(tick,500)}tick()})()", null);
            return;
        }
        view.evaluateJavascript("(function(){var t0=Date.now(),last=-1,same=0,max=" + (deep ? 800 : 300) + ",limit=" + (deep ? 50000 : 20000) + ";"
                + "function n(){return document.querySelectorAll('shreddit-comment').length}"
                + "function poke(){"
                + "document.querySelectorAll('faceplate-partial').forEach(function(p){try{p.scrollIntoView({block:'center'})}catch(e){}});"
                + "document.querySelectorAll('button').forEach(function(b){var x=(b.textContent||'').replace(/\\s+/g,' ').trim();"
                + "if(/^\\d*\\s*more repl|more comments|view more|load more/i.test(x)&&!b.__folio){b.__folio=1;try{b.click()}catch(e){}}});"
                + "window.scrollTo(0,document.documentElement.scrollHeight)}"
                + "function tick(){if(!document.querySelector('shreddit-post')){if(Date.now()-t0<20000)setTimeout(tick,500);return}"
                + "var k=n();if(k===last)same++;else{same=0;last=k}"
                + "if(k>=max||Date.now()-t0>limit||(k>0&&same>=6)||same>=12){" + send + ";return}"
                + "poke();setTimeout(tick,600)}tick()})()", null);
    }

    private void run(String id, String url, String opts) {
        String method = "GET", headers = "{}", body = "";
        try {
            JSONObject o = new JSONObject(opts == null || opts.isEmpty() ? "{}" : opts);
            method = o.optString("method", "GET");
            JSONObject h = o.optJSONObject("headers");
            if (h != null) headers = h.toString();
            body = o.optString("body", "");
        } catch (Exception ignored) { }
        String path = url.replaceFirst("^https://(www\\.)?reddit\\.com", "");
        String js = "(function(){var id=" + JSONObject.quote(id) + ";"
                + "fetch(" + JSONObject.quote(path) + ",{method:" + JSONObject.quote(method) + ",credentials:'include',headers:" + headers
                + (method.equals("POST") ? ",body:" + JSONObject.quote(body) : "") + "})"
                + ".then(function(r){var h={};r.headers.forEach(function(v,k){h[k]=v});return r.text().then(function(t){FolioPipe.done(id,JSON.stringify({status:r.status,headers:h,body:t}))})})"
                + ".catch(function(e){FolioPipe.done(id,JSON.stringify({status:0,headers:{},body:''}))})})()";
        view.evaluateJavascript(js, null);
    }

    class Pipe {
        @JavascriptInterface public void done(String id, String result) {
            main.post(() -> finish(id, result));
        }
        @JavascriptInterface public void page(String id, String html) { final String r = pageResult(html); main.post(() -> finish(id, r)); }
        @JavascriptInterface public void probe(boolean ok, String what) { report = what == null ? "" : what; main.post(() -> { if (ok) ready(); else notYet(); }); }
    }

    // ---------- showing the page to you, when Reddit wants a person ----------
    void show() {
        main.post(() -> {
            if (view == null) open();
            if (cur != null) { String[] c = cur; queue.add(0, c); if (curTimer != null) main.removeCallbacks(curTimer); cur = null; curTimer = null; }
            state = 1;
            step = 1;
            view.getSettings().setBlockNetworkImage(false);
            box.removeView(view);
            overlay = new LinearLayout(act);
            overlay.setOrientation(LinearLayout.VERTICAL);
            overlay.setBackgroundColor(Color.WHITE);
            LinearLayout bar = new LinearLayout(act);
            bar.setGravity(Gravity.CENTER_VERTICAL);
            int pad = Math.round(12 * act.getResources().getDisplayMetrics().density);
            bar.setPadding(pad, pad + act.topInsetPx(), pad, pad);
            TextView t = new TextView(act);
            t.setText("Pass Reddit's check once, then tap Done");
            t.setTextColor(0xFF1E1D1B);
            t.setTextSize(15);
            bar.addView(t, new LinearLayout.LayoutParams(0, -2, 1));
            Button done = new Button(act);
            done.setText("Done");
            done.setOnClickListener(v -> afterDone());
            bar.addView(done);
            overlay.addView(bar, new LinearLayout.LayoutParams(-1, -2));
            view.setAlpha(1f);
            overlay.addView(view, new LinearLayout.LayoutParams(-1, 0, 1));
            box.addView(overlay, new FrameLayout.LayoutParams(-1, -1));
            act.holdBack(true);
            view.loadUrl(HOME);
            main.removeCallbacks(giveUpLater);
            main.postDelayed(giveUpLater, 180000);
        });
    }
    private void hideOverlay() {
        if (overlay == null) return;
        overlay.removeView(view);
        box.removeView(overlay);
        overlay = null;
        act.holdBack(false);
        view.setAlpha(0f);
        view.getSettings().setBlockNetworkImage(true);
        box.addView(view, 0, new FrameLayout.LayoutParams(-1, -1));
    }
    boolean showing() { return overlay != null; }
    void closeOverlay() { main.post(this::afterDone); }
    /** Done (or back): check again now, and answer within 10 seconds either way. */
    private void afterDone() {
        hideOverlay();
        state = 1;
        probeSoon(100);
        main.removeCallbacks(giveUpLater);
        main.postDelayed(giveUpLater, 10000);
    }
    /** Start again (after "Try again" or Done): forget that it failed. */
    void retry() { main.post(() -> { if (state == 3) { state = 1; step = 1; probeSoon(100); main.removeCallbacks(giveUpLater); main.postDelayed(giveUpLater, 12000); } }); }
}
