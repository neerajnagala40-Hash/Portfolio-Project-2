// Exchange rates for *displaying* totals in another currency.
// All data stays in INR; nothing converted is ever saved (PROJECT_SPEC B6).
//
// API: Frankfurter (European Central Bank rates), free, no key, CORS-enabled.
// Why no key: a static site can't hide secrets; anything in the browser is public.
// Verified 2026-12-18: v2 (/v2/rates) is current and includes AED but answered
// with 521 errors 2 times out of 3; v1 (/v1/latest) is stable but deprecated
// and has no AED. So v2 is tried first and v1 is the automatic fallback.
//
// Four states for the UI: loading · ready (success) · offline (using saved
// rates, with their date) · error (nothing saved, with a Retry button).
//
// The service is created with its dependencies passed in (fetch, storage,
// clock, online check), so node:test can test every state without a network.

export const CURRENCIES = Object.freeze([
  { code: 'INR', name: 'Indian rupee' },
  { code: 'USD', name: 'US dollar' },
  { code: 'EUR', name: 'Euro' },
  { code: 'GBP', name: 'British pound' },
  { code: 'AED', name: 'UAE dirham' },
  { code: 'SGD', name: 'Singapore dollar' },
  { code: 'AUD', name: 'Australian dollar' },
  { code: 'CAD', name: 'Canadian dollar' },
  { code: 'JPY', name: 'Japanese yen' }
]);

const QUOTES = CURRENCIES.map(function code(c) { return c.code; }).filter(function notINR(c) { return c !== 'INR'; });

export const V2_URL = `https://api.frankfurter.dev/v2/rates?base=INR&quotes=${QUOTES.join(',')}`;
export const V1_URL = `https://api.frankfurter.dev/v1/latest?base=INR&symbols=${QUOTES.join(',')}`;

export const RATES_CACHE_KEY = 'ledgerly:rates';
export const TIMEOUT_MS = 8000;
// Found in the quality pass: v2 sometimes hangs instead of failing. Giving it
// the full 8 s meant users waited 8 s before the fallback even started, so
// the primary gets 3 s; the reliable fallback keeps the full 8 s.
export const PRIMARY_TIMEOUT_MS = 3000;
// ECB rates change once per working day, so a few hours is plenty fresh.
export const FRESH_FOR_MS = 6 * 60 * 60 * 1000;

export class TimeoutError extends Error {
  constructor(ms) {
    super(`The rates service didn\u2019t answer within ${ms / 1000} seconds.`);
    this.name = 'TimeoutError';
  }
}

export class RatesError extends Error {
  constructor(message) {
    super(message);
    this.name = 'RatesError';
  }
}

// Rejects if `promise` hasn't settled within `ms`. Promise.race settles with
// whichever finishes first; the timer is cleared either way so it can't keep
// running in the background.
export function withTimeout(promise, ms) {
  let timer;
  const timeout = new Promise(function rejectLater(resolve, reject) {
    timer = setTimeout(function fail() { reject(new TimeoutError(ms)); }, ms);
  });
  return Promise.race([promise, timeout]).finally(function stopTimer() {
    clearTimeout(timer);
  });
}

