package ac.atlas.student;

import android.graphics.Bitmap;
import android.graphics.Color;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.webkit.CookieManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.widget.Button;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.TextView;
import android.widget.Toast;

import androidx.activity.EdgeToEdge;

import com.getcapacitor.BridgeActivity;
import com.getcapacitor.BridgeWebViewClient;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Phase 3A product flow:
 *  - Boot always lands on local Atlas. The portal WebView opens only from the
 *    in-app "Sign in with MyUPES" action (AndroidAtlasPortal.openLogin) or a
 *    manual pull-to-refresh. No persisted "in portal" state.
 *  - A visible "Back to Atlas" bar (and the Android back button) leaves the
 *    portal at any time, discarding an in-progress sync.
 *  - After login is detected (any non-login portal page), sync starts
 *    automatically behind a native "Syncing your semester..." overlay while
 *    the portal page stays loaded underneath: attendancedropdown (POST,
 *    body exactly {StudentUniqueID} from studentloginbasicinfo), then
 *    studentattendancesummary for the full term (one all-courses request,
 *    falling back to sequential per-course requests), then timetable
 *    (term start .. today+14d). The page's own Authorization value is kept
 *    in a page-local closure only (Approach A) — never posted to native,
 *    logged, stored, or put in a URL. Request shapes (method, path, header
 *    names, body field names/types, status) are captured for the dev
 *    sync-details display; values are never captured.
 *  - A sync counts as complete only when dropdown + summary for ALL courses
 *    + timetable are captured, signalled by the page ('synccomplete'). A
 *    45-second watchdog returns to Atlas with an incomplete error instead;
 *    partial data is never imported (earlier good data is kept).
 */
public class MainActivity extends BridgeActivity {

    private static final String PORTAL_URL = "https://myupes-beta.upes.ac.in/";
    private static final String LOCAL_PREFIX = "https://localhost/";
    private static final String PREFS = "atlas_native";
    private static final long SYNC_THROTTLE_MS = 15 * 60 * 1000L;

    private WebView webView;
    private LinearLayout backBar;
    private LinearLayout syncOverlay;
    private TextView syncDetailView;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private String dropdownJson = null;
    private String summaryJson = null;
    private String timetableJson = null;
    private boolean pendingImport = false;
    private String pendingError = null;
    private boolean autoSyncActive = false;
    private boolean finishedSync = false;
    private boolean syncCompleteReceived = false;
    private boolean selfFetchAttempted = false;
    private boolean driveFormAttempted = false;
    private boolean watchdogScheduled = false;
    private boolean syncAttemptedThisOpen = false;
    private String currentUrl = null;
    private final Map<String, String> shapes = new LinkedHashMap<>();
    private final Runnable watchdog1 = () -> {
        if (!autoSyncActive || finishedSync) return;
        if (summaryJson == null && !driveFormAttempted) {
            driveFormAttempted = true;
            webView.evaluateJavascript("window.__atlasDriveForm && window.__atlasDriveForm()", null);
            handler.postDelayed(() -> {
                if (autoSyncActive && !finishedSync) finishSync();
            }, 15000);
        } else {
            finishSync();
        }
    };

