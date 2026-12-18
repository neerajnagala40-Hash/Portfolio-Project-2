import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  isValidISODate, daysInMonth, todayISO, monthOf, addMonths, monthsBetween, lastMonths,
  dateInMonth, formatDisplayDate, formatMonthLabel
} from '../public/js/utils/dates.js';

test('knows real calendar dates, including leap years', function () {
  assert.equal(isValidISODate('2026-12-18'), true);
  assert.equal(isValidISODate('2028-02-29'), true);
  assert.equal(isValidISODate('2027-02-29'), false);
  assert.equal(isValidISODate('2026-04-31'), false);
  assert.equal(isValidISODate('2026-13-01'), false);
  assert.equal(isValidISODate('2026-1-5'), false);
  assert.equal(isValidISODate(20261218), false);
});

test('days in month', function () {
  assert.equal(daysInMonth(2027, 2), 28);
  assert.equal(daysInMonth(2028, 2), 29);
  assert.equal(daysInMonth(2026, 12), 31);
});

test('today uses the local calendar day', function () {
  assert.equal(todayISO(new Date(2026, 0, 5, 23, 59)), '2026-01-05');
});

test('month arithmetic crosses year boundaries', function () {
  assert.equal(monthOf('2026-12-18'), '2026-12');
  assert.equal(addMonths('2026-12', 1), '2027-01');
  assert.equal(addMonths('2026-01', -1), '2025-12');
  assert.equal(addMonths('2026-03', -14), '2025-01');
  assert.deepEqual(monthsBetween('2026-11', '2027-02'), ['2026-11', '2026-12', '2027-01', '2027-02']);
  assert.deepEqual(monthsBetween('2027-01', '2026-12'), []);
  assert.deepEqual(lastMonths('2027-01', 3), ['2026-11', '2026-12', '2027-01']);
});

test('dateInMonth clamps the day to the month length', function () {
  assert.equal(dateInMonth('2027-02', 31), '2027-02-28');
  assert.equal(dateInMonth('2028-02', 30), '2028-02-29');
  assert.equal(dateInMonth('2027-04', 31), '2027-04-30');
  assert.equal(dateInMonth('2027-05', 5), '2027-05-05');
});

test('display formats keep the same calendar day', function () {
  assert.equal(formatDisplayDate('2026-12-01'), '1 Dec 2026');
  assert.equal(formatMonthLabel('2026-12'), 'December 2026');
});