function isRate(value) {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

// v2 answers with a list: [{ date, base, quote, rate }, …]
export function parseV2(json) {
  if (!Array.isArray(json) || json.length === 0) throw new RatesError('Unexpected answer from the rates service.');
  const rates = {};
  for (const row of json) {
    if (row && row.base === 'INR' && typeof row.quote === 'string' && isRate(row.rate)) {
      rates[row.quote] = row.rate;
    }
  }
  if (Object.keys(rates).length === 0) throw new RatesError('The rates service returned no usable rates.');
  return { base: 'INR', date: String(json[0].date), rates };
}

// v1 answers with an object: { base, date, rates: { USD: 0.0108, … } }
export function parseV1(json) {
  if (!json || json.base !== 'INR' || !json.rates || typeof json.rates !== 'object') {
    throw new RatesError('Unexpected answer from the rates service.');
  }
  const rates = {};
  for (const [code, rate] of Object.entries(json.rates)) {
    if (isRate(rate)) rates[code] = rate;
  }
  if (Object.keys(rates).length === 0) throw new RatesError('The rates service returned no usable rates.');
  return { base: 'INR', date: String(json.date), rates };
}

async function getJSON(fetchFn, url, timeoutMs) {
  let response;
  try {
    response = await withTimeout(fetchFn(url), timeoutMs);
  } catch (error) {
    // fetch rejects with a TypeError ("Failed to fetch") when the network is
    // down or the request is blocked: replace it with words people understand.
    if (error instanceof TimeoutError) throw error;
    throw new RatesError('The exchange-rate service couldn\u2019t be reached.');
  }
  // fetch only rejects on network failure; a 500 or 521 still "succeeds",
  // so the status must be checked by hand.
  if (!response.ok) {
    throw new RatesError(`The rates service answered with an error (${response.status}).`);
  }
  return response.json();
}

// Tries v2, then v1. Resolves to { base, date, rates } or rejects with the last error.
export async function fetchRates(fetchFn, timeoutMs = TIMEOUT_MS) {
  try {
    return parseV2(await getJSON(fetchFn, V2_URL, Math.min(PRIMARY_TIMEOUT_MS, timeoutMs)));
  } catch (firstError) {
    // Any failure (network, timeout, 5xx, bad JSON) → try the older endpoint.
    // If that fails too, its error propagates to the caller.
    return parseV1(await getJSON(fetchFn, V1_URL, timeoutMs));
  }
}

function readCache(backend) {
  try {
    const cached = JSON.parse(backend.getItem(RATES_CACHE_KEY));
    if (cached && typeof cached.date === 'string' && Number.isFinite(cached.fetchedAt) && cached.rates &&
      Object.values(cached.rates).every(isRate)) {
      return cached;
    }
  } catch (error) {
    // Missing, blocked or corrupt cache: behave as if there were none.
  }
  return null;
}

function writeCache(backend, value) {
  try {
    backend.setItem(RATES_CACHE_KEY, JSON.stringify(value));
  } catch (error) {
    // Not being able to cache rates is harmless; they're fetched again next time.
  }
}

export function createRatesService({ fetchFn, backend, now = Date.now, isOnline = function online() { return true; }, timeoutMs = TIMEOUT_MS }) {
  const cache = backend || { getItem: function none() { return null; }, setItem: function ignore() {} };
  let current = { status: 'idle', rates: null, date: null, error: null };
  let inFlight = null;
  const listeners = new Set();

  function set(next) {
    current = next;
    for (const listener of listeners) listener(current);
  }

  // Loads rates if needed. `force` (the Retry button) skips the fresh-cache shortcut.
  // Returns the same promise to callers who ask while a request is running,
  // so clicking Retry twice doesn't send two requests.
  function load(force = false) {
    if (inFlight) return inFlight;
    const cached = readCache(cache);

    if (!force && cached && now() - cached.fetchedAt < FRESH_FOR_MS) {
      set({ status: 'ready', rates: cached.rates, date: cached.date, error: null });
      return Promise.resolve(current);
    }
    if (!isOnline()) {
      set(cached
        ? { status: 'offline', rates: cached.rates, date: cached.date, error: new RatesError('You\u2019re offline.') }
        : { status: 'error', rates: null, date: null, error: new RatesError('You\u2019re offline and no rates have been saved yet.') });
      return Promise.resolve(current);
    }

    set({ status: 'loading', rates: cached ? cached.rates : null, date: cached ? cached.date : null, error: null });
    inFlight = fetchRates(fetchFn, timeoutMs)
      .then(function succeeded(result) {
        writeCache(cache, Object.assign({ fetchedAt: now() }, result));
        set({ status: 'ready', rates: result.rates, date: result.date, error: null });
        return current;
      })
      .catch(function failed(error) {
        set(cached
          ? { status: 'offline', rates: cached.rates, date: cached.date, error }
          : { status: 'error', rates: null, date: null, error });
        return current;
      })
      .finally(function done() {
        inFlight = null;
      });
    return inFlight;
  }

  // The rate for one currency, or null (INR needs none; rates may be missing).
  function rateFor(code) {
    if (code === 'INR' || !current.rates) return null;
    return isRate(current.rates[code]) ? current.rates[code] : null;
  }

  function subscribe(listener) {
    listeners.add(listener);
    return function unsubscribe() { listeners.delete(listener); };
  }

  return {
    load,
    rateFor,
    subscribe,
    get state() { return current; }
  };
}