    private static final String HOOK = """
            (function () {
              if (window.__atlasHooked) return;
              window.__atlasHooked = true;
              var tok = null, authScheme = 'Bearer ';
              var studentUniqueId = null;
              var templates = {};
              var lastBody = {};
              var summaryParts = [];
              var expectedCourses = 0;
              var syncRunning = false;
              var authFailedPosted = false;
              var completePosted = false;
              function kindOfUrl(u) {
                u = String(u || '').toLowerCase();
                if (u.indexOf('attendancedropdown') >= 0) return 'dropdown';
                if (u.indexOf('studentattendancesummary') >= 0) return 'summary';
                if (u.indexOf('studentloginbasicinfo') >= 0 || u.indexOf('loginbasicinfo') >= 0) return 'basicinfo';
                if (u.indexOf('timetable') >= 0) return 'timetable';
                if (u.indexOf('/token') >= 0 || u.endsWith('token')) return 'token';
                return null;
              }
              function urlOf(a) { try { return (a && a.url) || a || ''; } catch (e) { return ''; } }
              function pathOf(u) { try { return new URL(String(u), location.href).pathname; } catch (e) { return String(u || '').split('?')[0]; } }
              function captureAuthFromValue(v) {
                if (!v) return;
                var m = String(v).match(/^([A-Za-z]+) +(.+)$/);
                if (m) { authScheme = m[1] + ' '; tok = m[2]; } else { authScheme = ''; tok = String(v); }
              }
              function authFromInit(init) {
                try {
                  var h = init && init.headers;
                  if (!h) return;
                  if (typeof h.get === 'function') { var v = h.get('authorization'); if (v) captureAuthFromValue(v); return; }
                  if (Array.isArray(h)) { for (var i = 0; i < h.length; i++) if (String(h[i][0]).toLowerCase() === 'authorization') captureAuthFromValue(h[i][1]); return; }
                  for (var k in h) if (k.toLowerCase() === 'authorization') captureAuthFromValue(h[k]);
                } catch (e) {}
              }
              function headerNames(init, extra) {
                var names = [];
                try {
                  var h = init && init.headers;
                  if (h && typeof h.forEach === 'function') h.forEach(function (v, k) { names.push(k); });
                  else if (Array.isArray(h)) h.forEach(function (p) { names.push(String(p[0])); });
                  else if (h) for (var k in h) names.push(k);
                } catch (e) {}
                (extra || []).forEach(function (n) { if (names.indexOf(n) < 0) names.push(n); });
                return names;
              }
              function bodyFields(body) {
                var out = {};
                if (body === null || body === undefined || body === '') return out;
                if (typeof body === 'string') {
                  try {
                    var j = JSON.parse(body);
                    if (j && typeof j === 'object' && !Array.isArray(j)) {
                      Object.keys(j).forEach(function (k) { out[k] = j[k] === null ? 'null' : Array.isArray(j[k]) ? 'array' : typeof j[k]; });
                      return out;
                    }
                  } catch (e) {}
                  body.split('&').forEach(function (pair) { var k = pair.split('=')[0]; if (k) { try { out[decodeURIComponent(k)] = 'string'; } catch (e) {} } });
                  return out;
                }
                try { Object.keys(body).forEach(function (k) { out[k] = typeof body[k]; }); } catch (e) {}
                return out;
              }
              function recordShape(kind, method, url, body, headers, status) {
                try {
                  var rec = {
                    kind: kind, method: String(method || 'GET').toUpperCase(),
                    path: pathOf(url), bodyFields: bodyFields(body), headers: headers || []
                  };
                  if (status !== null && status !== undefined) rec.status = status;
                  window.AndroidAtlasBridge.post('shape', JSON.stringify(rec));
                } catch (e) {}
              }
              function findToken(obj, depth) {
                if (!obj || typeof obj !== 'object' || depth > 3) return null;
                var keys = ['access_token', 'accessToken', 'token', 'Token'];
                for (var i = 0; i < keys.length; i++) {
                  if (typeof obj[keys[i]] === 'string' && obj[keys[i]].length > 8) return obj[keys[i]];
                }
                for (var k in obj) { var v = findToken(obj[k], depth + 1); if (v) return v; }
                return null;
              }
              function findStudentId(obj, depth) {
                if (!obj || typeof obj !== 'object' || depth > 4) return null;
                for (var k in obj) {
                  if (/studentuniqueid|studentid|uniqueid/i.test(k)) {
                    var v = obj[k];
                    if (typeof v === 'string' && v) return v;
                    if (typeof v === 'number') return String(v);
                  }
                }
                for (var k2 in obj) { var r = findStudentId(obj[k2], depth + 1); if (r) return r; }
                return null;
              }
              function classifyText(t) {
                try {
                  var j = JSON.parse(t);
                  if (j && j.TermDropdownDetailsList) return 'dropdown';
                  if (j && j.AttendanceInfo) return 'summary';
                  if (Array.isArray(j) || (j && (j.timetable || j.Timetable || j.Schedule || j.schedule || j.entries))) return 'timetable';
                } catch (e) {}
                return null;
              }
              function coveredCourseCount() {
                var seen = {};
                var text = syncRunning ? combinedSummaryText() : lastBody.summary;
                if (!text) return 0;
                try {
                  var j = JSON.parse(text);
                  (j.AttendanceInfo || []).forEach(function (c) { seen[String(c.CourseId || '') + '|' + String(c.CourseName || '')] = true; });
                  return Object.keys(seen).length;
                } catch (e) { return 0; }
              }
              function postCompleteIfReady() {
                if (completePosted) return;
                if (!lastBody.dropdown || !lastBody.timetable) return;
                if (expectedCourses > 0 && coveredCourseCount() < expectedCourses) return;
                if (coveredCourseCount() === 0) return;
                completePosted = true;
                window.AndroidAtlasBridge.post('synccomplete', '');
              }
              function handleBody(kind, t, status) {
                if (kind === 'token') {
                  try { var found = findToken(JSON.parse(t), 0); if (found && !tok) tok = found; } catch (e) {}
                  return;
                }
                if (kind === 'basicinfo') {
                  recordShape('basicinfo', 'GET', '/apigateway/connect-portal/api/studentloginbasicinfo', t, [], status);
                  try {
                    var sid = findStudentId(JSON.parse(t), 0);
                    if (sid && !studentUniqueId) studentUniqueId = sid;
                  } catch (e) {}
                  return; // never posted to native: it carries the student id
                }
                var k = classifyText(t);
                if (!k) return;
                lastBody[k] = t;
                if (k === 'summary' && syncRunning) { summaryParts.push(t); return; }
                window.AndroidAtlasBridge.post('data', t);
                postCompleteIfReady();
              }
              function tee(kind, promise) {
                try {
                  promise.then(function (r) {
                    try {
                      if (r.status === 401 || r.status === 403) {
                        if (!authFailedPosted) { authFailedPosted = true; window.AndroidAtlasBridge.post('authfailed', ''); }
                      }
                      r.clone().text().then(function (t) { handleBody(kind, t, r.status); }).catch(function () {});
                    } catch (e) {}
                  }).catch(function () {});
                } catch (e) {}
              }
              var of = window.fetch;
              if (of) {
                window.fetch = function () {
                  var args = arguments;
                  var init = args[1] || {};
                  var url = urlOf(args[0]);
                  var kind = kindOfUrl(url);
                  var method = (init && init.method) || (args[0] && args[0].method) || 'GET';
                  authFromInit(init);
                  try { if (args[0] && args[0].headers) authFromInit({ headers: args[0].headers }); } catch (e) {}
                  if (kind) {
                    templates[kind] = { method: String(method).toUpperCase(), url: String(url), body: (init && typeof init.body === 'string') ? init.body : null };
                    recordShape(kind, method, url, templates[kind].body, headerNames(init), null);
                  }
                  var p = of.apply(this, args);
                  if (kind) tee(kind, p);
                  return p;
                };
              }
              var oo = XMLHttpRequest.prototype.open;
              var os = XMLHttpRequest.prototype.send;
              var osh = XMLHttpRequest.prototype.setRequestHeader;
              XMLHttpRequest.prototype.open = function (m, u) { this.__atlasMethod = m; this.__atlasUrl = u; this.__atlasHeaders = []; return oo.apply(this, arguments); };
              XMLHttpRequest.prototype.setRequestHeader = function (k, v) {
                try {
                  (this.__atlasHeaders = this.__atlasHeaders || []).push(String(k));
                  if (String(k).toLowerCase() === 'authorization') captureAuthFromValue(v);
                } catch (e) {}
                return osh.apply(this, arguments);
              };
              XMLHttpRequest.prototype.send = function (body) {
                var xhr = this;
                var kind = kindOfUrl(xhr.__atlasUrl);
                if (kind) {
                  templates[kind] = { method: String(xhr.__atlasMethod || 'GET').toUpperCase(), url: String(xhr.__atlasUrl), body: (typeof body === 'string') ? body : null };
                  recordShape(kind, xhr.__atlasMethod, xhr.__atlasUrl, templates[kind].body, xhr.__atlasHeaders || [], null);
                  xhr.addEventListener('load', function () {
                    try {
                      if (xhr.status === 401 || xhr.status === 403) {
                        if (!authFailedPosted) { authFailedPosted = true; window.AndroidAtlasBridge.post('authfailed', ''); }
                      }
                      var t = (!xhr.responseType || xhr.responseType === 'text') ? xhr.responseText : '';
                      if (t) handleBody(kind, String(t), xhr.status);
                    } catch (e) {}
                  });
                }
                return os.apply(this, arguments);
              };
              function sleep(ms) { return new Promise(function (res) { setTimeout(res, ms); }); }
              function authHeaders(extra) {
                var h = {};
                if (extra) for (var k in extra) h[k] = extra[k];
                if (tok) {
                  var has = false;
                  for (var k2 in h) if (k2.toLowerCase() === 'authorization') has = true;
                  if (!has) h['Authorization'] = authScheme + tok;
                }
                return h;
              }
              async function fetchTimed(url, opts, timeoutMs) {
                var ctrl = ('AbortController' in window) ? new AbortController() : null;
                var to = ctrl ? setTimeout(function () { try { ctrl.abort(); } catch (e) {} }, timeoutMs || 15000) : null;
                try {
                  if (ctrl) opts.signal = ctrl.signal;
                  return await window.fetch(url, opts);
                } finally { if (to) clearTimeout(to); }
              }
              async function fetchText(url, opts) {
                opts = opts || {};
                opts.credentials = 'include';
                opts.headers = authHeaders(opts.headers);
                var r = await fetchTimed(url, opts, 15000);
                if (r.status === 401 || r.status === 403) {
                  if (!authFailedPosted) { authFailedPosted = true; window.AndroidAtlasBridge.post('authfailed', ''); }
                  throw new Error('auth ' + r.status);
                }
                if (!r.ok) throw new Error('http ' + r.status);
                return await r.text();
              }
              function pad2(n) { return String(n).padStart(2, '0'); }
              function todayIso() {
                var d = new Date();
                return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
              }
              function addDaysIso(iso, n) {
                var d = new Date(iso + 'T12:00:00');
                d.setDate(d.getDate() + n);
                return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
              }
              function fmtLikeDate(sample, isoDate) {
                var p = isoDate.split('-');
                if (/^[0-9]{2}-[0-9]{2}-[0-9]{4}$/.test(sample)) return p[2] + '-' + p[1] + '-' + p[0];
                if (/^[0-9]{2}[/][0-9]{2}[/][0-9]{4}$/.test(sample)) return p[2] + '/' + p[1] + '/' + p[0];
                return isoDate;
              }
              function toIso(v) {
                var s = String(v || '').slice(0, 10);
                if (/^[0-9]{4}-[0-9]{2}-[0-9]{2}$/.test(s)) return s;
                var m = s.match(/^([0-9]{1,2})[-/]([0-9]{1,2})[-/]([0-9]{4})$/);
                if (m) return m[3] + '-' + pad2(m[2]) + '-' + pad2(m[1]);
                var d = new Date(s + 'T12:00:00');
                if (!isNaN(d.getTime())) return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
                return null;
              }
              function findKeyRecursive(obj, re, depth) {
                if (!obj || typeof obj !== 'object' || depth > 3) return null;
                for (var k in obj) { if (re.test(k)) return obj[k]; }
                for (var k2 in obj) { var r = findKeyRecursive(obj[k2], re, depth + 1); if (r !== null && r !== undefined) return r; }
                return null;
              }
              function combinedSummaryText() {
                var infos = [];
                var seen = {};
                var summaryObj = null;
                for (var i = 0; i < summaryParts.length; i++) {
                  try {
                    var j = JSON.parse(summaryParts[i]);
                    if (!summaryObj && j.AttendanceSummary) summaryObj = j.AttendanceSummary;
                    var list = j.AttendanceInfo || [];
                    for (var c = 0; c < list.length; c++) {
                      var key = String(list[c].CourseId || '') + '|' + String(list[c].CourseName || '');
                      if (!seen[key]) { seen[key] = true; infos.push(list[c]); }
                    }
                  } catch (e) {}
                }
                if (!infos.length) return null;
                return JSON.stringify({ AttendanceSummary: summaryObj || {}, AttendanceInfo: infos });
              }
              function isLoginPath() {
                var p = String(location.pathname || '').toLowerCase();
                return p.indexOf('login') >= 0 || p.indexOf('signin') >= 0 || p.indexOf('sign-in') >= 0 || p.indexOf('/sso') >= 0;
              }
              setInterval(function () {
                try {
                  if (window.__atlasLoginNotified) return;
                  if (isLoginPath()) return;
                  if (studentUniqueId || lastBody.dropdown || lastBody.summary) {
                    window.__atlasLoginNotified = true;
                    window.AndroidAtlasBridge.post('logindetected', '');
                  }
                } catch (e) {}
              }, 800);
              window.__atlasRunSync = async function () {
                if (syncRunning) return true;
                syncRunning = true;
                summaryParts = [];
                completePosted = false;
                try {
                  if (!studentUniqueId) {
                    try { await fetchText('/apigateway/connect-portal/api/studentloginbasicinfo', { method: 'GET' }); } catch (e) {}
                  }
                  if (!studentUniqueId) {
                    for (var w = 0; w < 16 && !studentUniqueId; w++) await sleep(500);
                  }
                  if (!lastBody.dropdown && studentUniqueId) {
                    try {
                      await fetchText('/apigateway/student-attendance/attendancedropdown', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ StudentUniqueID: studentUniqueId })
                      });
                    } catch (e) {}
                  }
                  if (!lastBody.dropdown && templates.dropdown) {
                    try {
                      var tpl0 = templates.dropdown;
                      var o0 = { method: tpl0.method || 'GET', headers: {} };
                      if (tpl0.body && String(tpl0.method).toUpperCase() !== 'GET') { o0.body = tpl0.body; o0.headers['Content-Type'] = 'application/json'; }
                      await fetchText(tpl0.url, o0);
                    } catch (e) {}
                  }
                  if (!lastBody.dropdown) {
                    var cand = ['/attendancedropdown', '/connectportal/attendancedropdown', '/api/attendancedropdown'];
                    for (var i0 = 0; i0 < cand.length && !lastBody.dropdown; i0++) {
                      try { await fetchText(cand[i0], { method: 'GET' }); } catch (e) {}
                    }
                  }
                  var termStart = null, termCodeId = null, courseFamilyId = null, courses = [];
                  try {
                    var dd = JSON.parse(lastBody.dropdown || '{}');
                    courseFamilyId = findKeyRecursive(dd, /coursefamilyid/i, 0);
                    var terms = dd.TermDropdownDetailsList || [];
                    var term = null;
                    for (var ti = 0; ti < terms.length; ti++) {
                      if (terms[ti].IsCurrentTerm === true || String(terms[ti].IsCurrentTerm).toLowerCase() === 'true') { term = terms[ti]; break; }
                    }
                    if (!term && terms.length) term = terms[0];
                    if (term) {
                      termCodeId = term.TermCodeId;
                      termStart = toIso(term.TermStartDate);
                      courses = (term.ModuleDropdownDetailsList || []).map(function (m) {
                        var idNum = Number(m.ModuleId);
                        return { ID: isFinite(idNum) && String(m.ModuleId).trim() !== '' ? idNum : m.ModuleId, Name: m.ModuleName };
                      }).filter(function (c) { return c.Name; });
                    }
                  } catch (e) {}
                  expectedCourses = courses.length;
                  function summaryBody(courseList) {
                    return {
                      StudentUniqueID: studentUniqueId,
                      CourseFamilyId: courseFamilyId,
                      TermCodeId: termCodeId,
                      TermStartDate: termStart,
                      TermEndDate: termStart ? toIso((JSON.parse(lastBody.dropdown || '{}').TermDropdownDetailsList || []).filter(function (t) { return String(t.TermCodeId) === String(termCodeId); })[0]?.TermEndDate) : null,
                      StartDate: termStart,
                      EndDate: todayIso(),
                      CourseList: courseList
                    };
                  }
                  async function callHardcoded(courseList) {
                    return await fetchText('/apigateway/student-attendance/studentattendancesummary', {
                      method: 'POST',
                      headers: { 'Content-Type': 'application/json' },
                      body: JSON.stringify(summaryBody(courseList))
                    });
                  }
                  if (courses.length && studentUniqueId) {
                    var okAll = false;
                    try {
                      var allText = await callHardcoded(courses);
                      var allJson = JSON.parse(allText);
                      okAll = ((allJson.AttendanceInfo || []).length >= courses.length);
                      if (!okAll) summaryParts = [];
                    } catch (e) { okAll = false; if (String(e.message || '').indexOf('auth') === 0) throw e; }
                    if (!okAll) {
                      for (var ci = 0; ci < courses.length; ci++) {
                        try { await callHardcoded([courses[ci]]); } catch (e) { if (String(e.message || '').indexOf('auth') === 0) break; }
                        await sleep(400);
                      }
                    }
                    if (coveredCourseCount() < courses.length && templates.summary) {
                      var tpl = templates.summary;
                      var tplBody = null;
                      try { tplBody = JSON.parse(tpl.body || 'null'); } catch (e) {}
                      if (tplBody && typeof tplBody === 'object' && !Array.isArray(tplBody)) {
                        var courseKey = null, startKey = null, endKey = null;
                        Object.keys(tplBody).forEach(function (k) {
                          if (/course/i.test(k) && courseKey === null) courseKey = k;
                          if (/start/i.test(k) && startKey === null) startKey = k;
                          if (/end|to$/i.test(k) && endKey === null) endKey = k;
                        });
                        if (courseKey) {
                          for (var cj = 0; cj < courses.length; cj++) {
                            var body = JSON.parse(JSON.stringify(tplBody));
                            body[courseKey] = courses[cj].ID;
                            if (startKey && termStart) body[startKey] = fmtLikeDate(String(tplBody[startKey]), termStart);
                            if (endKey) body[endKey] = fmtLikeDate(String(tplBody[endKey]), todayIso());
                            try {
                              var ro = { method: tpl.method || 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) };
                              if (String(tpl.method).toUpperCase() === 'GET') ro.method = 'POST';
                              await fetchText(tpl.url, ro);
                            } catch (e) {}
                            await sleep(400);
                          }
                        }
                      }
                    }
                  }
                  if (!lastBody.timetable) {
                    var ttpl = templates.timetable;
                    if (ttpl) {
                      try {
                        var tbody = null;
                        try { tbody = JSON.parse(ttpl.body || 'null'); } catch (e) {}
                        var topts = { method: ttpl.method || 'GET', headers: {} };
                        if (tbody && typeof tbody === 'object' && !Array.isArray(tbody)) {
                          Object.keys(tbody).forEach(function (k) {
                            if (/start/i.test(k) && termStart) tbody[k] = fmtLikeDate(String(tbody[k]), termStart);
                            if (/end|to$/i.test(k)) tbody[k] = fmtLikeDate(String(tbody[k]), addDaysIso(todayIso(), 14));
                          });
                          topts.body = JSON.stringify(tbody);
                          topts.headers['Content-Type'] = 'application/json';
                          if (String(ttpl.method).toUpperCase() === 'GET') topts.method = 'POST';
                        } else if (ttpl.body) {
                          topts.body = ttpl.body;
                        }
                        await fetchText(ttpl.url, topts);
                      } catch (e) {}
                    }
                    if (!lastBody.timetable) {
                      try {
                        await fetchText('/apigateway/api/timetable', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
                      } catch (e) {}
                    }
                  }
                } finally {
                  syncRunning = false;
                  var combined = combinedSummaryText();
                  if (combined) {
                    lastBody.summary = combined;
                    window.AndroidAtlasBridge.post('data', combined);
                  }
                  postCompleteIfReady();
                }
                return true;
              };
              window.__atlasDriveForm = async function () {
                function findField(re) {
                  var els = Array.prototype.slice.call(document.querySelectorAll('select,input'));
                  for (var i = 0; i < els.length; i++) {
                    var e = els[i];
                    var label = '';
                    try {
                      label = (e.getAttribute('aria-label') || '') + ' ' + (e.id || '') + ' ' + (e.name || '');
                      var lab = e.closest('label');
                      if (lab) label += ' ' + (lab.innerText || '');
                    } catch (err) {}
                    if (re.test(label)) return e;
                  }
                  return null;
                }
                function setVal(el, v) {
                  if (!el) return;
                  try {
                    var proto = el.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
                    var setter = Object.getOwnPropertyDescriptor(proto, 'value');
                    if (setter && setter.set) setter.set.call(el, v); else el.value = v;
                    el.dispatchEvent(new Event('input', { bubbles: true }));
                    el.dispatchEvent(new Event('change', { bubbles: true }));
                  } catch (e) {}
                }
                var courseSel = findField(/course/i);
                var startIn = findField(/start/i);
                var endIn = findField(/end/i);
                var btn = null;
                var btns = Array.prototype.slice.call(document.querySelectorAll('button,input[type="submit"]'));
                for (var i = 0; i < btns.length; i++) {
                  if (/search|submit|show|get|view/i.test(btns[i].innerText || btns[i].value || '')) { btn = btns[i]; break; }
                }
                if (!courseSel || !btn) return false;
                var startVal = todayIso();
                try {
                  var dd = JSON.parse(lastBody.dropdown || '{}');
                  var terms = dd.TermDropdownDetailsList || [];
                  for (var t = 0; t < terms.length; t++) {
                    if (terms[t].IsCurrentTerm === true || String(terms[t].IsCurrentTerm).toLowerCase() === 'true') {
                      var s0 = toIso(terms[t].TermStartDate);
                      if (s0) startVal = s0;
                      break;
                    }
                  }
                } catch (e) {}
                var values = [];
                if (courseSel.tagName === 'SELECT') {
                  for (var o = 0; o < courseSel.options.length; o++) values.push(courseSel.options[o].value);
                } else { values = ['']; }
                for (var v = 0; v < values.length; v++) {
                  setVal(courseSel, values[v]);
                  if (startIn) setVal(startIn, startIn.type === 'date' ? startVal : fmtLikeDate(startIn.value || '04-08-2026', startVal));
                  if (endIn) setVal(endIn, endIn.type === 'date' ? todayIso() : fmtLikeDate(endIn.value || '03-12-2026', todayIso()));
                  try { btn.click(); } catch (e) {}
                  await sleep(1500);
                  if (lastBody.summary && values.length === 1) break;
                }
                return true;
              };
            })();
            """;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);

        webView = getBridge().getWebView();
        webView.addJavascriptInterface(new PortalBridge(), "AndroidAtlasBridge");
        webView.addJavascriptInterface(new PortalLauncher(), "AndroidAtlasPortal");

        WebSettings settings = webView.getSettings();
        settings.setJavaScriptEnabled(true);
        settings.setDomStorageEnabled(true);
        settings.setMixedContentMode(WebSettings.MIXED_CONTENT_COMPATIBILITY_MODE);
        // The portal's own session cookies inside its WebView only.
        // This app never reads CookieManager.
        CookieManager.getInstance().setAcceptThirdPartyCookies(webView, true);

        float density = getResources().getDisplayMetrics().density;

        backBar = new LinearLayout(this);
        backBar.setOrientation(LinearLayout.HORIZONTAL);
        backBar.setBackgroundColor(Color.parseColor("#11131A"));
        backBar.setPadding((int) (8 * density), (int) (4 * density), (int) (8 * density), (int) (4 * density));
        Button backBtn = new Button(this);
        backBtn.setText("‹ Back to Atlas");
        backBtn.setTextColor(Color.WHITE);
        backBtn.setBackgroundColor(Color.TRANSPARENT);
        backBtn.setOnClickListener(v -> exitPortalToAtlas());
        backBar.addView(backBtn, new LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.WRAP_CONTENT, ViewGroup.LayoutParams.WRAP_CONTENT));
        backBar.setVisibility(View.GONE);

        syncOverlay = new LinearLayout(this);
        syncOverlay.setOrientation(LinearLayout.VERTICAL);
        syncOverlay.setGravity(Gravity.CENTER);
        syncOverlay.setBackgroundColor(Color.parseColor("#08090D"));
        syncOverlay.setPadding((int) (24 * density), (int) (24 * density), (int) (24 * density), (int) (24 * density));
        TextView syncTitle = new TextView(this);
        syncTitle.setText("Syncing your semester…");
        syncTitle.setTextColor(Color.WHITE);
        syncTitle.setTextSize(20);
        syncTitle.setGravity(Gravity.CENTER);
        syncDetailView = new TextView(this);
        syncDetailView.setTextColor(Color.parseColor("#A5A198"));
        syncDetailView.setTextSize(13);
        syncDetailView.setGravity(Gravity.CENTER);
        syncOverlay.addView(syncTitle);
        syncOverlay.addView(syncDetailView);
        syncOverlay.setVisibility(View.GONE);

        ViewGroup parent = (ViewGroup) webView.getParent();
        if (parent != null) {
            FrameLayout.LayoutParams barLp = new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT);
            barLp.gravity = Gravity.TOP;
            parent.addView(backBar, barLp);
            FrameLayout.LayoutParams overlayLp = new FrameLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT);
            parent.addView(syncOverlay, overlayLp);
        }

        getBridge().setWebViewClient(new BridgeWebViewClient(getBridge()) {
            @Override
            public void onPageStarted(WebView view, String url, Bitmap favicon) {
                super.onPageStarted(view, url, favicon);
                currentUrl = url;
                selfFetchAttempted = false;
                view.evaluateJavascript(HOOK, null);
                updateChrome();
            }

            @Override
            public void onPageFinished(WebView view, String url) {
                super.onPageFinished(view, url);
                currentUrl = url;
                view.evaluateJavascript(HOOK, null);
                if (url != null && url.startsWith(LOCAL_PREFIX)) {
                    forwardNativeState();
                    if (pendingError != null) {
                        String err = pendingError;
                        pendingError = null;
                        try {
                            view.evaluateJavascript("window.__atlasSyncProgress && window.__atlasSyncProgress({stage:'error', error:" + JSONObject.quote(err) + ", shape:" + JSONObject.quote(shapeText()) + "})", null);
                        } catch (Exception ignored) {}
                    }
                    if (pendingImport) {
                        pendingImport = false;
                        showSyncProgressOnAtlas();
                        doImport();
                    }
                    updateChrome();
                    return;
                }
                updateChrome();
                if (isPortalUrl(url) && !isLoginUrl(url) && autoSyncActive && !finishedSync && !selfFetchAttempted) {
                    beginSyncFromLogin();
                }
            }
        });

        // Boot lands on local Atlas (Capacitor start URL). The portal opens
        // only from the in-app Sign in action or pull-to-refresh.
    }

    @Override
    public void onBackPressed() {
        if (webView != null && isPortalUrl(webView.getUrl())) {
            exitPortalToAtlas();
            return;
        }
        super.onBackPressed();
    }

    private void beginSyncFromLogin() {
        selfFetchAttempted = true;
        showSyncOverlay();
        webView.evaluateJavascript("window.__atlasRunSync && window.__atlasRunSync()", null);
        handler.removeCallbacks(watchdog1);
        handler.postDelayed(watchdog1, 45000);
    }

    private void showSyncOverlay() {
        if (syncOverlay != null) syncOverlay.setVisibility(View.VISIBLE);
        if (backBar != null) backBar.setVisibility(View.GONE);
        if (syncDetailView != null) {
            String shapesNow = shapeText();
            syncDetailView.setText(shapesNow.isEmpty() ? "Fetching your courses, attendance and timetable…" : shapesNow);
        }
        applyWebViewTopMargin(false);
    }

    private void hideSyncOverlay() {
        if (syncOverlay != null) syncOverlay.setVisibility(View.GONE);
        updateChrome();
    }

    private void updateChrome() {
        boolean portal = isPortalUrl(currentUrl);
        boolean syncing = syncOverlay != null && syncOverlay.getVisibility() == View.VISIBLE;
        if (backBar != null) {
            backBar.setVisibility(portal && !syncing ? View.VISIBLE : View.GONE);
        }
        applyWebViewTopMargin(portal && !syncing);
    }

    private void applyWebViewTopMargin(boolean withBar) {
        if (webView == null) return;
        ViewGroup.LayoutParams lp = webView.getLayoutParams();
        if (lp instanceof FrameLayout.LayoutParams) {
            int margin = withBar ? (int) (48 * getResources().getDisplayMetrics().density) : 0;
            FrameLayout.LayoutParams flp = (FrameLayout.LayoutParams) lp;
            if (flp.topMargin != margin) {
                flp.topMargin = margin;
                webView.setLayoutParams(flp);
            }
        }
    }

    private void exitPortalToAtlas() {
        handler.removeCallbacks(watchdog1);
        autoSyncActive = false;
        finishedSync = true;
        syncCompleteReceived = false;
        dropdownJson = null;
        summaryJson = null;
        timetableJson = null;
        pendingImport = false;
        pendingError = null;
        hideSyncOverlay();
        webView.loadUrl(LOCAL_PREFIX + "index.html");
    }

    private class PortalLauncher {
        @JavascriptInterface
        public void openLogin() {
            runOnUiThread(() -> startPortalSync(true));
        }

        @JavascriptInterface
        public void refresh() {
            runOnUiThread(() -> startPortalSync(true));
        }
    }

    private void startPortalSync(boolean manual) {
        long last = getSharedPreferences(PREFS, MODE_PRIVATE).getLong("lastSyncAt", 0L);
        if (!manual && syncAttemptedThisOpen) return;
        if (!manual && last > 0 && System.currentTimeMillis() - last < SYNC_THROTTLE_MS) return;
        syncAttemptedThisOpen = true;
        autoSyncActive = true;
        finishedSync = false;
        syncCompleteReceived = false;
        selfFetchAttempted = false;
        driveFormAttempted = false;
        pendingError = null;
        dropdownJson = null;
        summaryJson = null;
        timetableJson = null;
        webView.loadUrl(PORTAL_URL);
    }

    private void finishSync() {
        if (finishedSync) return;
        finishedSync = true;
        autoSyncActive = false;
        handler.removeCallbacks(watchdog1);
        hideSyncOverlay();
        boolean complete = syncCompleteReceived && dropdownJson != null && summaryJson != null && timetableJson != null;
        if (complete) {
            pendingImport = true;
            pendingError = null;
        } else {
            pendingImport = false;
            String missing = missingList();
            pendingError = sessionExpiredFlag()
                    ? "Sync incomplete — your portal session has expired. Sign in again and retry. Your earlier data is unchanged."
                    : "Sync incomplete" + (missing.isEmpty() ? "" : " — missing " + missing) + ". Your earlier data is unchanged. Tap Retry to try again.";
        }
        webView.loadUrl(LOCAL_PREFIX + "index.html");
    }

    private String missingList() {
        StringBuilder sb = new StringBuilder();
        if (dropdownJson == null) sb.append("courses");
        if (summaryJson == null) { if (sb.length() > 0) sb.append(", "); sb.append("attendance for all courses"); }
        else if (!syncCompleteReceived) { if (sb.length() > 0) sb.append(", "); sb.append("complete attendance"); }
        if (timetableJson == null) { if (sb.length() > 0) sb.append(", "); sb.append("timetable"); }
        return sb.toString();
    }

    private boolean sessionExpiredFlag() {
        return getSharedPreferences(PREFS, MODE_PRIVATE).getBoolean("sessionExpired", false);
    }

    private class PortalBridge {
        @JavascriptInterface
        public void post(String kind, String body) {
            if (body == null) return;
            runOnUiThread(() -> {
                if ("shape".equals(kind)) {
                    handleShape(body);
                } else if ("authfailed".equals(kind)) {
                    getSharedPreferences(PREFS, MODE_PRIVATE).edit().putBoolean("sessionExpired", true).apply();
                    if (autoSyncActive) finishSync();
                } else if ("synccomplete".equals(kind)) {
                    syncCompleteReceived = true;
                    if (autoSyncActive) finishSync();
                } else if ("logindetected".equals(kind)) {
                    if (autoSyncActive && !finishedSync && !selfFetchAttempted) {
                        beginSyncFromLogin();
                    }
                } else {
                    classify(body);
                }
            });
        }
    }

    private void handleShape(String body) {
        try {
            JSONObject obj = new JSONObject(body);
            String kind = obj.optString("kind", "");
            String method = obj.optString("method", "");
            String path = obj.optString("path", "");
            int status = obj.optInt("status", -1);
            JSONArray headers = obj.optJSONArray("headers");
            JSONObject fields = obj.optJSONObject("bodyFields");
            StringBuilder sb = new StringBuilder();
            sb.append(method).append(' ').append(path);
            if (status >= 0) sb.append(" → ").append(status);
            if (headers != null && headers.length() > 0) {
                sb.append(" headers=[");
                for (int i = 0; i < headers.length(); i++) {
                    if (i > 0) sb.append(", ");
                    sb.append(headers.optString(i));
                }
                sb.append(']');
            }
            if (fields != null && fields.length() > 0) {
                sb.append(" body={");
                boolean first = true;
                java.util.Iterator<String> keyIt = fields.keys();
                while (keyIt.hasNext()) {
                    String name = keyIt.next();
                    if (!first) sb.append(", ");
                    first = false;
                    sb.append(name).append(':').append(fields.optString(name));
                }
                sb.append('}');
            }
            if (!kind.isEmpty()) shapes.put(kind, sb.toString());
        } catch (Exception ignored) {
            // Shape strings are names/types only by construction; ignore parse failures.
        }
        forwardShapeToAtlas();
        if (syncOverlay != null && syncOverlay.getVisibility() == View.VISIBLE && syncDetailView != null) {
            syncDetailView.setText(shapeText());
        }
    }

    private String shapeText() {
        StringBuilder sb = new StringBuilder();
        for (Map.Entry<String, String> e : shapes.entrySet()) {
            if (sb.length() > 0) sb.append('\n');
            sb.append(e.getKey()).append(": ").append(e.getValue());
        }
        return sb.toString();
    }

    private void forwardShapeToAtlas() {
        String text = shapeText();
        if (text.isEmpty()) return;
        try {
            webView.evaluateJavascript("window.__atlasSyncProgress && window.__atlasSyncProgress({stage:'syncing', shape:" + JSONObject.quote(text) + "})", null);
        } catch (Exception ignored) {}
    }

    private void showSyncProgressOnAtlas() {
        try {
            webView.evaluateJavascript("window.__atlasShowSyncProgress && window.__atlasShowSyncProgress({shape:" + JSONObject.quote(shapeText()) + "})", null);
        } catch (Exception ignored) {}
    }

    private void forwardNativeState() {
        android.content.SharedPreferences prefs = getSharedPreferences(PREFS, MODE_PRIVATE);
        long last = prefs.getLong("lastSyncAt", 0L);
        boolean expired = prefs.getBoolean("sessionExpired", false);
        boolean has = prefs.getBoolean("hasSession", false);
        try {
            webView.evaluateJavascript("window.__atlasNativeSyncState && window.__atlasNativeSyncState({lastSyncedAt:" + last
                    + ", hasSession:" + has + ", sessionExpired:" + expired + "})", null);
        } catch (Exception ignored) {}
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
        // Completeness is decided by the page ('synccomplete') because only it
        // knows whether the summary covers ALL courses. Partial captures are
        // kept in memory only and never imported.
    }

    private void doImport() {
        try {
            StringBuilder js = new StringBuilder("window.__atlasImportFromNative && window.__atlasImportFromNative({");
            boolean first = true;
            if (dropdownJson != null) { js.append("dropdown:JSON.parse(").append(JSONObject.quote(dropdownJson)).append(")"); first = false; }
            if (summaryJson != null) { if (!first) js.append(","); js.append("summary:JSON.parse(").append(JSONObject.quote(summaryJson)).append(")"); first = false; }
            if (timetableJson != null) { if (!first) js.append(","); js.append("timetable:JSON.parse(").append(JSONObject.quote(timetableJson)).append(")"); first = false; }
            js.append("});");
            webView.evaluateJavascript(js.toString(), null);
            // Atlas shows success/failure itself; mirror outcome timestamps here.
            getSharedPreferences(PREFS, MODE_PRIVATE).edit()
                    .putBoolean("hasSession", summaryJson != null)
                    .putBoolean("sessionExpired", false)
                    .putLong("lastSyncAt", System.currentTimeMillis())
                    .apply();
        } catch (Exception ignored) {
            // Import problems surface on the Atlas sync progress screen; bodies are never logged.
        }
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
}
