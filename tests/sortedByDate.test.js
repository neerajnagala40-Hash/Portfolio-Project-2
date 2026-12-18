import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lowerBound, upperBound, insertSorted, indexOfRecord, rangeByDate } from '../public/js/dsa/sortedByDate.js';

function items(...dates) {
  return dates.map(function toItem(date, index) { return { id: `i${index}`, date }; });
}

test('lower and upper bound', function () {
  const list = items('2026-01-01', '2026-01-05', '2026-01-05', '2026-01-09');
  assert.equal(lowerBound(list, '2026-01-05'), 1);
  assert.equal(upperBound(list, '2026-01-05'), 3);
  assert.equal(lowerBound(list, '2025-12-31'), 0);
  assert.equal(lowerBound(list, '2027-01-01'), 4);
  assert.equal(lowerBound([], '2026-01-01'), 0);
});

test('insertSorted keeps date order and puts same-day items last', function () {
  const list = items('2026-01-01', '2026-01-05', '2026-01-09');
  insertSorted(list, { id: 'new', date: '2026-01-05' });
  insertSorted(list, { id: 'first', date: '2025-12-01' });
  insertSorted(list, { id: 'last', date: '2026-02-01' });
  assert.deepEqual(list.map(function id(x) { return x.id; }), ['first', 'i0', 'i1', 'new', 'i2', 'last']);
});

test('insertSorted produces the same order as sorting', function () {
  const list = [];
  const dates = ['2026-05-02', '2026-01-30', '2026-12-31', '2026-01-30', '2025-07-07', '2026-05-01'];
  dates.forEach(function add(date, index) { insertSorted(list, { id: String(index), date }); });
  assert.deepEqual(list.map(function d(x) { return x.date; }), dates.slice().sort());
});

test('indexOfRecord finds by id within a date', function () {
  const list = items('2026-01-01', '2026-01-05', '2026-01-05', '2026-01-09');
  assert.equal(indexOfRecord(list, { id: 'i2', date: '2026-01-05' }), 2);
  assert.equal(indexOfRecord(list, { id: 'i2', date: '2026-01-06' }), -1);
  assert.equal(indexOfRecord(list, { id: 'zz', date: '2026-01-05' }), -1);
});

test('rangeByDate is inclusive at both ends and allows open ends', function () {
  const list = items('2026-01-01', '2026-01-05', '2026-01-05', '2026-01-09', '2026-02-01');
  assert.deepEqual(rangeByDate(list, '2026-01-05', '2026-01-09').map(function id(x) { return x.id; }), ['i1', 'i2', 'i3']);
  assert.equal(rangeByDate(list, null, '2026-01-04').length, 1);
  assert.equal(rangeByDate(list, '2026-01-06', '').length, 2);
  assert.equal(rangeByDate(list, '2026-03-01', null).length, 0);
  assert.equal(rangeByDate(list, '2026-02-01', '2026-01-01').length, 0);
});
