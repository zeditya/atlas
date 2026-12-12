package ac.atlas.student;

import android.graphics.Bitmap;
import android.os.Bundle;
import android.view.Gravity;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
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
    private String dropdownJson = null;
    private String summaryJson = null;
    private String timetableJson = null;
    private boolean pendingImport = false;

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
                view.evaluateJavascript(HOOK, null);
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                view.evaluateJavascript(HOOK, null);
                if (pendingImport && url != null && url.startsWith(LOCAL_PREFIX)) {
                    pendingImport = false;
                    doImport();
                }
            }
        });

        Button syncButton = new Button(this);
        syncButton.setText("Sync to Atlas");
        float density = getResources().getDisplayMetrics().density;
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT);
        lp.gravity = Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL;
        lp.bottomMargin = (int) (88 * density);
        syncButton.setOnClickListener(v -> sendToAtlas());
        ViewGroup parent = (ViewGroup) webView.getParent();
        if (parent != null) {
            parent.addView(syncButton, lp);
        }

        webView.post(() -> webView.loadUrl(PORTAL_URL));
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
    }

    private void sendToAtlas() {
        if (dropdownJson == null && summaryJson == null && timetableJson == null) {
            Toast.makeText(this, "No portal JSON captured yet. Sign in, open the dashboard, then tap Sync to Atlas.", Toast.LENGTH_LONG).show();
            return;
        }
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
