/* Atlas core: academic data schema (key atlas.academic.v1).
   DOM-free, unit-tested (tests/migration.test.js). Load/save take an injected
   store ({read,write} — the app's Store in the browser, a fake in tests).
   College rules (docs/COLLEGE_RULES.md) win on conflicts: 75% per subject,
   theory+lab combined (no subject kind), every class counts as one
   (periods is forced to 1), late counted as absent by default, no Excused
   exemption by default, 70% severe-case figure is informational only. */
(function (root) {
  'use strict';
  const Dates = (typeof require === "function") ? require("./dates.js") : root.AtlasDates;

  const SCHEMA_KEY = "atlas.academic.v1";
  const ID_RE = /^[A-Za-z0-9_-]+$/;
  const SUBJECT_COLORS = ["#0a84ff", "#5e5ce6", "#bf5af2", "#ff6482", "#30b0c7", "#2fbfa5", "#a2845c", "#8e8e93", "#7a9a3d", "#c77b3f"];
  const DEFAULT_POLICY = {
    thresholdPct: 75,
    scope: "subject",
    punchWindowMin: 10,
    unmarkedCountsAs: "excluded",
    latePunchCountsAs: "absent",
    allowExcused: false,
    severeCaseThresholdPct: 70,
    safetyBuffer: 2,
    notes: ""
  };

  function isObj(v) { return v !== null && typeof v === "object" && !Array.isArray(v); }
  function clampNum(v, min, max, fallback) {
    const n = Number(v);
    if (!isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, n));
  }
  function intClamp(v, min, max, fallback) {
    const n = Number(v);
    if (!isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  }
  function sliceStr(v, max, fallback) {
    const s = v === null || v === undefined ? "" : String(v);
    const out = s.slice(0, max);
    return out || (fallback || "");
  }
  function validId(v) {
    if (typeof v !== "string" && typeof v !== "number") return null;
    const s = String(v).slice(0, 64);
    return ID_RE.test(s) ? s : null;
  }
  function keyOrNull(v) { return Dates && Dates.isValidKey(v) ? v : null; }
  function timeOrNull(v) { return Dates && Dates.isValidTime(v) ? v : null; }
  function sanitizeIdList(v) {
    if (!Array.isArray(v)) return [];
    const out = [], seen = new Set();
    for (const x of v) {
      const s = x === null || x === undefined ? "" : String(x).slice(0, 64);
      if (!s || seen.has(s)) continue;
      seen.add(s); out.push(s);
      if (out.length >= 20) break;
    }
    return out;
  }
  function sanitizeMode(v) { return ["Class Room", "Hybrid", "Virtual"].includes(v) ? v : null; }

  function sanitizePolicy(raw) {
    const p = isObj(raw) ? raw : {};
    return {
      thresholdPct: p.thresholdPct === null || p.thresholdPct === undefined ? 75 : clampNum(p.thresholdPct, 0, 100, 75),
      scope: ["subject", "overall", "both"].includes(p.scope) ? p.scope : "subject",
      punchWindowMin: intClamp(p.punchWindowMin, 0, 240, 10),
      unmarkedCountsAs: p.unmarkedCountsAs === "present" ? "present" : "excluded",
      latePunchCountsAs: p.latePunchCountsAs === "present" ? "present" : "absent",
      allowExcused: p.allowExcused === true,
      severeCaseThresholdPct: clampNum(p.severeCaseThresholdPct, 0, 100, 70),
      safetyBuffer: intClamp(p.safetyBuffer, 0, 50, 2),
      notes: sliceStr(p.notes, 500, "")
    };
  }

  function sanitizeTerm(raw) {
    const t = isObj(raw) ? raw : {};
    return {
      id: validId(t.id) || "t1",
      label: sliceStr(t.label, 60, ""),
      startsOn: keyOrNull(t.startsOn),
      endsOn: keyOrNull(t.endsOn),
      trackingStartsOn: keyOrNull(t.trackingStartsOn)
    };
  }

  function createDefaultAcademic() {
    return {
      schemaVersion: 1,
      policy: { ...DEFAULT_POLICY },
      term: { id: "t1", label: "", startsOn: null, endsOn: null, trackingStartsOn: null },
      holidays: [],
      subjects: [],
      slots: [],
      sessions: [],
      portalSnapshots: [],
      meta: { materializedThrough: null, setupDone: false, lastBackupAt: null }
    };
  }

  function sanitizeSubject(raw, idx) {
    if (!isObj(raw)) return null;
    const name = sliceStr(raw.name, 80, "");
    if (!name) return null;
    const held = intClamp(raw.openingHeld, 0, 100000, 0);
    const attended = Math.min(held, intClamp(raw.openingAttended, 0, 100000, 0));
    return {
      id: validId(raw.id) || ("subj-" + (idx + 1)),
      code: sliceStr(raw.code, 32, ""),
      name: name,
      /* No subject-level kind: theory and lab are one subject, one percentage. */
      credits: clampNum(raw.credits, 0, 30, 4),
      color: /^#[0-9a-f]{6}$/i.test(raw.color || "") ? String(raw.color).toLowerCase() : SUBJECT_COLORS[idx % SUBJECT_COLORS.length],
      faculty: sliceStr(raw.faculty, 80, ""),
      thresholdPct: raw.thresholdPct === null || raw.thresholdPct === undefined ? null : clampNum(raw.thresholdPct, 0, 100, null),
      openingHeld: held,
      openingAttended: attended,
      gradesSubjectId: validId(raw.gradesSubjectId) || null,
      /* Phase 2A portal linkage (additive): repeat syncs match on these ids
         instead of duplicating subjects. Theory+lab components of one course
         share a single subject and accumulate ids here. */
      portalCourseIds: sanitizeIdList(raw.portalCourseIds),
      portalModuleIds: sanitizeIdList(raw.portalModuleIds)
    };
  }

  function sanitizeSlot(raw, idx, subjectIds) {
    if (!isObj(raw)) return null;
    const subjectId = validId(raw.subjectId);
    if (!subjectId || !subjectIds.has(subjectId)) return null;
    const weekday = Math.round(Number(raw.weekday));
    if (!isFinite(weekday) || weekday < 0 || weekday > 6) return null;
    const start = timeOrNull(raw.start), end = timeOrNull(raw.end);
    if (!start || !end || Dates.minutes(end) <= Dates.minutes(start)) return null;
    return {
      id: validId(raw.id) || ("slot-" + (idx + 1)),
      subjectId: subjectId,
      weekday: weekday,
      start: start,
      end: end,
      room: sliceStr(raw.room, 60, ""),
      type: ["lecture", "lab", "tutorial"].includes(raw.type) ? raw.type : "lecture",
      mode: sanitizeMode(raw.mode),
      virtualRoom: sliceStr(raw.virtualRoom, 500, ""),
      periods: 1, /* always 1 at this college: every class counts once */
      validFrom: keyOrNull(raw.validFrom),
      validTo: keyOrNull(raw.validTo)
    };
  }

  function sanitizeSession(raw, idx, subjectIds, slotById) {
    if (!isObj(raw)) return null;
    const subjectId = validId(raw.subjectId);
    if (!subjectId || !subjectIds.has(subjectId)) return null;
    const date = keyOrNull(raw.date);
    if (!date) return null;
    const slotId = validId(raw.slotId) || null;
    const slot = slotId ? slotById.get(slotId) : null;
    const start = timeOrNull(raw.start) || (slot ? slot.start : null);
    const end = timeOrNull(raw.end) || (slot ? slot.end : null);
    if (!start || !end || Dates.minutes(end) <= Dates.minutes(start)) return null;
    return {
      id: validId(raw.id) || (slotId ? (date + "_" + slotId) : ("sess-" + (idx + 1) + "-" + date)),
      subjectId: subjectId,
      slotId: slotId,
      date: date,
      start: start,
      end: end,
      periods: 1, /* always 1: a 2-hour lab is ONE class */
      status: ["present", "absent", "late", "cancelled", "excused", "unmarked"].includes(raw.status) ? raw.status : "unmarked",
      reason: ["sick", "event", "bunk", "other"].includes(raw.reason) ? raw.reason : null,
      note: sliceStr(raw.note, 500, ""),
      markedAt: isFinite(Number(raw.markedAt)) && raw.markedAt !== null && raw.markedAt !== undefined ? Math.round(Number(raw.markedAt)) : null,
      isExtra: raw.isExtra === true,
      /* Phase 2A portal fields (additive, display/reconciliation only —
         never affect counting): provider session id, punch time, manual
         mark flag, room/mode/virtual link, and the portal's session type. */
      portalSessionId: raw.portalSessionId === null || raw.portalSessionId === undefined || String(raw.portalSessionId) === "" ? null : String(raw.portalSessionId).slice(0, 64),
      punchInTime: timeOrNull(raw.punchInTime),
      manualMark: raw.manualMark === true,
      room: sliceStr(raw.room, 60, ""),
      mode: sanitizeMode(raw.mode),
      virtualRoom: sliceStr(raw.virtualRoom, 500, ""),
      sessionType: sliceStr(raw.sessionType, 32, ""),
      updatedAt: isFinite(Number(raw.updatedAt)) ? Math.round(Number(raw.updatedAt)) : 0
    };
  }

  function sanitizeHoliday(raw) {
    if (!isObj(raw)) return null;
    const date = keyOrNull(raw.date);
    if (!date) return null;
    return { date: date, label: sliceStr(raw.label, 60, "") };
  }

  function sanitizeSnapshot(raw, idx, subjectIds) {
    if (!isObj(raw)) return null;
    const subjectId = validId(raw.subjectId);
    const date = keyOrNull(raw.date);
    if (!subjectId || !subjectIds.has(subjectId) || !date) return null;
    const held = intClamp(raw.held, 0, 100000, 0);
    return {
      id: validId(raw.id) || ("snap-" + (idx + 1)),
      subjectId: subjectId,
      date: date,
      held: held,
      attended: Math.min(held, intClamp(raw.attended, 0, 100000, 0))
    };
  }

  function dedupeById(list) {
    const seen = new Set(), out = [];
    for (const item of list) {
      if (!item || seen.has(item.id)) continue;
      seen.add(item.id); out.push(item);
    }
    return out;
  }

  function sanitizeAcademic(raw) {
    if (!isObj(raw)) return createDefaultAcademic();
    const policy = sanitizePolicy(raw.policy);
    const term = sanitizeTerm(raw.term);

    const subjects = dedupeById((Array.isArray(raw.subjects) ? raw.subjects : [])
      .map((s, i) => sanitizeSubject(s, i)).filter(Boolean)).slice(0, 40);
    const subjectIds = new Set(subjects.map(s => s.id));

    const slots = dedupeById((Array.isArray(raw.slots) ? raw.slots : [])
      .map((s, i) => sanitizeSlot(s, i, subjectIds)).filter(Boolean)).slice(0, 300);
    const slotById = new Map(slots.map(s => [s.id, s]));

    /* Keep the newest sessions when over the cap (appended chronologically). */
    const sessions = dedupeById((Array.isArray(raw.sessions) ? raw.sessions : [])
      .map((s, i) => sanitizeSession(s, i, subjectIds, slotById)).filter(Boolean)).slice(-6000);

    const holidaySeen = new Set(), holidays = [];
    for (const h of (Array.isArray(raw.holidays) ? raw.holidays : [])) {
      const clean = sanitizeHoliday(h);
      if (!clean || holidaySeen.has(clean.date)) continue;
      holidaySeen.add(clean.date); holidays.push(clean);
      if (holidays.length >= 200) break;
    }

    const portalSnapshots = dedupeById((Array.isArray(raw.portalSnapshots) ? raw.portalSnapshots : [])
      .map((p, i) => sanitizeSnapshot(p, i, subjectIds)).filter(Boolean)).slice(0, 500);

    const meta = isObj(raw.meta) ? raw.meta : {};
    return {
      schemaVersion: Number.isFinite(Number(raw.schemaVersion)) && Number(raw.schemaVersion) >= 1 ? Math.round(Number(raw.schemaVersion)) : 1,
      policy: policy,
      term: term,
      holidays: holidays,
      subjects: subjects,
      slots: slots,
      sessions: sessions,
      portalSnapshots: portalSnapshots,
      meta: {
        materializedThrough: keyOrNull(meta.materializedThrough),
        setupDone: meta.setupDone === true,
        lastBackupAt: isFinite(Number(meta.lastBackupAt)) && meta.lastBackupAt !== null && meta.lastBackupAt !== undefined ? Math.round(Number(meta.lastBackupAt)) : null
      }
    };
  }

  function readRaw(store) {
    try {
      if (store && typeof store.read === "function") return store.read(SCHEMA_KEY, null);
      if (root.localStorage) return JSON.parse(root.localStorage.getItem(SCHEMA_KEY) || "null");
    } catch (e) { /* fall through to default */ }
    return null;
  }

  function loadAcademic(store) {
    return sanitizeAcademic(readRaw(store));
  }

  function saveAcademic(store, academic) {
    const clean = sanitizeAcademic(academic);
    try {
      if (store && typeof store.write === "function") store.write(SCHEMA_KEY, clean);
      else if (root.localStorage) root.localStorage.setItem(SCHEMA_KEY, JSON.stringify(clean));
    } catch (e) { /* storage unavailable: caller keeps the in-memory copy */ }
    return clean;
  }

  /* §4.2 migration: legacy Grades attendance counters become opening balances.
     Idempotent — subjects already linked via gradesSubjectId are left alone,
     so running twice never duplicates and never clobbers later edits. */
  function migrateFromLegacyGrades(grades, academic) {
    const base = sanitizeAcademic(academic || createDefaultAcademic());
    const legacy = grades && Array.isArray(grades.subjects) ? grades.subjects : [];
    for (const raw of legacy) {
      if (!isObj(raw)) continue;
      const gid = validId(raw.id);
      if (!gid) continue;
      const held = intClamp(raw.attendance && raw.attendance.held, 0, 100000, 0);
      if (held <= 0) continue;
      if (base.subjects.some(s => s.gradesSubjectId === gid)) continue;
      if (base.subjects.length >= 40) break;
      const attended = Math.min(held, intClamp(raw.attendance && raw.attendance.attended, 0, 100000, 0));
      let nid = ("s-" + gid).replace(/[^A-Za-z0-9_-]/g, "-").slice(0, 64);
      let suffix = 2;
      while (base.subjects.some(s => s.id === nid)) nid = ("s-" + gid + "-" + (suffix++)).slice(0, 64);
      base.subjects.push({
        id: nid,
        code: "",
        name: sliceStr(raw.name, 80, gid),
        credits: clampNum(raw.credits, 0, 30, 4),
        color: SUBJECT_COLORS[base.subjects.length % SUBJECT_COLORS.length],
        faculty: "",
        thresholdPct: null,
        openingHeld: held,
        openingAttended: attended,
        gradesSubjectId: gid
      });
    }
    return sanitizeAcademic(base);
  }

  const AtlasAcademicSchema = {
    SCHEMA_KEY, DEFAULT_POLICY, SUBJECT_COLORS,
    createDefaultAcademic, sanitizeAcademic, sanitizePolicy,
    loadAcademic, saveAcademic, migrateFromLegacyGrades
  };
  if (typeof module !== "undefined" && module.exports) module.exports = AtlasAcademicSchema;
  else root.AtlasAcademicSchema = AtlasAcademicSchema;
})(typeof window !== "undefined" ? window : globalThis);
