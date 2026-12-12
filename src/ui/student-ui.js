/* Atlas Student Edition view models (Phase 2B). Pure builders: academic +
   tasks in, render-ready plain objects out. DOM-free and unit-tested
   (tests/student-ui.test.js); index.html renders them with the st-* classes
   and data-* attributes from the design brief §8. College rules apply:
   per-subject 75%, theory+lab combined, every class counts once, late
   counted absent by default, no Excused by default; thresholds in copy
   always come from policy/effective threshold, never hard-coded. */
(function (root) {
  'use strict';
  const Dates = (typeof require === "function") ? require("../core/dates.js") : root.AtlasDates;
  const Attendance = (typeof require === "function") ? require("../core/attendance.js") : root.AtlasAttendance;
  const Timetable = (typeof require === "function") ? require("../core/timetable.js") : root.AtlasTimetable;

  const KIND_LIST = ["assignment", "test", "quiz", "lab", "exam", "viva", "project", "other"];
  const WEEKDAY_LABELS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];
  const STATUS_RANK = { unreachable: 0, below: 1, edge: 2, nodata: 3, safe: 4 };

  function pad2(n) { return String(n).padStart(2, "0"); }
  function fmtTime(totalMin) {
    return pad2(Math.floor(totalMin / 60)) + ":" + pad2(totalMin % 60);
  }
  function subjectMap(academic) {
    const m = new Map();
    for (const s of ((academic && academic.subjects) || [])) m.set(s.id, s);
    return m;
  }
  function slotMap(academic) {
    const m = new Map();
    for (const s of ((academic && academic.slots) || [])) m.set(s.id, s);
    return m;
  }
  function typeFor(session, slot) {
    if (slot && slot.type) return slot.type;
    const st = String((session && session.sessionType) || "").toLowerCase();
    if (st.includes("lab") || st.includes("practical")) return "lab";
    if (st.includes("tutorial")) return "tutorial";
    return "lecture";
  }
  function enrichSession(s, subjects, slots) {
    const subject = subjects.get(s.subjectId) || null;
    const slot = s.slotId ? slots.get(s.slotId) || null : null;
    return {
      ...s,
      subjectName: subject ? subject.name : "Unknown subject",
      subjectCode: subject ? (subject.code || "") : "",
      subjectColor: subject ? (subject.color || "") : "",
      type: typeFor(s, slot),
      room: s.room || (slot && slot.room) || "",
      virtualRoom: s.virtualRoom || (slot && slot.virtualRoom) || "",
      mode: s.mode || (slot && slot.mode) || null
    };
  }
  function verdictFor(proj) {
    const T = proj.thresholdPct;
    if (proj.status === "nodata") return "No classes recorded yet.";
    if (proj.status === "unreachable") {
      return "Even attending every remaining class, you'll finish at " +
        (proj.maxPossiblePct === null ? "—" : Attendance.displayPct(proj.maxPossiblePct, T) + "%") + ".";
    }
    if (proj.status === "below") {
      if (proj.needNow === Infinity) return "At a " + T + "% threshold, attending more cannot make up a miss.";
      return "Attend the next " + proj.needNow + " in a row to reach " + T + "%.";
    }
    if (proj.status === "edge") {
      const m = proj.marginNowRaw;
      return m === 0
        ? "At the edge. One more absence puts you below " + T + "%."
        : "Right at the edge. " + m + " more absence" + (m === 1 ? "" : "s") + " max.";
    }
    if (proj.marginNowRaw === Infinity) return "You can miss any number of classes at a " + T + "% threshold.";
    return "You can miss " + proj.marginNowRaw + " more and stay above " + T + "%.";
  }
  function remainingForSubject(academic, subjectId, fromKey) {
    if (!Timetable || !academic || !academic.term || !Dates.isValidKey(academic.term.endsOn)) {
      return { known: false, count: 0 };
    }
    const from = Dates.isValidKey(fromKey) ? fromKey : Dates.addDays(Dates.todayKey(), 1);
    if (!from || from > academic.term.endsOn) return { known: true, count: 0 };
    const cancelled = new Set((academic.sessions || []).filter(s => s.status === "cancelled").map(s => s.id));
    const occ = Timetable.expandOccurrences(academic.slots || [], academic.term, academic.holidays || [], from, academic.term.endsOn)
      .filter(o => o.subjectId === subjectId && !cancelled.has(o.date + "_" + o.slotId));
    return { known: true, count: occ.length };
  }

  function punchFor(academic, now) {
    const at = now || new Date();
    const today = Dates.todayKey(at);
    const subjects = subjectMap(academic), slots = slotMap(academic);
    const todays = (academic.sessions || [])
      .filter(s => s.date === today && !s.preview)
      .slice().sort((a, b) => (a.start < b.start ? -1 : 1));
    if (!todays.length) return { kind: "none", session: null, minutesLeft: null, punchBy: null, label: "" };
    const nowSec = at.getHours() * 3600 + at.getMinutes() * 60 + at.getSeconds();
    const winMin = academic.policy && academic.policy.punchWindowMin !== undefined ? academic.policy.punchWindowMin : 10;
    const secOf = hhmm => { const p = hhmm.split(":"); return (+p[0]) * 3600 + (+p[1]) * 60; };
    let relevant = null;
    for (const s of todays) {
      if (secOf(s.start) <= nowSec && nowSec <= secOf(s.end)) { relevant = s; break; }
    }
    if (!relevant) relevant = todays.find(s => secOf(s.start) > nowSec) || todays[todays.length - 1];
    const startSec = secOf(relevant.start);
    const punchBySec = startSec + winMin * 60;
    const punchBy = fmtTime(Math.floor(punchBySec / 60));
    let kind, minutesLeft, label;
    if (nowSec < startSec) {
      kind = "before";
      minutesLeft = Math.ceil((startSec - nowSec) / 60);
      label = "Starts in " + minutesLeft + " min";
    } else if (nowSec < punchBySec) {
      minutesLeft = Math.ceil((punchBySec - nowSec) / 60);
      kind = minutesLeft <= 2 ? "closing" : "open";
      label = "Punch in by " + punchBy + " · " + minutesLeft + " min left";
    } else {
      kind = "closed";
      minutesLeft = 0;
      label = "Punch window closed";
    }
    return { kind: kind, session: enrichSession(relevant, subjects, slots), minutesLeft: minutesLeft, punchBy: punchBy, label: label };
  }

  function displayStateFor(session, todayKeyStr, now) {
    if (["present", "absent", "late", "cancelled", "excused"].includes(session.status)) return session.status;
    if (session.date > todayKeyStr) return "upcoming";
    if (session.date === todayKeyStr) {
      const nowSec = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
      const startSec = Dates.minutes(session.start) * 60;
      const endSec = Dates.minutes(session.end) * 60;
      if (nowSec < startSec) return "upcoming";
      if (nowSec <= endSec) return "ongoing";
    }
    return "unmarked";
  }

  function buildAttendanceModel(academic, opts) {
    const o = opts || {};
    const policy = (academic && academic.policy) || {};
    const sessions = (academic && academic.sessions) || [];
    const from = o.fromKey || (academic && Dates.isValidKey(academic.term && academic.term.endsOn) ? Dates.addDays(o.todayKey || Dates.todayKey(), 1) : null);
    const cards = ((academic && academic.subjects) || []).map(subject => {
      const counts = Attendance.subjectCounts(subject, sessions, policy);
      const rem = remainingForSubject(academic, subject.id, from);
      const thresholdPct = Attendance.effectiveThreshold(subject, policy);
      const proj = Attendance.projectSubject({
        counts: counts,
        futurePeriods: rem.known ? rem.count : undefined,
        thresholdPct: thresholdPct,
        safetyBuffer: policy.safetyBuffer
      });
      const last4 = sessions
        .filter(s => s.subjectId === subject.id)
        .slice().sort((a, b) => ((b.date + b.start) < (a.date + a.start) ? -1 : 1))
        .slice(0, 4)
        .map(s => s.status);
      return {
        subjectId: subject.id, name: subject.name, code: subject.code || "", color: subject.color || "",
        held: counts.held, attended: counts.attended, pct: counts.pct, displayPct: counts.displayPct,
        status: proj.status, verdict: verdictFor(proj),
        marginNowRaw: proj.marginNowRaw, needNow: proj.needNow,
        remaining: rem.count, remainingKnown: rem.known, canSkipRemaining: proj.canSkipRemaining,
        maxPossiblePct: proj.maxPossiblePct, thresholdPct: thresholdPct, last4: last4
      };
    });
    cards.sort((a, b) => {
      const r = (STATUS_RANK[a.status] - STATUS_RANK[b.status]);
      if (r !== 0) return r;
      const pa = a.displayPct === null ? 999 : a.displayPct, pb = b.displayPct === null ? 999 : b.displayPct;
      return pa - pb;
    });
    let overall = null;
    if (policy.scope === "overall" || policy.scope === "both") {
      const combined = Attendance.combineCounts(cards.map(c => ({ held: c.held, attended: c.attended })));
      const totalRem = cards.reduce((sum, c) => sum + (c.remainingKnown ? c.remaining : 0), 0);
      const allKnown = cards.every(c => c.remainingKnown);
      const proj = Attendance.projectSubject({
        counts: combined, futurePeriods: allKnown ? totalRem : undefined,
        thresholdPct: policy.thresholdPct, safetyBuffer: policy.safetyBuffer
      });
      overall = {
        held: combined.held, attended: combined.attended, pct: combined.pct,
        displayPct: Attendance.displayPct(combined.pct, policy.thresholdPct),
        status: proj.status, verdict: verdictFor(proj), thresholdPct: proj.thresholdPct
      };
    }
    return {
      cards: cards, overall: overall,
      totals: {
        unmarked: sessions.filter(s => s.status === "unmarked").length,
        late: sessions.filter(s => s.status === "late").length
      },
      policy: policy
    };
  }

  function dueInfo(task, now) {
    const dueDay = task.dueAt ? Dates.todayKey(new Date(task.dueAt)) : null;
    const today = Dates.todayKey(now);
    let urgency = "normal", label = "";
    if (!task.dueAt) return { dueDay: null, urgency: urgency, label: "No due date" };
    const diffMs = task.dueAt - now.getTime();
    const mins = Math.round(Math.abs(diffMs) / 60000);
    const timeStr = pad2(new Date(task.dueAt).getHours()) + ":" + pad2(new Date(task.dueAt).getMinutes());
    if (diffMs < 0) {
      urgency = "overdue";
      if (mins < 60) label = "due " + mins + " min ago";
      else if (mins < 60 * 24) label = "due " + Math.floor(mins / 60) + " h ago";
      else { const d = Math.floor(mins / (60 * 24)); label = d + (d === 1 ? " day overdue" : " days overdue"); }
    } else if (dueDay === today) {
      urgency = "soon";
      label = "due today " + timeStr;
    } else if (dueDay === Dates.addDays(today, 1)) {
      urgency = "soon";
      label = "tomorrow " + timeStr;
    } else if (dueDay <= Dates.addDays(today, 3)) {
      urgency = "soon";
      label = "in " + Math.ceil(diffMs / 86400000) + " days";
    } else if (dueDay <= Dates.addDays(today, 7)) {
      label = "in " + Math.ceil(diffMs / 86400000) + " days";
    } else {
      const d = new Date(task.dueAt);
      label = d.getDate() + " " + ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][d.getMonth()];
    }
    return { dueDay: dueDay, urgency: urgency, label: label };
  }

  function enrichTask(t, subjects, now) {
    const subject = t.subjectId ? subjects.get(t.subjectId) || null : null;
    const info = dueInfo(t, now);
    return {
      ...t,
      subjectName: subject ? subject.name : "No subject",
      subjectColor: subject ? (subject.color || "") : "",
      kind: KIND_LIST.includes(t.kind) ? t.kind : "other",
      dueLabel: info.label, urgency: info.urgency, dueDay: info.dueDay
    };
  }

  function buildDeadlinesModel(tasks, academic, opts) {
    const now = (opts && opts.now) || new Date();
    const today = Dates.todayKey(now);
    const subjects = subjectMap(academic);
    const soonEnd = Dates.addDays(today, 3), weekEnd = Dates.addDays(today, 7);
    const groups = { overdue: [], today: [], soon: [], week: [], later: [], nodate: [], done: [] };
    for (const raw of (Array.isArray(tasks) ? tasks : [])) {
      const t = enrichTask(raw, subjects, now);
      if (t.done) {
        if (t.completedAt && t.completedAt >= now.getTime() - 7 * 86400000) groups.done.push(t);
        continue;
      }
      if (!t.dueAt) groups.nodate.push(t);
      else if (t.dueDay < today) groups.overdue.push(t);
      else if (t.dueDay === today) groups.today.push(t);
      else if (t.dueDay <= soonEnd) groups.soon.push(t);
      else if (t.dueDay <= weekEnd) groups.week.push(t);
      else groups.later.push(t);
    }
    const byDue = (a, b) => (a.dueAt || 0) - (b.dueAt || 0);
    groups.overdue.sort(byDue); groups.today.sort(byDue); groups.soon.sort(byDue);
    groups.week.sort(byDue); groups.later.sort(byDue); groups.nodate.sort(byDue);
    groups.done.sort((a, b) => (b.completedAt || 0) - (a.completedAt || 0));
    groups.done = groups.done.slice(0, 10);

    const exams = (Array.isArray(tasks) ? tasks : [])
      .filter(t => !t.done && t.dueAt && (t.kind === "test" || t.kind === "exam") && t.dueAt >= now.getTime())
      .slice().sort(byDue).slice(0, 3)
      .map(t => {
        const e = enrichTask(t, subjects, now);
        return {
          id: t.id, title: t.title, subjectName: e.subjectName, subjectColor: e.subjectColor,
          daysLeft: Math.max(0, Math.ceil((t.dueAt - now.getTime()) / 86400000)),
          dueLabel: e.dueLabel
        };
      });

    const dueSoon = []
      .concat(groups.overdue, groups.today, groups.soon, groups.week)
      .slice().sort(byDue).slice(0, 3);
    return { groups: groups, exams: exams, dueSoon: dueSoon };
  }

  function buildTimetableModel(academic, weekday) {
    const subjects = subjectMap(academic);
    const slots = ((academic && academic.slots) || [])
      .filter(s => s.weekday === weekday)
      .slice().sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : (a.id < b.id ? -1 : 1)))
      .map(s => {
        const subject = subjects.get(s.subjectId) || null;
        return {
          ...s,
          subjectName: subject ? subject.name : "Unknown subject",
          subjectColor: subject ? (subject.color || "") : ""
        };
      });
    return {
      weekday: weekday,
      weekdayLabel: WEEKDAY_LABELS[weekday] || "",
      slots: slots,
      subjects: ((academic && academic.subjects) || []).map(s => ({ id: s.id, name: s.name, code: s.code || "", color: s.color || "" })),
      holidays: (academic && academic.holidays || []).slice().sort((a, b) => (a.date < b.date ? -1 : 1)),
      term: (academic && academic.term) || {},
      policy: (academic && academic.policy) || {}
    };
  }

  function buildTodayModel(academic, tasks, opts) {
    const now = (opts && opts.now) || new Date();
    const today = Dates.todayKey(now);
    const subjects = subjectMap(academic), slots = slotMap(academic);
    const allSessions = (academic && academic.sessions) || [];
    const todays = allSessions
      .filter(s => s.date === today && !s.preview)
      .slice().sort((a, b) => (a.start < b.start ? -1 : 1))
      .map(s => ({ ...enrichSession(s, subjects, slots), displayState: displayStateFor(s, today, now) }));

    const unmarkedByDate = new Map();
    for (const s of allSessions) {
      if (s.status === "unmarked" && s.date < today) {
        if (!unmarkedByDate.has(s.date)) unmarkedByDate.set(s.date, []);
        unmarkedByDate.get(s.date).push(s.id);
      }
    }
    const catchUp = [...unmarkedByDate.entries()]
      .map(([date, ids]) => ({ date: date, count: ids.length, sessionIds: ids }))
      .sort((a, b) => (a.date < b.date ? 1 : -1));

    let nextDate = null;
    if (!todays.length && Timetable && academic && academic.term) {
      const occ = Timetable.expandOccurrences(
        academic.slots || [], academic.term, academic.holidays || [],
        Dates.addDays(today, 1), Dates.addDays(today, 14));
      if (occ.length) {
        const o = occ[0];
        const subj = subjects.get(o.subjectId);
        nextDate = { date: o.date, start: o.start, subjectName: subj ? subj.name : "Unknown subject" };
      }
    }

    const att = buildAttendanceModel(academic, { todayKey: today });
    const riskList = att.cards
      .filter(c => ["unreachable", "below", "edge"].includes(c.status))
      .map(c => ({ subjectId: c.subjectId, name: c.name, displayPct: c.displayPct, status: c.status, verdict: c.verdict }));

    const deadlines = buildDeadlinesModel(tasks, academic, { now: now });

    return {
      today: today,
      sessions: todays,
      punch: punchFor(academic, now),
      latePending: att.totals.late,
      catchUp: catchUp,
      riskList: riskList,
      dueSoon: deadlines.dueSoon,
      nextDate: nextDate,
      setupDone: !!(academic && academic.meta && academic.meta.setupDone),
      hasSubjects: !!((academic && academic.subjects) || []).length
    };
  }

  function buildSubjectLogModel(academic, subjectId) {
    const subjects = subjectMap(academic), slots = slotMap(academic);
    const subject = subjects.get(subjectId) || null;
    if (!subject) return null;
    const policy = academic.policy || {};
    const sessions = (academic.sessions || [])
      .filter(s => s.subjectId === subjectId)
      .slice().sort((a, b) => ((b.date + b.start) < (a.date + a.start) ? -1 : 1))
      .map(s => enrichSession(s, subjects, slots));
    const counts = Attendance.subjectCounts(subject, academic.sessions || [], policy);
    const rem = remainingForSubject(academic, subjectId, null);
    const proj = Attendance.projectSubject({
      counts: counts, futurePeriods: rem.known ? rem.count : undefined,
      thresholdPct: Attendance.effectiveThreshold(subject, policy), safetyBuffer: policy.safetyBuffer
    });
    return { subject: subject, sessions: sessions, counts: counts, proj: proj, verdict: verdictFor(proj) };
  }

  const AtlasStudentModel = {
    KIND_LIST, WEEKDAY_LABELS,
    buildTodayModel, buildAttendanceModel, buildSubjectLogModel,
    buildTimetableModel, buildDeadlinesModel, punchFor, verdictFor
  };
  if (typeof module !== "undefined" && module.exports) module.exports = AtlasStudentModel;
  else root.AtlasStudentModel = AtlasStudentModel;
})(typeof window !== "undefined" ? window : globalThis);
