/* Atlas core: UPES Portal JSON sync (Phase 2A, parser + merge only, no UI).
   Parses attendancedropdown / studentattendancesummary / timetable-entry
   payloads and merges them idempotently into atlas.academic.v1.
   Rules (docs/COLLEGE_RULES.md wins): one unified subject per course
   (theory+lab combined at 75%), every class counts once, an absent record
   carrying a punch time is a late punch (counted absent by default),
   extra classes count like normal ones. Only the confirmed fields in
   BUILD_PLAN §4.3 are read — FacultyNames and student-ID-like fields are
   stripped and never stored. Assumption flagged in warnings: the portal's
   TotalCondonedAttendanceCount is NOT added to attended totals here
   (owner to confirm its exact meaning); condoned sessions map to excused.
   DOM-free and never throws: malformed input returns {ok:false, errors}. */
(function (root) {
  'use strict';
  const Dates = (typeof require === "function") ? require("./dates.js") : root.AtlasDates;
  const Schema = (typeof require === "function") ? require("./academic-schema.js") : root.AtlasAcademicSchema;
  const Attendance = (typeof require === "function") ? require("./attendance.js") : root.AtlasAttendance;

  function isObj(v) { return v !== null && typeof v === "object" && !Array.isArray(v); }
  function str(v, max) {
    if (v === null || v === undefined) return "";
    return String(v).trim().slice(0, max || 500);
  }
  function intOrNull(v) {
    const n = Number(v);
    return isFinite(n) && v !== null && v !== "" ? Math.max(0, Math.round(n)) : null;
  }
  function pad2(n) { return String(n).padStart(2, "0"); }
  function clone(v) { return JSON.parse(JSON.stringify(v)); }

  function coerce(input) {
    if (typeof input === "string") {
      try { return { ok: true, value: JSON.parse(input) }; }
      catch (e) { return { ok: false, error: "invalid JSON: " + e.message }; }
    }
    if (input === null || input === undefined) return { ok: false, error: "empty payload" };
    return { ok: true, value: input };
  }

  function unwrap(payload, keys) {
    const candidates = [payload, payload && payload.data, payload && payload.Data, payload && payload.result];
    for (const k of keys) if (payload && payload[k] !== undefined) candidates.push(payload[k]);
    for (const c of candidates) if (isObj(c)) return c;
    return isObj(payload) ? payload : {};
  }

  const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
  function monthKey(day, monWord, year) {
    const mo = MONTHS[String(monWord).toLowerCase().slice(0, 3)];
    if (!mo) return null;
    const k = year + "-" + pad2(mo) + "-" + pad2(+day);
    return Dates.isValidKey(k) ? k : null;
  }

  /* Accepts YYYY-MM-DD, ISO datetimes, DD/MM/YYYY, DD-MM-YYYY, and month-name
     forms ("28 Nov 2026", "28 Saturday Nov 2026", "Nov 28, 2026"). */
  function parsePortalDate(v) {
    if (typeof v !== "string" && typeof v !== "number") return null;
    const s = String(v).trim();
    if (!s) return null;
    let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) { const k = m[1] + "-" + m[2] + "-" + m[3]; return Dates.isValidKey(k) ? k : null; }
    m = /^(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{4})$/.exec(s);
    if (m) { const k = m[3] + "-" + pad2(+m[2]) + "-" + pad2(+m[1]); return Dates.isValidKey(k) ? k : null; }
    m = /^(\d{1,2})(?:st|nd|rd|th)?\s+(?:[A-Za-z]+\s+)?(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{4})/i.exec(s);
    if (m) return monthKey(m[1], m[2], m[3]);
    m = /^(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/i.exec(s);
    if (m) return monthKey(m[2], m[1], m[3]);
    return null;
  }

  function to24(h, m, ampm) {
    h = +h;
    if (ampm) {
      const ap = String(ampm).toLowerCase();
      if (ap === "pm" && h < 12) h += 12;
      if (ap === "am" && h === 12) h = 0;
    }
    return (h >= 0 && h <= 23 && +m >= 0 && +m <= 59) ? pad2(h) + ":" + pad2(+m) : null;
  }

  /* "10:00-10:55", "10:00 AM - 10:55 AM", "10:00", ISO datetime -> {start,end} */
  function parseTimeRange(v) {
    if (v === null || v === undefined) return { start: null, end: null };
    const s = String(v);
    const found = [];
    const re = /(\d{1,2}):(\d{2})(?::\d{2})?\s*([aApP][mM])?/g;
    let m;
    while ((m = re.exec(s)) && found.length < 2) {
      const t = to24(m[1], m[2], m[3]);
      if (t) found.push(t);
    }
    return { start: found[0] || null, end: found[1] || null };
  }

  function normalizeMode(v) {
    const s = String(v || "").toLowerCase();
    if (s.includes("virtual") || s.includes("online") || s.includes("teams")) return "Virtual";
    if (s.includes("hybrid")) return "Hybrid";
    if (s.includes("class")) return "Class Room";
    return null;
  }

  /* names: lowercase, punctuation stripped, trailing lab/theory tokens dropped
     so theory and lab components of one course merge into one subject. */
  function normalizeCourseName(name) {
    let tokens = String(name || "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim().split(/\s+/).filter(Boolean);
    while (tokens.length > 1 && ["lab", "laboratory", "practical", "practicals", "theory"].includes(tokens[tokens.length - 1])) tokens.pop();
    return tokens.join(" ");
  }

  function slotTypeFromSessionType(sessionType) {
    const s = String(sessionType || "").toLowerCase();
    if (s.includes("lab") || s.includes("practical")) return "lab";
    if (s.includes("tutorial")) return "tutorial";
    return "lecture";
  }

  /* Portal status -> Atlas status. Absent WITH a punch time = late punch
     (counted absent by default; teacher can later confirm present). */
  function mapPortalStatus(input) {
    const o = input || {};
    const raw = String(o.statusRaw || "").toUpperCase();
    const sess = String(o.sessionStatusRaw || "").toUpperCase();
    let manualMark = raw.includes("MANUAL");
    if (!manualMark && o.additional !== null && o.additional !== undefined) {
      try { manualMark = JSON.stringify(o.additional).toUpperCase().includes("MANUAL"); } catch (e) { manualMark = false; }
    }
    if (sess.includes("CANCEL") || raw.includes("CANCEL")) return { status: "cancelled", manualMark: manualMark };
    if (raw.includes("CONDON")) return { status: "excused", manualMark: manualMark };
    if (raw.includes("ABSENT") || raw === "A") return { status: o.punchInTime ? "late" : "absent", manualMark: manualMark };
    if (raw.includes("LATE") || raw === "L") return { status: "late", manualMark: manualMark };
    if (raw.includes("PRESENT") || raw === "P") return { status: "present", manualMark: manualMark };
    if (manualMark) return { status: "present", manualMark: true };
    return { status: "unmarked", manualMark: manualMark };
  }

  function parseUpesDropdown(input) {
    try {
      const c = coerce(input);
      if (!c.ok) return { ok: false, courseFamilyName: null, terms: [], warnings: [], errors: [c.error] };
      const obj = unwrap(c.value, ["attendancedropdown", "AttendanceDropdown"]);
      const list = obj.TermDropdownDetailsList;
      if (!Array.isArray(list)) return { ok: false, courseFamilyName: str(obj.CourseFamilyName, 120) || null, terms: [], warnings: [], errors: ["attendancedropdown: TermDropdownDetailsList missing or not an array"] };
      const warnings = [];
      const terms = list.map(t => {
        const modules = (Array.isArray(t.ModuleDropdownDetailsList) ? t.ModuleDropdownDetailsList : [])
          .map(mo => ({ moduleId: str(mo.ModuleId, 64), moduleName: str(mo.ModuleName, 140) }))
          .filter(mo => mo.moduleName);
        if (!modules.length) warnings.push("term " + str(t.TermCode, 40) + ": no modules");
        return {
          termCodeId: str(t.TermCodeId, 64),
          termCode: str(t.TermCode, 60),
          isCurrent: t.IsCurrentTerm === true || String(t.IsCurrentTerm).toLowerCase() === "true",
          startsOn: parsePortalDate(t.TermStartDate),
          endsOn: parsePortalDate(t.TermEndDate),
          modules: modules
        };
      });
      return { ok: true, courseFamilyName: str(obj.CourseFamilyName, 120) || null, terms: terms, warnings: warnings, errors: [] };
    } catch (e) {
      return { ok: false, courseFamilyName: null, terms: [], warnings: [], errors: [String((e && e.stack) || e)] };
    }
  }

  /* Portal percentage fields (TotalPresentPercentageTermWise et al.): accept
     percent-scale (79.31) or fraction-scale (0.7931); normalize to percent. */
  function pctShownOf(obj) {
    if (!isObj(obj)) return null;
    for (const k of ["TotalPresentPercentageTermWise", "TotalPresentPercentage", "PresentPercentage", "TotalPercentage"]) {
      const v = Number(obj[k]);
      if (obj[k] !== null && obj[k] !== undefined && obj[k] !== "" && isFinite(v)) {
        return v > 1 ? v : v * 100;
      }
    }
    return null;
  }

  function parseDetail(d, warnings, courseLabel) {
    const date = parsePortalDate(d.SessionDate);
    const range = parseTimeRange(d.SessionTime);
    if (!date || !range.start) {
      warnings.push("skipped session row for " + courseLabel + " (unparseable date/time)");
      return null;
    }
    const punchInTime = parseTimeRange(d.StudentPunchInTime).start;
    const mapped = mapPortalStatus({
      statusRaw: d.AttendanceStatus, punchInTime: punchInTime,
      sessionStatusRaw: d.SessionStatus, additional: d.AdditionalDetails
    });
    if (mapped.status === "unmarked" && str(d.AttendanceStatus, 60)) {
      warnings.push("unknown attendance status '" + str(d.AttendanceStatus, 60) + "' for " + courseLabel + " on " + date + " (kept unmarked)");
    }
    return {
      sessionId: str(d.SessionId, 64) || null,
      date: date, start: range.start, end: range.end,
      punchInTime: punchInTime,
      status: mapped.status, manualMark: mapped.manualMark,
      statusRaw: str(d.AttendanceStatus, 60),
      sessionType: str(d.SessionType, 32),
      mode: normalizeMode(d.AdditionalDetails && d.AdditionalDetails.Mode),
      classRoom: str(d.ClassRoom, 60),
      virtualRoom: str(d.VirtualRoom, 500),
      sessionStatusRaw: str(d.SessionStatus, 60)
    };
  }

  function parseUpesAttendanceSummary(input) {
    try {
      const c = coerce(input);
      if (!c.ok) return { ok: false, summary: null, summaryScope: null, summaryCourseId: null, courses: [], warnings: [], errors: [c.error] };
      const obj = unwrap(c.value, ["studentattendancesummary", "StudentAttendanceSummary"]);
      const warnings = [];
      let summary = null;
      if (isObj(obj.AttendanceSummary)) {
        summary = {
          totalAttended: intOrNull(obj.AttendanceSummary.TotalAttendance),
          totalHeld: intOrNull(obj.AttendanceSummary.TotalSessionCount),
          totalCondoned: intOrNull(obj.AttendanceSummary.TotalCondonedAttendanceCount),
          percentageShown: pctShownOf(obj.AttendanceSummary)
        };
        if (summary.totalCondoned) {
          warnings.push("portal reports " + summary.totalCondoned + " condoned class(es); condoned counts are not added to attended totals until the owner confirms their meaning");
        }
      } else {
        warnings.push("AttendanceSummary missing; portal totals not validated");
      }
      if (!Array.isArray(obj.AttendanceInfo)) {
        return { ok: false, summary: summary, summaryScope: null, summaryCourseId: null, courses: [], warnings: warnings, errors: ["studentattendancesummary: AttendanceInfo missing or not an array"] };
      }
      const courses = [];
      for (const ci of obj.AttendanceInfo) {
        if (!isObj(ci)) continue;
        const courseName = str(ci.CourseName, 140);
        const courseId = str(ci.CourseId, 64) || null;
        if (!courseName && !courseId) continue;
        const details = [];
        for (const d of (Array.isArray(ci.AttendanceDetails) ? ci.AttendanceDetails : [])) {
          if (!isObj(d)) continue;
          const parsed = parseDetail(d, warnings, courseName || courseId);
          if (parsed) details.push(parsed);
        }
        courses.push({
          courseId: courseId, courseName: courseName, details: details,
          percentageShown: pctShownOf(ci) !== null ? pctShownOf(ci) : pctShownOf(ci.AttendanceSummary || {})
        });
      }
      /* Refinement (confirmed portal behavior): a summary payload holding a
         single course describes THAT course, not overall totals. */
      const summaryScope = courses.length === 1 ? "course" : "overall";
      return {
        ok: true, summary: summary, summaryScope: summaryScope,
        summaryCourseId: summaryScope === "course" ? (courses[0].courseId || courses[0].courseName || null) : null,
        courses: courses, warnings: warnings, errors: []
      };
    } catch (e) {
      return { ok: false, summary: null, summaryScope: null, summaryCourseId: null, courses: [], warnings: [], errors: [String((e && e.stack) || e)] };
    }
  }

  function parseUpesTimetable(input) {
    try {
      const c = coerce(input);
      if (!c.ok) return { ok: false, entries: [], warnings: [], errors: [c.error] };
      let arr = null;
      if (Array.isArray(c.value)) arr = c.value;
      else if (isObj(c.value)) {
        const obj = unwrap(c.value, ["timetable", "Timetable"]);
        for (const k of ["entries", "timetable", "Timetable", "Schedule", "schedule", "rows", "Data", "data"]) {
          if (Array.isArray(obj[k])) { arr = obj[k]; break; }
        }
      }
      if (!arr) return { ok: false, entries: [], warnings: [], errors: ["timetable: no entries array found"] };
      const warnings = [], entries = [];
      for (const e of arr) {
        if (!isObj(e)) continue;
        const courseName = str(e.CourseName || e.courseName || e.SubjectName || e.subjectName || e.ModuleName || e.moduleName, 140);
        const date = parsePortalDate(e.SessionDate || e.date || e.Date);
        let range = parseTimeRange(e.SessionTime || e.time || e.Time || e.TimeRange);
        if (!range.start && (e.start || e.Start) && (e.end || e.End)) range = parseTimeRange(String(e.start || e.Start) + "-" + String(e.end || e.End));
        if (!courseName || !date || !range.start) { warnings.push("skipped timetable entry (missing course/date/time)"); continue; }
        const mapped = mapPortalStatus({
          statusRaw: e.AttendanceStatus || e.Status || e.status,
          punchInTime: parseTimeRange(e.StudentPunchInTime).start,
          sessionStatusRaw: e.SessionStatus, additional: e.AdditionalDetails
        });
        entries.push({
          courseId: str(e.CourseId || e.ModuleId || e.courseId || e.moduleId, 64) || null,
          courseName: courseName, date: date, start: range.start, end: range.end,
          punchInTime: parseTimeRange(e.StudentPunchInTime).start,
          status: mapped.status, manualMark: mapped.manualMark,
          sessionId: str(e.SessionId || e.sessionId || e.id, 64) || null,
          sessionType: str(e.SessionType || e.type || e.Type, 32),
          mode: normalizeMode((e.AdditionalDetails && e.AdditionalDetails.Mode) || e.Mode || e.mode),
          classRoom: str(e.ClassRoom || e.classRoom || e.Room || e.room, 60),
          virtualRoom: str(e.VirtualRoom || e.virtualRoom || e.MeetingLink || e.link, 500)
        });
      }
      return { ok: true, entries: entries, warnings: warnings, errors: [] };
    } catch (e) {
      return { ok: false, entries: [], warnings: [], errors: [String((e && e.stack) || e)] };
    }
  }

  function slugify(s) {
    return String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40) || "course";
  }
  function plusMinutes(hhmm, mins) {
    const total = Math.min(23 * 60 + 59, Dates.minutes(hhmm) + mins);
    return pad2(Math.floor(total / 60)) + ":" + pad2(total % 60);
  }

  function syncUpesPayloads(academicIn, payloads, opts) {
    const options = opts || {};
    const now = isFinite(Number(options.now)) ? Math.round(Number(options.now)) : Date.now();
    const today = Dates.isValidKey(options.todayKey) ? options.todayKey : Dates.todayKey();
    const report = { subjectsCreated: 0, subjectsMatched: 0, slotsCreated: 0, sessionsCreated: 0, sessionsUpdated: 0, snapshotsAdded: 0, termsApplied: 0 };
    let base;
    try { base = Schema.sanitizeAcademic(clone(academicIn || Schema.createDefaultAcademic())); }
    catch (e) { base = Schema.createDefaultAcademic(); }

    try {
      const src = payloads || {};
      const warnings = [], errors = [];
      let dropdown = null, summary = null, timetable = null;
      if (src.dropdown !== undefined) {
        dropdown = parseUpesDropdown(src.dropdown);
        warnings.push(...(dropdown.warnings || []));
        if (!dropdown.ok) errors.push(...(dropdown.errors || []).map(e => "dropdown: " + e));
      }
      if (src.summary !== undefined) {
        summary = parseUpesAttendanceSummary(src.summary);
        warnings.push(...(summary.warnings || []));
        if (!summary.ok) errors.push(...(summary.errors || []).map(e => "summary: " + e));
      }
      if (src.timetable !== undefined) {
        timetable = parseUpesTimetable(src.timetable);
        warnings.push(...(timetable.warnings || []));
        if (!timetable.ok) errors.push(...(timetable.errors || []).map(e => "timetable: " + e));
      }
      if (!dropdown && !summary && !timetable) errors.push("no payloads supplied");
      if (errors.length) return { ok: false, academic: base, report: report, warnings: warnings, errors: errors };

      const merged = base;
      if (!Array.isArray(merged.subjects)) merged.subjects = [];
      if (!Array.isArray(merged.slots)) merged.slots = [];
      if (!Array.isArray(merged.sessions)) merged.sessions = [];
      if (!Array.isArray(merged.portalSnapshots)) merged.portalSnapshots = [];

      /* ---- indexes ---- */
      const byCourseId = new Map(), byModuleId = new Map(), byName = new Map();
      const subjectIds = new Set(), slotIds = new Set(), sessionIds = new Set(), byPortalSession = new Map();
      function indexSubject(s) {
        for (const id of (s.portalCourseIds || [])) if (!byCourseId.has(id)) byCourseId.set(id, s);
        for (const id of (s.portalModuleIds || [])) if (!byModuleId.has(id)) byModuleId.set(id, s);
        for (const key of [normalizeCourseName(s.name), normalizeCourseName(s.code)]) {
          if (key && !byName.has(key)) byName.set(key, s);
        }
      }
      merged.subjects.forEach(s => { subjectIds.add(s.id); indexSubject(s); });
      merged.slots.forEach(s => slotIds.add(s.id));
      merged.sessions.forEach(s => { sessionIds.add(s.id); if (s.portalSessionId) byPortalSession.set(s.portalSessionId, s); });

      function uniqueId(prefix, taken) {
        let id = prefix, n = 2;
        while (taken.has(id)) id = prefix + "-" + (n++);
        return id.slice(0, 64);
      }
      function addPortalId(list, value) {
        if (!value) return false;
        const listRef = list;
        if (listRef.includes(value)) return false;
        listRef.push(value);
        return true;
      }

      function ensureSubject(spec) {
        let found = null;
        if (spec.courseId && byCourseId.has(spec.courseId)) found = byCourseId.get(spec.courseId);
        else if (spec.moduleId && byModuleId.has(spec.moduleId)) found = byModuleId.get(spec.moduleId);
        else {
          for (const name of (spec.names || [])) {
            const k = normalizeCourseName(name);
            if (k && byName.has(k)) { found = byName.get(k); break; }
          }
        }
        if (found) {
          report.subjectsMatched++;
          addPortalId(found.portalCourseIds || (found.portalCourseIds = []), spec.courseId);
          addPortalId(found.portalModuleIds || (found.portalModuleIds = []), spec.moduleId);
          indexSubject(found);
          return { subject: found, created: false };
        }
        const displayName = str(spec.displayName || (spec.names && spec.names[0]) || "Course", 80);
        const subject = {
          id: uniqueId("upes-" + slugify(displayName), subjectIds),
          code: "", name: displayName, credits: 4,
          color: Schema.SUBJECT_COLORS[merged.subjects.length % Schema.SUBJECT_COLORS.length],
          faculty: "", thresholdPct: null, openingHeld: 0, openingAttended: 0, gradesSubjectId: null,
          portalCourseIds: spec.courseId ? [spec.courseId] : [],
          portalModuleIds: spec.moduleId ? [spec.moduleId] : []
        };
        subjectIds.add(subject.id);
        merged.subjects.push(subject);
        indexSubject(subject);
        report.subjectsCreated++;
        return { subject: subject, created: true };
      }

      /* ---- term from dropdown ---- */
      if (dropdown && dropdown.ok && dropdown.terms.length) {
        const term = dropdown.terms.find(t => t.isCurrent) || dropdown.terms.find(t => t.modules.length) || dropdown.terms[0];
        let changed = false;
        if (term.termCode && !merged.term.label) { merged.term.label = term.termCode; changed = true; }
        if (term.startsOn && !merged.term.startsOn) { merged.term.startsOn = term.startsOn; changed = true; }
        if (term.endsOn && !merged.term.endsOn) { merged.term.endsOn = term.endsOn; changed = true; }
        if (changed) report.termsApplied++;
        for (const mod of term.modules) ensureSubject({ names: [mod.moduleName], moduleId: mod.moduleId || null, displayName: mod.moduleName });
      }

      /* ---- slots (from timetable entries) ---- */
      function ensureSlot(subject, date, start, end, info) {
        const weekday = Dates.weekdayMon0(date);
        let slot = merged.slots.find(s => s.subjectId === subject.id && s.weekday === weekday && s.start === start) || null;
        const endOk = end && Dates.isValidTime(end) && Dates.minutes(end) > Dates.minutes(start);
        if (!slot) {
          slot = {
            id: uniqueId("slot-" + slugify(subject.name) + "-" + weekday + "-" + start.replace(":", ""), slotIds),
            subjectId: subject.id, weekday: weekday, start: start,
            end: endOk ? end : plusMinutes(start, 50),
            room: info.classRoom || "", type: slotTypeFromSessionType(info.sessionType),
            mode: info.mode || null, virtualRoom: info.virtualRoom || "",
            periods: 1, validFrom: null, validTo: null
          };
          slotIds.add(slot.id);
          merged.slots.push(slot);
          report.slotsCreated++;
          return slot;
        }
        if (endOk) slot.end = end;
        if (info.classRoom) slot.room = info.classRoom;
        if (info.mode) slot.mode = info.mode;
        if (info.virtualRoom) slot.virtualRoom = info.virtualRoom;
        return slot;
      }
      function findSlot(subjectId, date, start) {
        const wd = Dates.weekdayMon0(date);
        return merged.slots.find(s => s.subjectId === subjectId && s.weekday === wd && s.start === start) || null;
      }

      /* ---- sessions merge ---- */
      let minSyncedDate = null;
      function mergeSession(subject, d, slotHint) {
        if (!minSyncedDate || d.date < minSyncedDate) minSyncedDate = d.date;
        let existing = null;
        if (d.sessionId && byPortalSession.has(d.sessionId)) existing = byPortalSession.get(d.sessionId);
        if (!existing) {
          existing = merged.sessions.find(s => s.subjectId === subject.id && s.date === d.date && s.start === d.start) || null;
        }
        const endOk = d.end && Dates.minutes(d.end) > Dates.minutes(d.start);
        const slot = slotHint || findSlot(subject.id, d.date, d.start);
        const finalEnd = endOk ? d.end : (slot ? slot.end : plusMinutes(d.start, 50));

        if (!existing) {
          const baseId = d.sessionId ? ("ps-" + slugify(d.sessionId)) : (d.date + "_" + (slot ? slot.id : subject.id));
          const created = {
            id: uniqueId(baseId, sessionIds),
            subjectId: subject.id, slotId: slot ? slot.id : null,
            date: d.date, start: d.start, end: finalEnd, periods: 1,
            status: d.status, reason: null, note: "",
            markedAt: null, isExtra: false,
            portalSessionId: d.sessionId || null,
            punchInTime: d.punchInTime || null,
            manualMark: !!d.manualMark,
            room: d.classRoom || "", mode: d.mode || null,
            virtualRoom: d.virtualRoom || "", sessionType: d.sessionType || "",
            updatedAt: now
          };
          sessionIds.add(created.id);
          if (created.portalSessionId) byPortalSession.set(created.portalSessionId, created);
          merged.sessions.push(created);
          report.sessionsCreated++;
          return created;
        }

        const before = JSON.stringify(existing);
        if (d.status !== "unmarked" || existing.status === "unmarked") existing.status = d.status;
        if (slot && !existing.slotId) existing.slotId = slot.id;
        if (d.sessionId && !existing.portalSessionId) existing.portalSessionId = d.sessionId;
        if (d.punchInTime) existing.punchInTime = d.punchInTime;
        if (d.manualMark) existing.manualMark = true;
        if (d.classRoom) existing.room = d.classRoom;
        if (d.mode) existing.mode = d.mode;
        if (d.virtualRoom) existing.virtualRoom = d.virtualRoom;
        if (d.sessionType) existing.sessionType = d.sessionType;
        if (endOk) existing.end = d.end;
        if (JSON.stringify(existing) !== before) { existing.updatedAt = now; report.sessionsUpdated++; }
        if (existing.portalSessionId) byPortalSession.set(existing.portalSessionId, existing);
        return existing;
      }

      const summarySubjects = new Set();

      if (timetable && timetable.ok) {
        for (const e of timetable.entries) {
          const { subject } = ensureSubject({ names: [e.courseName], courseId: e.courseId, displayName: e.courseName });
          const slot = ensureSlot(subject, e.date, e.start, e.end, e);
          mergeSession(subject, e, slot);
        }
      }

      if (summary && summary.ok) {
        for (const course of summary.courses) {
          const { subject } = ensureSubject({ names: [course.courseName], courseId: course.courseId, displayName: course.courseName || course.courseId });
          summarySubjects.add(subject.id);
          for (const d of course.details) mergeSession(subject, d, null);
        }

        /* per-subject snapshots from counted totals (idempotent per day) */
        const pol = merged.policy || Schema.DEFAULT_POLICY;
        for (const sid of summarySubjects) {
          const subject = merged.subjects.find(s => s.id === sid);
          if (!subject) continue;
          const c = Attendance ? Attendance.subjectCounts(subject, merged.sessions, pol) : { held: 0, attended: 0 };
          if (!c.held && !c.attended) continue;
          const dup = merged.portalSnapshots.some(p => p.subjectId === sid && p.date === today && p.held === c.held && p.attended === c.attended);
          if (dup) continue;
          merged.portalSnapshots.push({
            id: uniqueId("snap-" + slugify(subject.name) + "-" + today, new Set(merged.portalSnapshots.map(p => p.id))),
            subjectId: sid, date: today, held: c.held, attended: c.attended
          });
          report.snapshotsAdded++;
        }

        /* Validate portal totals against Atlas counts. Single-course payloads
           scope the totals to that one course; multi-course payloads are
           validated against the synced courses combined. The condoned count
           is surfaced here as a notice: condoned sessions map to excused,
           which attendance.js handles cleanly even when allowExcused=false
           (they count inside the 75%: held, not attended). */
        if (summary.summary && (summary.summary.totalHeld !== null || summary.summary.totalAttended !== null)) {
          const countOf = subject => (Attendance && subject) ? Attendance.subjectCounts(subject, merged.sessions, pol) : { held: 0, attended: 0 };
          if (summary.summaryScope === "course" && summary.courses.length === 1) {
            const only = summary.courses[0];
            const subj = (only.courseId && byCourseId.get(only.courseId))
              || byName.get(normalizeCourseName(only.courseName))
              || merged.subjects.find(s => summarySubjects.has(s.id)) || null;
            if (subj) {
              const c = countOf(subj);
              const label = only.courseName || subj.name;
              if (summary.summary.totalHeld !== null && c.held !== summary.summary.totalHeld) {
                warnings.push("portal summary for " + label + " (single course): total held is " + summary.summary.totalHeld + " but Atlas counted " + c.held + " (difference is usually classes before the synced detail range)");
              }
              if (summary.summary.totalAttended !== null && c.attended !== summary.summary.totalAttended) {
                warnings.push("portal summary for " + label + " (single course): total attended is " + summary.summary.totalAttended + " but Atlas counted " + c.attended);
              }
              if (only.percentageShown !== null && only.percentageShown !== undefined && c.pct !== null && Math.abs(c.pct - only.percentageShown) > 0.01) {
                warnings.push("portal percentage for " + label + " is " + only.percentageShown.toFixed(2) + "% but Atlas computed " + c.pct.toFixed(2) + "%" + (c.excused ? " (condoned/excused sessions count inside the 75% here — check condoned handling)" : ""));
              }
              if (summary.summary.totalCondoned) {
                warnings.push("portal summary for " + label + " reports " + summary.summary.totalCondoned + " condoned class(es): mapped excused sessions count inside the 75% while allowExcused=false (held, not attended); counting handles them safely");
              }
            }
          } else {
            let held = 0, attended = 0;
            for (const sid of summarySubjects) {
              const c = countOf(merged.subjects.find(s => s.id === sid));
              held += c.held; attended += c.attended;
            }
            if (summary.summary.totalHeld !== null && held !== summary.summary.totalHeld) {
              warnings.push("portal total held is " + summary.summary.totalHeld + " but Atlas counted " + held + " for synced courses (difference is usually classes before the synced detail range)");
            }
            if (summary.summary.totalAttended !== null && attended !== summary.summary.totalAttended) {
              warnings.push("portal total attended is " + summary.summary.totalAttended + " but Atlas counted " + attended + " for synced courses");
            }
            if (summary.summary.percentageShown !== null && summary.summary.percentageShown !== undefined && held > 0) {
              const combinedPct = (attended / held) * 100;
              if (Math.abs(combinedPct - summary.summary.percentageShown) > 0.01) {
                warnings.push("portal overall percentage is " + summary.summary.percentageShown.toFixed(2) + "% but Atlas computed " + combinedPct.toFixed(2) + "% across synced courses" + (summary.summary.totalCondoned ? " (condoned classes in the portal counts may explain the gap)" : ""));
              }
            }
            /* per-course portal percentages (multi-course payloads) */
            for (const course of summary.courses) {
              if (course.percentageShown === null || course.percentageShown === undefined) continue;
              const subj = (course.courseId && byCourseId.get(course.courseId)) || byName.get(normalizeCourseName(course.courseName));
              if (!subj) continue;
              const c = countOf(subj);
              if (c.pct !== null && Math.abs(c.pct - course.percentageShown) > 0.01) {
                warnings.push("portal percentage for " + (course.courseName || subj.name) + " is " + course.percentageShown.toFixed(2) + "% but Atlas computed " + c.pct.toFixed(2) + "%" + (c.excused ? " (condoned/excused sessions count inside the 75% here — check condoned handling)" : ""));
              }
            }
          }
        }
      }

      if (!merged.term.trackingStartsOn) {
        const fill = minSyncedDate || merged.term.startsOn;
        if (fill) merged.term.trackingStartsOn = fill;
      }

      return { ok: true, academic: Schema.sanitizeAcademic(merged), report: report, warnings: warnings, errors: [] };
    } catch (e) {
      return { ok: false, academic: base, report: report, warnings: [], errors: [String((e && e.stack) || e)] };
    }
  }

  const AtlasUpesSync = {
    parseUpesDropdown, parseUpesAttendanceSummary, parseUpesTimetable,
    syncUpesPayloads, mapPortalStatus, parsePortalDate, parseTimeRange, normalizeCourseName
  };
  if (typeof module !== "undefined" && module.exports) module.exports = AtlasUpesSync;
  else root.AtlasUpesSync = AtlasUpesSync;
})(typeof window !== "undefined" ? window : globalThis);
