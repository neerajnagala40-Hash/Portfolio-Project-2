import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createRatesService, fetchRates, withTimeout, parseV1, parseV2, TimeoutError, RatesError,
  RATES_CACHE_KEY, V1_URL, V2_URL, FRESH_FOR_MS, PRIMARY_TIMEOUT_MS, TIMEOUT_MS
} from '../public/js/services/currency.js';
import { createMemoryBackend } from '../public/js/services/storage.js';

const V2_BODY = [
  { date: '2026-12-18', base: 'INR', quote: 'USD', rate: 0.0108 },
  { date: '2026-12-18', base: 'INR', quote: 'AED', rate: 0.0398 }
];
const V1_BODY = { amount: 1, base: 'INR', date: '2026-12-17', rates: { USD: 0.0107, EUR: 0.0101 } };

function respond(body, status = 200) {
  return Promise.resolve({ ok: status >= 200 && status < 300, status, json: function json() { return Promise.resolve(body); } });
}

// A fake fetch: `routes` maps a URL to a function returning a promise.
function fakeFetch(routes) {
  const calls = [];
  function fetchFn(url) {
    calls.push(url);
    return routes[url] ? routes[url]() : Promise.reject(new TypeError('Failed to fetch'));
  }
  fetchFn.calls = calls;
  return fetchFn;
}

test('withTimeout rejects with TimeoutError when too slow, and passes fast results through', async function () {
  const never = new Promise(function () {});
  await assert.rejects(withTimeout(never, 20), TimeoutError);
  assert.equal(await withTimeout(Promise.resolve(5), 20), 5);
});

test('parses both API versions and rejects nonsense', function () {
  assert.deepEqual(parseV2(V2_BODY), { base: 'INR', date: '2026-12-18', rates: { USD: 0.0108, AED: 0.0398 } });
  assert.deepEqual(parseV1(V1_BODY).rates, { USD: 0.0107, EUR: 0.0101 });
  assert.throws(function () { parseV2({}); }, RatesError);
  assert.throws(function () { parseV1({ base: 'USD', rates: {} }); }, RatesError);
  assert.throws(function () { parseV2([{ base: 'INR', quote: 'USD', rate: -1 }]); }, RatesError);
});

test('uses v2 when it works', async function () {
  const fetchFn = fakeFetch({ [V2_URL]: function () { return respond(V2_BODY); } });
  const result = await fetchRates(fetchFn);
  assert.equal(result.rates.AED, 0.0398);
  assert.deepEqual(fetchFn.calls, [V2_URL]);
});

test('falls back to v1 when v2 returns a server error', async function () {
  const fetchFn = fakeFetch({
    [V2_URL]: function () { return respond('error code: 521', 521); },
    [V1_URL]: function () { return respond(V1_BODY); }
  });
  const result = await fetchRates(fetchFn);
  assert.equal(result.date, '2026-12-17');
  assert.deepEqual(fetchFn.calls, [V2_URL, V1_URL]);
});

test('falls back to v1 when v2 times out', async function () {
  const fetchFn = fakeFetch({
    [V2_URL]: function () { return new Promise(function () {}); },
    [V1_URL]: function () { return respond(V1_BODY); }
  });
  assert.equal((await fetchRates(fetchFn, 20)).rates.USD, 0.0107);
});

test('state flow: loading → ready, and the rates are cached', async function () {
  const backend = createMemoryBackend();
  const seen = [];
  const service = createRatesService({
    fetchFn: fakeFetch({ [V2_URL]: function () { return respond(V2_BODY); } }),
    backend,
    now: function () { return 1000; }
  });
  service.subscribe(function (s) { seen.push(s.status); });
  await service.load();
  assert.deepEqual(seen, ['loading', 'ready']);
  assert.equal(service.rateFor('USD'), 0.0108);
  assert.equal(service.rateFor('INR'), null);
  assert.equal(service.rateFor('XYZ'), null);
  assert.equal(JSON.parse(backend.getItem(RATES_CACHE_KEY)).fetchedAt, 1000);
});

test('a fresh cache is used without a request; Retry forces one', async function () {
  const backend = createMemoryBackend({ [RATES_CACHE_KEY]: JSON.stringify({ base: 'INR', date: '2026-12-18', rates: { USD: 0.01 }, fetchedAt: 0 }) });
  const fetchFn = fakeFetch({ [V2_URL]: function () { return respond(V2_BODY); } });
  const service = createRatesService({ fetchFn, backend, now: function () { return FRESH_FOR_MS - 1; } });
  await service.load();
  assert.equal(fetchFn.calls.length, 0);
  assert.equal(service.state.status, 'ready');
  await service.load(true);
  assert.equal(fetchFn.calls.length, 1);
  assert.equal(service.rateFor('USD'), 0.0108);
});

test('network failure with saved rates → offline state with their date', async function () {
  const backend = createMemoryBackend({ [RATES_CACHE_KEY]: JSON.stringify({ base: 'INR', date: '2026-12-10', rates: { USD: 0.01 }, fetchedAt: 0 }) });
  const service = createRatesService({ fetchFn: fakeFetch({}), backend, now: function () { return FRESH_FOR_MS * 10; } });
  const state = await service.load();
  assert.equal(state.status, 'offline');
  assert.equal(state.date, '2026-12-10');
  assert.equal(service.rateFor('USD'), 0.01);
});

test('failure with nothing saved → error state; offline browser skips the request', async function () {
  const failing = createRatesService({ fetchFn: fakeFetch({}), backend: createMemoryBackend() });
  assert.equal((await failing.load()).status, 'error');
  assert.equal(failing.rateFor('USD'), null);

  const fetchFn = fakeFetch({});
  const offline = createRatesService({ fetchFn, backend: createMemoryBackend(), isOnline: function () { return false; } });
  const state = await offline.load();
  assert.equal(state.status, 'error');
  assert.match(state.error.message, /offline/);
  assert.equal(fetchFn.calls.length, 0);
});

test('two loads at once share one request', async function () {
  const fetchFn = fakeFetch({ [V2_URL]: function () { return respond(V2_BODY); } });
  const service = createRatesService({ fetchFn, backend: createMemoryBackend() });
  await Promise.all([service.load(true), service.load(true)]);
  assert.equal(fetchFn.calls.length, 1);
});

test('a corrupt cache is ignored', async function () {
  const backend = createMemoryBackend({ [RATES_CACHE_KEY]: '{oops' });
  const service = createRatesService({ fetchFn: fakeFetch({}), backend });
  assert.equal((await service.load()).status, 'error');
});

test('network errors get a plain-language message', async function () {
  const service = createRatesService({ fetchFn: fakeFetch({}), backend: createMemoryBackend() });
  const state = await service.load();
  assert.ok(state.error instanceof RatesError);
  assert.match(state.error.message, /couldn’t be reached/);
});

test('a hanging primary only delays the fallback by the short primary timeout', async function () {
  assert.ok(PRIMARY_TIMEOUT_MS < TIMEOUT_MS);
  const started = Date.now();
  const fetchFn = fakeFetch({
    [V2_URL]: function () { return new Promise(function () {}); },
    [V1_URL]: function () { return respond(V1_BODY); }
  });
  await fetchRates(fetchFn, 50);
  assert.ok(Date.now() - started < 1000);
});
