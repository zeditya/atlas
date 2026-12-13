package ac.atlas.student;

import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.EdgeToEdge;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * Phase 2A/2C spike: login bridge (debug APK only).
 *
 * Opens the student's own UPES portal login in the WebView. The student signs
 * in themselves (reCAPTCHA included); this code never reads the password,
 * cookies, tokens, or any form field. An injected fetch/XHR tee copies only
 * response bodies whose URLs look like the attendance/timetable endpoints;
 * the native side classifies them by shape (dropdown / summary / timetable),
 * keeps them in memory only (never logged, never persisted), and hands them
 * to window.AtlasUpesSync.importPayloads on the local Atlas page.
 */
public class MainActivity extends BridgeActivity {

    private static final String PORTAL_URL = "https://myupes-beta.upes.ac.in/";
    private static final String LOCAL_PREFIX = "https://localhost/";

    private WebView webView;
    private TextView statusView;
    private String dropdownJson = null;
    private String summaryJson = null;
    private String timetableJson = null;
    private boolean pendingImport = false;
    private boolean loggedInStep = false;
    private boolean selfFetchAttempted = false;
    private boolean syncTapped = false;

    private static final String HOOK = """
            (function () {
              if (window.__atlasSpikeHooked) return;
              window.__atlasSpikeHooked = true;
              function hit(u) {
                u = String(u || '').toLowerCase();
                return u.indexOf('attendancedropdown') >= 0 || u.indexOf('studentattendance') >= 0 || u.indexOf('attendance') >= 0 || u.indexOf('timetable') >= 0;
              }
              function urlOf(a) { try { return (a && a.url) || a || ''; } catch (e) { return ''; } }
              var of = window.fetch;
              if (of) {
                window.fetch = function () {
                  var args = arguments;
                  var p = of.apply(this, args);
                  try {
                    if (hit(urlOf(args[0]))) {
                      p.then(function (r) {
                        try { r.clone().text().then(function (t) { try { window.AndroidAtlasBridge.post('fetch', t); } catch (e) {} }).catch(function () {}); } catch (e) {}
                      }).catch(function () {});
                    }
                  } catch (e) {}
                  return p;
                };
              }
              var oo = XMLHttpRequest.prototype.open;
              var os = XMLHttpRequest.prototype.send;
              XMLHttpRequest.prototype.open = function (m, u) { this.__atlasUrl = u; return oo.apply(this, arguments); };
              XMLHttpRequest.prototype.send = function () {
                var xhr = this;
                try {
                  if (hit(xhr.__atlasUrl)) {
                    xhr.addEventListener('load', function () {
                      try {
                        var t = (!xhr.responseType || xhr.responseType === 'text') ? xhr.responseText : '';
                        if (t) window.AndroidAtlasBridge.post('xhr', String(t));
                      } catch (e) {}
                    });
                  }
                } catch (e) {}
                return os.apply(this, arguments);
              };
            })();
            """;

