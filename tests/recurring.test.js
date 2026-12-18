import { test } from 'node:test';
import assert from 'node:assert/strict';
import { generateRecurring } from '../public/js/services/recurring.js';
import { makeTransaction } from './helpers.js';

const rent = makeTransaction({ id: 'rent', category: 'Rent', amount: 1500000, date: '2026-10-31', recurring: true, note: 'Flat' });

function dates(result) {
  return result.items.map(function d(t) { return t.date; });
}

test('catches up every missed month, clamping the 31st to short months', function () {
  const result = generateRecurring([rent], {}, '2027-03-31');
  assert.deepEqual(dates(result), ['2026-11-30', '2026-12-31', '2027-01-31', '2027-02-28', '2027-03-31']);
  assert.equal(result.items[0].id, 'rent-2026-11');
  assert.equal(result.items[0].templateId, 'rent');
  assert.equal(result.items[0].recurring, false);
  assert.equal(result.items[0].note, 'Flat');
  assert.equal(result.log.rent, '2027-03');
});

test('does not add this month before its day has arrived', function () {
  const result = generateRecurring([rent], {}, '2027-01-30');
  assert.deepEqual(dates(result), ['2026-11-30', '2026-12-31']);
  assert.equal(result.log.rent, '2026-12');
  // Next day: January's entry appears.
  const later = generateRecurring([rent].concat(result.items), result.log, '2027-01-31');
  assert.deepEqual(dates(later), ['2027-01-31']);
});

test('running twice never duplicates', function () {
  const first = generateRecurring([rent], {}, '2027-01-31');
  const second = generateRecurring([rent].concat(first.items), first.log, '2027-01-31');
  assert.equal(second.items.length, 0);
  assert.equal(second.changed, false);
});

test('a predictable id also prevents duplicates when the log is missing', function () {
  const existing = makeTransaction({ id: 'rent-2026-11', date: '2026-11-30', templateId: 'rent' });
  const result = generateRecurring([rent, existing], {}, '2026-12-31');
  assert.deepEqual(dates(result), ['2026-12-31']);
});

test('a deleted copy is not re-created', function () {
  const first = generateRecurring([rent], {}, '2026-12-31');
  // The user deletes November's copy; only the template and December remain.
  const remaining = [rent, first.items[1]];
  const again = generateRecurring(remaining, first.log, '2026-12-31');
  assert.equal(again.items.length, 0);
});

test('non-recurring entries and generated copies are not templates', function () {
  const plain = makeTransaction({ id: 'p', date: '2026-01-01' });
  const copy = makeTransaction({ id: 'c', date: '2026-01-01', recurring: true, templateId: 'x' });
  assert.equal(generateRecurring([plain, copy], {}, '2026-12-31').items.length, 0);
});

test('a template from this month generates nothing yet', function () {
  assert.equal(generateRecurring([rent], {}, '2026-10-31').items.length, 0);
});

test('edits to the template apply to future copies only', function () {
  const first = generateRecurring([rent], {}, '2026-11-30');
  const edited = Object.assign({}, rent, { amount: 1600000 });
  const next = generateRecurring([edited].concat(first.items), first.log, '2026-12-31');
  assert.equal(first.items[0].amount, 1500000);
  assert.equal(next.items[0].amount, 1600000);
});
