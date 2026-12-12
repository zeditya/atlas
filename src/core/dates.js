/* Atlas core: date keys. DOM-free, unit-tested (tests/dates.test.js).
   Dates are "YYYY-MM-DD" strings; weekday numbering is Mon=0..Sun=6.
   All arithmetic anchors at UTC noon so DST can never shift the day. */
(function (root) {
  'use strict';

  function pad2(n) { return String(n).padStart(2, "0"); }

  function isValidKey(str) {
    if (typeof str !== "string") return false;
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
    if (!m) return false;
    const y = +m[1], mo = +m[2], d = +m[3];
    if (mo < 1 || mo > 12 || d < 1 || d > 31) return false;
    const dt = new Date(Date.UTC(y, mo - 1, d, 12));
    return dt.getUTCFullYear() === y && dt.getUTCMonth() === mo - 1 && dt.getUTCDate() === d;
  }

  function parseKey(str) {
    if (!isValidKey(str)) return null;
    const p = str.split("-");
    return { year: +p[0], month: +p[1], day: +p[2] };
  }

  function fmtKey(date) {
    if (!(date instanceof Date) || isNaN(date.getTime())) return null;
    return date.getFullYear() + "-" + pad2(date.getMonth() + 1) + "-" + pad2(date.getDate());
  }

  function todayKey(now) { return fmtKey(now || new Date()); }

  function utcNoon(key) {
    const p = parseKey(key);
    return p ? new Date(Date.UTC(p.year, p.month - 1, p.day, 12)) : null;
  }

  function keyFromUTCDate(dt) {
    return dt.getUTCFullYear() + "-" + pad2(dt.getUTCMonth() + 1) + "-" + pad2(dt.getUTCDate());
  }

  function addDays(key, n) {
    const dt = utcNoon(key);
    if (!dt || !isFinite(n)) return null;
    dt.setUTCDate(dt.getUTCDate() + Math.trunc(n));
    return keyFromUTCDate(dt);
  }

  function weekdayMon0(key) {
    const dt = utcNoon(key);
    if (!dt) return null;
    return (dt.getUTCDay() + 6) % 7; /* Mon=0 .. Sun=6 */
  }

  function eachDay(fromKey, toKey) {
    if (!isValidKey(fromKey) || !isValidKey(toKey) || fromKey > toKey) return [];
    const out = [];
    let cur = fromKey, guard = 0;
    while (cur <= toKey && guard++ < 20000) { out.push(cur); cur = addDays(cur, 1); }
    return out;
  }

  function isValidTime(str) {
    return typeof str === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(str);
  }

  function minutes(str) {
    if (!isValidTime(str)) return null;
    const p = str.split(":");
    return (+p[0]) * 60 + (+p[1]);
  }

  function cmpKey(a, b) {
    if (a === b) return 0;
    if (!isValidKey(a)) return 1;
    if (!isValidKey(b)) return -1;
    return a < b ? -1 : 1;
  }

  const AtlasDates = { parseKey, fmtKey, todayKey, addDays, weekdayMon0, eachDay, minutes, isValidKey, isValidTime, cmpKey };
  if (typeof module !== "undefined" && module.exports) module.exports = AtlasDates;
  else root.AtlasDates = AtlasDates;
})(typeof window !== "undefined" ? window : globalThis);
