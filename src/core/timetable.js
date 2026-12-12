/* Atlas core: timetable expansion + session materialization.
   DOM-free, unit-tested (tests/timetable.test.js). Every class counts once
   (periods always 1); slot type is display-only and never affects counting.
   Past sessions are materialized records and are never recomputed. */
(function (root) {
  'use strict';
  const Dates = (typeof require === "function") ? require("./dates.js") : root.AtlasDates;

  function slotsActiveOn(slots, dateKey) {
    if (!Dates.isValidKey(dateKey) || !Array.isArray(slots)) return [];
    const wd = Dates.weekdayMon0(dateKey);
    return slots
      .filter(s => s && s.weekday === wd
        && (s.validFrom === null || s.validFrom === undefined || s.validFrom <= dateKey)
        && (s.validTo === null || s.validTo === undefined || dateKey <= s.validTo))
      .slice()
      .sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : (a.id < b.id ? -1 : 1)));
  }

  function isHoliday(holidays, dateKey) {
    if (!Array.isArray(holidays)) return false;
    return holidays.some(h => h === dateKey || (h && h.date === dateKey));
  }

  function isWithinTerm(term, dateKey) {
    if (!term || !Dates.isValidKey(dateKey)) return false;
    if (term.startsOn && dateKey < term.startsOn) return false;
    if (term.endsOn && dateKey > term.endsOn) return false;
    return true;
  }

  function expandOccurrences(slots, term, holidays, fromKey, toKey) {
    if (!Dates.isValidKey(fromKey) || !Dates.isValidKey(toKey)) return [];
    const out = [];
    for (const date of Dates.eachDay(fromKey, toKey)) {
      if (isHoliday(holidays, date)) continue;
      if (!isWithinTerm(term, date)) continue;
      for (const s of slotsActiveOn(slots, date)) {
        out.push({ date: date, slotId: s.id, subjectId: s.subjectId, start: s.start, end: s.end, periods: 1, type: s.type || "lecture" });
      }
    }
    out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.start < b.start ? -1 : a.start > b.start ? 1 : 0)));
    return out;
  }

  /* Creates missing unmarked sessions from max(materializedThrough+1,
     trackingStartsOn) through throughKey. Never into the future beyond
     throughKey, never before trackingStartsOn, never overwrites an existing
     session (deterministic ids date_slotId make it idempotent across devices).
     Returns a new academic object plus {added, changed}. */
  function materialize(academic, throughKey) {
    if (!academic || !Dates.isValidKey(throughKey)) return { academic: academic, added: 0, changed: false };
    const clone = JSON.parse(JSON.stringify(academic));
    clone.sessions = Array.isArray(clone.sessions) ? clone.sessions : [];
    clone.slots = Array.isArray(clone.slots) ? clone.slots : [];
    clone.holidays = Array.isArray(clone.holidays) ? clone.holidays : [];
    clone.meta = clone.meta && typeof clone.meta === "object" ? clone.meta : {};
    clone.term = clone.term && typeof clone.term === "object" ? clone.term : {};

    const prevThrough = Dates.isValidKey(clone.meta.materializedThrough) ? clone.meta.materializedThrough : null;
    const tracking = Dates.isValidKey(clone.term.trackingStartsOn) ? clone.term.trackingStartsOn : null;

    let from = tracking;
    if (prevThrough && (!from || prevThrough >= from)) from = Dates.addDays(prevThrough, 1);
    if (!from || from > throughKey) return { academic: clone, added: 0, changed: false };

    const existing = new Set(clone.sessions.map(s => s.id));
    const occurrences = expandOccurrences(clone.slots, clone.term, clone.holidays, from, throughKey);
    let added = 0;
    for (const o of occurrences) {
      const id = o.date + "_" + o.slotId;
      if (existing.has(id)) continue;
      existing.add(id);
      clone.sessions.push({
        id: id, subjectId: o.subjectId, slotId: o.slotId, date: o.date,
        start: o.start, end: o.end, periods: 1, status: "unmarked",
        reason: null, note: "", markedAt: null, isExtra: false, updatedAt: 0
      });
      added++;
    }
    clone.meta.materializedThrough = throughKey;
    return { academic: clone, added: added, changed: added > 0 || prevThrough !== throughKey };
  }

  /* Sessions for one day: materialized ones, plus a preview built from slots
     for days beyond materializedThrough (preview objects carry preview:true
     and must not be fed into attendance counts). */
  function todaySessions(academic, dateKey) {
    if (!academic || !Dates.isValidKey(dateKey)) return [];
    const byStart = (a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0);
    const materialized = (Array.isArray(academic.sessions) ? academic.sessions : [])
      .filter(s => s && s.date === dateKey).slice().sort(byStart);
    const through = academic.meta && Dates.isValidKey(academic.meta.materializedThrough) ? academic.meta.materializedThrough : null;
    if (through && dateKey <= through) return materialized;
    if (academic.term && Dates.isValidKey(academic.term.trackingStartsOn) && dateKey < academic.term.trackingStartsOn) return materialized;
    const have = new Set(materialized.map(s => s.id));
    const preview = expandOccurrences(academic.slots || [], academic.term || {}, academic.holidays || [], dateKey, dateKey)
      .filter(o => !have.has(o.date + "_" + o.slotId))
      .map(o => ({
        id: o.date + "_" + o.slotId, subjectId: o.subjectId, slotId: o.slotId, date: o.date,
        start: o.start, end: o.end, periods: 1, status: "unmarked", reason: null,
        note: "", markedAt: null, isExtra: false, updatedAt: 0, preview: true
      }));
    return materialized.concat(preview).sort(byStart);
  }

  const AtlasTimetable = { slotsActiveOn, isHoliday, isWithinTerm, expandOccurrences, materialize, todaySessions };
  if (typeof module !== "undefined" && module.exports) module.exports = AtlasTimetable;
  else root.AtlasTimetable = AtlasTimetable;
})(typeof window !== "undefined" ? window : globalThis);
