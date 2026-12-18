// Date helpers. Pure functions, tested with node:test.
//
// Why dates are strings ("2026-12-18") and not Date objects:
// 1. A Date is a moment in time, so "18 Dec" can become "17 Dec" when converted
//    between time zones. A transaction happens on a calendar day, not a moment.
// 2. ISO strings sort correctly as plain text ("2026-02-01" < "2026-11-30"),
//    so comparisons and the binary search need no conversion at all.

export const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
export const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

function pad(number) {
  return String(number).padStart(2, '0');
}

// month is 1–12. Day 0 of the next month is the last day of this one.
export function daysInMonth(year, month) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

// The regex checks the shape; this also checks the day exists (no 2026-02-30).
export function isValidISODate(text) {
  if (typeof text !== 'string' || !DATE_PATTERN.test(text)) {
    return false;
  }
  const [year, month, day] = text.split('-').map(Number);
  return year >= 1900 && month >= 1 && month <= 12 && day >= 1 && day <= daysInMonth(year, month);
}

// Today's date in the user's own time zone (local, not UTC: at 1 a.m. in
// India, UTC is still "yesterday").
export function todayISO(now = new Date()) {
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function monthOf(isoDate) {
  return isoDate.slice(0, 7);
}

export function addMonths(monthKey, count) {
  const [year, month] = monthKey.split('-').map(Number);
  const index = year * 12 + (month - 1) + count;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

// Every month from start to end, inclusive: ("2026-11", "2027-01") → 3 months.
export function monthsBetween(startKey, endKey) {
  const months = [];
  for (let key = startKey; key <= endKey; key = addMonths(key, 1)) {
    months.push(key);
  }
  return months;
}

// The last `count` months ending with endKey, oldest first.
export function lastMonths(endKey, count) {
  return monthsBetween(addMonths(endKey, -(count - 1)), endKey);
}

// A date in the given month on the given day, clamped to the month's length:
// day 31 in February 2027 → "2027-02-28". Used by recurring entries.
export function dateInMonth(monthKey, day) {
  const [year, month] = monthKey.split('-').map(Number);
  return `${monthKey}-${pad(Math.min(day, daysInMonth(year, month)))}`;
}

const displayDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });
const displayMonth = new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' });
const shortMonth = new Intl.DateTimeFormat('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' });

// Why timeZone UTC: the string is turned into midnight UTC, so formatting in
// UTC gives back exactly the same calendar day everywhere in the world.
function toUTCDate(isoDate) {
  const [year, month, day] = isoDate.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day || 1));
}

export function formatDisplayDate(isoDate) {
  return displayDate.format(toUTCDate(isoDate));
}

export function formatMonthLabel(monthKey) {
  return displayMonth.format(toUTCDate(`${monthKey}-01`));
}

export function formatShortMonth(monthKey) {
  return shortMonth.format(toUTCDate(`${monthKey}-01`));
}
