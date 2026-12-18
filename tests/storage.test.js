import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createStorage, createMemoryBackend, STORAGE_KEY, CORRUPT_BACKUP_KEY,
  StorageFullError, StorageUnavailableError, CorruptDataError
} from '../public/js/services/storage.js';
import { validateSavedData, SCHEMA_VERSION } from '../public/js/state/schema.js';
import { AppState } from '../public/js/state/AppState.js';
import { makeTransaction, makeBudget } from './helpers.js';

test('first visit is "empty"', function () {
  assert.equal(createStorage(createMemoryBackend()).load().status, 'empty');
});

test('save then load gives back the same data, with a version', function () {
  const backend = createMemoryBackend();
  const storage = createStorage(backend);
  const state = new AppState({ transactions: [makeTransaction()], budgets: [makeBudget()], settings: { currency: 'EUR' } });
  storage.save(state.toJSON());
  assert.equal(JSON.parse(backend.getItem(STORAGE_KEY)).version, SCHEMA_VERSION);

  const result = storage.load();
  assert.equal(result.status, 'ok');
  assert.deepEqual(new AppState(result.data).toJSON(), state.toJSON());
});

test('corrupt data is moved aside, not deleted', function () {
  const backend = createMemoryBackend({ [STORAGE_KEY]: '{not json' });
  const result = createStorage(backend).load();
  assert.equal(result.status, 'corrupt');
  assert.ok(result.error instanceof CorruptDataError);
  assert.equal(backend.getItem(CORRUPT_BACKUP_KEY), '{not json');
  assert.equal(backend.getItem(STORAGE_KEY), null);
});

test('valid JSON with bad records is also treated as corrupt', function () {
  const bad = JSON.stringify({ version: 1, transactions: [makeTransaction({ amount: -5 })], budgets: [] });
  const result = createStorage(createMemoryBackend({ [STORAGE_KEY]: bad })).load();
  assert.equal(result.status, 'corrupt');
  assert.match(result.error.message, /Transaction 1/);
});

test('a full storage throws StorageFullError', function () {
  const backend = createMemoryBackend();
  backend.setItem = function () { throw new DOMException('full', 'QuotaExceededError'); };
  assert.throws(function () { createStorage(backend).save({ transactions: [], budgets: [] }); }, StorageFullError);
});

test('blocked storage: load reports it, save throws', function () {
  const blocked = {
    getItem: function () { throw new DOMException('denied', 'SecurityError'); },
    setItem: function () { throw new DOMException('denied', 'SecurityError'); },
    removeItem: function () {}
  };
  assert.equal(createStorage(blocked).load().status, 'unavailable');
  assert.throws(function () { createStorage(blocked).save({}); }, StorageUnavailableError);
  assert.equal(createStorage(null).load().status, 'unavailable');
});

test('schema check: rejects newer versions, missing lists and duplicate ids', function () {
  assert.match(validateSavedData({ version: 99, transactions: [], budgets: [] }).errors[0], /newer version/);
  assert.match(validateSavedData({ transactions: [], budgets: [] }).errors[0], /version/);
  assert.match(validateSavedData([]).errors[0], /JSON object/);
  assert.equal(validateSavedData({ version: 1, budgets: [] }).ok, false);
  const dup = validateSavedData({ version: 1, transactions: [makeTransaction(), makeTransaction()], budgets: [] });
  assert.match(dup.errors[0], /same id/);
});

test('schema check: lists at most 5 problems but counts them all', function () {
  const many = Array.from({ length: 8 }, function bad(_, i) { return makeTransaction({ id: `t${i}`, amount: 0 }); });
  const result = validateSavedData({ version: 1, transactions: many, budgets: [] });
  assert.equal(result.errors.length, 5);
  assert.equal(result.errorCount, 8);
});

test('schema check: drops unknown fields', function () {
  const extra = Object.assign(makeTransaction(), { hacked: true });
  const result = validateSavedData({ version: 1, transactions: [extra], budgets: [], settings: { currency: 'USD', theme: 'x' } });
  assert.equal(result.ok, true);
  assert.equal('hacked' in result.data.transactions[0], false);
  assert.deepEqual(result.data.settings, { currency: 'USD' });
});
