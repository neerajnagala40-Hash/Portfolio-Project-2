import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildSampleData } from '../public/js/services/sampleData.js';
import { validateSavedData } from '../public/js/state/schema.js';
import { AppState } from '../public/js/state/AppState.js';

test('sample data passes the same validation as an imported file', function () {
  const result = validateSavedData(Object.assign({ version: 1 }, buildSampleData('2026-12-18')));
  assert.deepEqual(result.errors, []);
  assert.equal(result.ok, true);
});

test('sample data is deterministic and never in the future', function () {
  const first = buildSampleData('2027-03-02');
  assert.deepEqual(buildSampleData('2027-03-02'), first);
  assert.ok(first.transactions.every(function notFuture(t) { return t.date <= '2027-03-02'; }));
  assert.ok(first.transactions.length > 60);
});

test('sample data covers three months and has recurring templates', function () {
  const data = buildSampleData('2026-12-18');
  const months = new Set(data.transactions.map(function month(t) { return t.date.slice(0, 7); }));
  assert.deepEqual(Array.from(months).sort(), ['2026-10', '2026-11', '2026-12']);
  assert.equal(data.transactions.filter(function isTemplate(t) { return t.recurring; }).length, 3);
  assert.doesNotThrow(function () { return new AppState(data); });
});
