// JSON backup and restore. Pure functions; the Settings view handles files.
//
// A backup is the saved data plus a little metadata, so a backup can be
// recognised and checked with exactly the same rules as localStorage
// (state/schema.js). An imported file is untrusted: it is parsed and every
// record checked BEFORE anything changes, and a bad file is rejected whole.

import { SCHEMA_VERSION, validateSavedData } from '../state/schema.js';

export const MAX_IMPORT_BYTES = 5 * 1024 * 1024; // localStorage can't hold more anyway

export function buildBackup(state, now = new Date()) {
  return Object.assign({ app: 'Ledgerly', version: SCHEMA_VERSION, exportedAt: now.toISOString() }, state.toJSON());
}

export function backupFileName(today) {
  return `ledgerly-backup-${today}.json`;
}

// Text of a file → { ok, data, errors, errorCount, exportedAt }.
export function parseBackup(text) {
  let raw;
  try {
    raw = JSON.parse(text);
  } catch (error) {
    return { ok: false, data: null, errors: ['The file isn\u2019t valid JSON, so it can\u2019t be a Ledgerly backup.'], errorCount: 1 };
  }
  const result = validateSavedData(raw);
  return Object.assign(result, { exportedAt: raw && typeof raw.exportedAt === 'string' ? raw.exportedAt : null });
}
