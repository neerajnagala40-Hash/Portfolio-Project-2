import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseRoute } from '../public/js/router.js';

test('empty hashes mean "go to the default route"', function () {
  for (const hash of ['', '#', '#/', undefined]) {
    assert.equal(parseRoute(hash), null);
  }
});

test('route names are read case-insensitively, trailing slash ignored', function () {
  assert.equal(parseRoute('#/reports'), 'reports');
  assert.equal(parseRoute('#/Reports/'), 'reports');
  assert.equal(parseRoute('#reports'), 'reports');
});

test('unknown routes pass through so the app can show "Not found"', function () {
  assert.equal(parseRoute('#/budget'), 'budget');
  assert.equal(parseRoute('#/a/b'), 'a/b');
});