    // Best-effort self-fetch from inside the logged-in portal page (same
    // origin, the page's own session; cookies/tokens are never read).
    // Candidate paths are tried in order; only bodies matching the three
    // known shapes are posted back, everything else is dropped.
    private static final String SELF_FETCH = """
            (function () {
              async function tryPaths(paths, check) {
                for (var i = 0; i < paths.length; i++) {
                  try {
                    var r = await fetch(paths[i], { credentials: 'include' });
                    if (!r.ok) continue;
                    var t = await r.text();
                    var j; try { j = JSON.parse(t); } catch (e) { continue; }
                    if (check(j)) { window.AndroidAtlasBridge.post('self-fetch', t); return true; }
                  } catch (e) {}
                }
                return false;
              }
              (async function () {
                await tryPaths(['/attendancedropdown', '/connectportal/attendancedropdown', '/api/attendancedropdown'], function (j) { return !!(j && j.TermDropdownDetailsList); });
                await tryPaths(['/studentattendancesummary', '/connectportal/studentattendancesummary', '/api/studentattendancesummary'], function (j) { return !!(j && j.AttendanceInfo); });
                await tryPaths(['/timetable', '/connectportal/timetable', '/api/timetable', '/studenttimetable', '/connectportal/studenttimetable'], function (j) { return Array.isArray(j) || !!(j && (j.timetable || j.Timetable || j.Schedule || j.schedule || j.entries)); });
              })();
            })();
            """;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        webView = getBridge().getWebView();
        webView.addJavascriptInterface(new PortalBridge(), "AndroidAtlasBridge");

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        // The portal's own session cookies inside its WebView only.
        // This app never reads CookieManager.
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);

        getBridge().setWebViewClient(new BridgeWebViewClient(getBridge()) {
            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                super.onPageStarted(view, url, favicon);
                selfFetchAttempted = false;
                view.evaluateJavascript(HOOK, null);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                view.evaluateJavascript(HOOK, null);
                if (pendingImport && url != null && url.startsWith(LOCAL_PREFIX)) {
                    pendingImport = false;
                    doImport();
                    return;
                }
                if (isPortalUrl(url) && !isLoginUrl(url)) {
                    loggedInStep = true;
                    if (!selfFetchAttempted) {
                        selfFetchAttempted = true;
                        // Best-effort: ask the logged-in portal page itself (same
                        // origin, page's own session) for the three payloads.
                        // Cookies/tokens are never read; bodies are classified
                        // by shape in classify() and dropped if they don't match.
                        view.evaluateJavascript(SELF_FETCH, null);
                    }
                }
                refreshSteps();
            }
        });

        float density = getResources().getDisplayMetrics().density;

        statusView = new TextView(this);
        statusView.setTextColor(Color.WHITE);
        statusView.setTextSize(13);
        statusView.setBackgroundColor(0xCC000000);
        int padH = (int) (12 * density), padV = (int) (8 * density);
        statusView.setPadding(padH, padV, padH, padV);
        FrameLayout.LayoutParams statusLp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        statusLp.gravity = Gravity.TOP | Gravity.CENTER_HORIZONTAL;
        statusLp.topMargin = (int) (56 * density);
        refreshSteps();

        Button syncButton = new Button(this);
        syncButton.setText("Sync to Atlas");
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL;
        lp.bottomMargin = (int) (88 * density);
        syncButton.setOnClickListener(v -> {
            // Ask the logged-in portal page itself for the payloads first
            // (same-origin fetches using the page's own session), then import
            // whatever has been captured (page-observed or self-fetched).
            webView.evaluateJavascript(SELF_FETCH, null);
            webView.postDelayed(this::sendToAtlas, 1800);
        });
        ViewGroup parent = (ViewGroup) webView.getParent();
        if (parent != null) {
            parent.addView(statusView, statusLp);
            parent.addView(syncButton, lp);
        }

        webView.post(() -> webView.loadUrl(PORTAL_URL));
    }

    private boolean isPortalUrl(String url) {
        if (url == null) return false;
        String host = Uri.parse(url).getHost();
        return host != null && host.contains("upes.ac.in");
    }

    private boolean isLoginUrl(String url) {
        if (url == null) return true;
        String path = String.valueOf(Uri.parse(url).getPath()).toLowerCase();
        return path.contains("login") || path.contains("signin") || path.contains("sign-in") || path.contains("/sso");
    }

    private void refreshSteps() {
        if (statusView == null) return;
        boolean step1 = loggedInStep || dropdownJson != null || summaryJson != null || timetableJson != null;
        String text = "1. Log in " + (step1 ? "✓" : "○")
                + "  2. Open Attendance " + (summaryJson != null ? "✓" : "○")
                + "\n3. Open Timetable " + (timetableJson != null ? "✓" : "○")
                + "  4. Tap Sync " + (syncTapped ? "✓" : "○");
        statusView.setText(text);
    }

    private class PortalBridge {
        @JavascriptInterface
        public void post(String kind, String body) {
            if (body == null || body.isEmpty()) return;
            runOnUiThread(() -> classify(body));
        }
    }

    private void classify(String body) {
        try {
            String trimmed = body.trim();
            if (trimmed.startsWith("[")) {
                JSONArray arr = new JSONArray(trimmed);
                if (arr.length() > 0 && arr.get(0) instanceof JSONObject) {
                    timetableJson = body;
                }
            } else if (trimmed.startsWith("{")) {
                JSONObject obj = new JSONObject(trimmed);
                if (obj.has("TermDropdownDetailsList")) {
                    dropdownJson = body;
                } else if (obj.has("AttendanceInfo")) {
                    summaryJson = body;
                } else if (obj.has("AttendanceSummary") || obj.has("studentattendancesummary")) {
                    summaryJson = body;
                } else {
                    for (String key : new String[] {"timetable", "Timetable", "Schedule", "schedule", "entries"}) {
                        if (obj.has(key)) { timetableJson = body; break; }
                    }
                }
            }
        } catch (Exception ignored) {
            // Not one of the three shapes: drop it. Bodies are never logged.
        }
        if (dropdownJson != null && summaryJson != null && timetableJson != null) {
            sendToAtlas();
        }
        refreshSteps();
    }

    private void sendToAtlas() {
        if (dropdownJson == null && summaryJson == null && timetableJson == null) {
            Toast.makeText(this, "No portal JSON captured yet. Sign in, open the dashboard, then tap Sync to Atlas.", Toast.LENGTH_LONG).show();
            return;
        }
        syncTapped = true;
        refreshSteps();
        pendingImport = true;
        webView.loadUrl(LOCAL_PREFIX + "index.html");
    }

    private void doImport() {
        try {
            StringBuilder js = new StringBuilder("window.AtlasUpesSync && window.AtlasUpesSync.importPayloads({");
            boolean first = true;
            if (dropdownJson != null) { js.append("dropdown:JSON.parse(").append(JSONObject.quote(dropdownJson)).append(")"); first = false; }
            if (summaryJson != null) { if (!first) js.append(","); js.append("summary:JSON.parse(").append(JSONObject.quote(summaryJson)).append(")"); first = false; }
            if (timetableJson != null) { if (!first) js.append(","); js.append("timetable:JSON.parse(").append(JSONObject.quote(timetableJson)).append(")"); first = false; }
            js.append("});");
            webView.evaluateJavascript(js.toString(), null);
        } catch (Exception ignored) {
            // Import problems surface in the Atlas UI warnings; bodies are never logged.
        }
    }
}
