import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildBackup, backupFileName, parseBackup } from '../public/js/services/importExport.js';
import { AppState } from '../public/js/state/AppState.js';
import { buildSampleData } from '../public/js/services/sampleData.js';
import { makeTransaction } from './helpers.js';

test('export then import gives back identical data', function () {
  const state = new AppState(buildSampleData('2026-12-18'));
  const text = JSON.stringify(buildBackup(state, new Date('2026-12-18T10:00:00Z')));
  const result = parseBackup(text);
  assert.equal(result.ok, true);
  assert.equal(result.exportedAt, '2026-12-18T10:00:00.000Z');
  assert.deepEqual(new AppState(result.data).toJSON(), state.toJSON());
});

test('backup file name uses the date', function () {
  assert.equal(backupFileName('2026-12-18'), 'ledgerly-backup-2026-12-18.json');
});

test('not JSON is rejected with a clear message', function () {
  const result = parseBackup('hello');
  assert.equal(result.ok, false);
  assert.match(result.errors[0], /valid JSON/);
});

test('a file with any bad record is rejected whole, listing the problems', function () {
  const file = {
    version: 1,
    transactions: [
      makeTransaction({ id: 'ok' }),
      makeTransaction({ id: 'bad1', amount: '250' }),
      makeTransaction({ id: 'bad2', date: '2026-02-30' }),
      makeTransaction({ id: 'bad3', note: '<img src=x onerror=alert(1)>' })
    ],
    budgets: []
  };
  const result = parseBackup(JSON.stringify(file));
  assert.equal(result.ok, false);
  assert.equal(result.data, null);
  assert.equal(result.errorCount, 3);
  assert.match(result.errors[0], /Transaction 2 .*amount/);
  assert.match(result.errors[1], /Transaction 3 .*date/);
  assert.match(result.errors[2], /Transaction 4 .*note/);
});

test('other apps\u2019 JSON is rejected', function () {
  assert.equal(parseBackup('{"name":"something else"}').ok, false);
  assert.equal(parseBackup('[1,2,3]').ok, false);
  assert.equal(parseBackup('null').ok, false);
});
