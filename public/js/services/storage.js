// Saving and loading with localStorage.
//
// Why the storage object is passed in (not read from `window`): node:test has
// no localStorage, so tests pass a small fake object with the same three
// methods. The app passes the real window.localStorage. (Dependency injection.)
//
// Everything lives under one key, with a schema version, as one JSON string.
// Why one key: a save is then all-or-nothing, so the transactions and the
// budgets can never be saved from two different moments.

import { SCHEMA_VERSION, validateSavedData } from '../state/schema.js';

export const STORAGE_KEY = 'ledgerly:data';
export const CORRUPT_BACKUP_KEY = 'ledgerly:corrupt-backup';

// Custom error classes (from the course) give each failure a name the app can
// check with `instanceof` and turn into a clear message.
export class StorageUnavailableError extends Error {
  constructor(message = 'This browser is blocking storage (for example, a private window with storage turned off).') {
    super(message);
    this.name = 'StorageUnavailableError';
  }
}

export class StorageFullError extends Error {
  constructor(message = 'Browser storage is full.') {
    super(message);
    this.name = 'StorageFullError';
  }
}

export class CorruptDataError extends Error {
  constructor(problems) {
    super(`Saved data couldn\u2019t be read: ${problems.join(' ')}`);
    this.name = 'CorruptDataError';
    this.problems = problems;
  }
}

// Browsers name the "storage is full" error differently; this catches them all.
function isQuotaError(error) {
  return Boolean(error) && (
    error.name === 'QuotaExceededError' ||
    error.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
    error.code === 22 ||
    error.code === 1014
  );
}

export function createStorage(backend) {
  // load() never throws. It returns { status, data, error }:
  //   'ok'          data is ready to use
  //   'empty'       first visit (nothing saved yet)
  //   'corrupt'     saved data was unreadable; a copy was kept under CORRUPT_BACKUP_KEY
  //   'unavailable' storage is blocked; the app still runs, but can't save
  function load() {
    if (!backend) {
      return { status: 'unavailable', data: null, error: new StorageUnavailableError() };
    }
    let text;
    try {
      text = backend.getItem(STORAGE_KEY);
    } catch (error) {
      return { status: 'unavailable', data: null, error: new StorageUnavailableError() };
    }
    if (text === null) {
      return { status: 'empty', data: null, error: null };
    }

    let problems;
    try {
      const result = validateSavedData(JSON.parse(text));
      if (result.ok) {
        return { status: 'ok', data: result.data, error: null };
      }
      problems = result.errors;
    } catch (error) {
      problems = ['It isn\u2019t valid JSON.'];
    }

    // Why keep a copy: the user's data may be recoverable by hand, so it is
    // moved aside instead of being deleted. The app then starts fresh.
    try {
      backend.setItem(CORRUPT_BACKUP_KEY, text);
      backend.removeItem(STORAGE_KEY);
    } catch (error) {
      // If even this fails, starting fresh in memory is still the best option.
    }
    return { status: 'corrupt', data: null, error: new CorruptDataError(problems) };
  }

  // Saves everything. Throws StorageFullError or StorageUnavailableError so
  // the app can show a visible warning instead of losing data silently.
  function save(data) {
    if (!backend) {
      throw new StorageUnavailableError();
    }
    const text = JSON.stringify(Object.assign({ version: SCHEMA_VERSION }, data));
    try {
      backend.setItem(STORAGE_KEY, text);
    } catch (error) {
      if (isQuotaError(error)) {
        throw new StorageFullError();
      }
      throw new StorageUnavailableError();
    }
  }

  function clear() {
    if (!backend) return;
    try {
      backend.removeItem(STORAGE_KEY);
    } catch (error) {
      throw new StorageUnavailableError();
    }
  }

  return { load, save, clear };
}

// A tiny in-memory stand-in with the same methods as localStorage.
// Used by the tests and as the fallback when the browser blocks storage.
export function createMemoryBackend(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: function getItem(key) { return store.has(key) ? store.get(key) : null; },
    setItem: function setItem(key, value) { store.set(key, String(value)); },
    removeItem: function removeItem(key) { store.delete(key); }
  };
}
