// The shape of saved data, its version number, and the check that guards it.
//
// Why a version number: if a later version of Ledgerly changes how data is
// stored, it can recognise old data ({ version: 1 }) and upgrade it, instead
// of misreading it. The same check is used for localStorage and for imported
// backup files, so both are trusted only after passing it.

import { validateTransactionRecord, validateBudgetRecord, MONTH_PATTERN } from '../utils/validation.js';

export const SCHEMA_VERSION = 1;

// How many problems to list when data is rejected: enough to fix the file,
// not so many that the message becomes a wall of text.
export const MAX_REPORTED_ERRORS = 5;

const CURRENCY_PATTERN = /^[A-Z]{3}$/;

function isPlainObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

// Upgrades older saved data to the current shape. Only version 1 exists so
// far, so this is where version 2's upgrade would go.
export function migrate(data) {
  return data;
}

// Checks every record before anything is used. Returns
// { ok, data, errors, errorCount }: `data` is a clean copy holding only known
// fields; `errors` lists the first few problems in plain words.
export function validateSavedData(raw) {
  const errors = [];
  let errorCount = 0;

  function report(message) {
    errorCount += 1;
    if (errors.length < MAX_REPORTED_ERRORS) {
      errors.push(message);
    }
  }

  if (!isPlainObject(raw)) {
    report('The file doesn\u2019t contain Ledgerly data (expected a JSON object).');
    return { ok: false, data: null, errors, errorCount };
  }
  if (!Number.isInteger(raw.version)) {
    report('The data has no version number, so it can\u2019t be read safely.');
    return { ok: false, data: null, errors, errorCount };
  }
  if (raw.version > SCHEMA_VERSION) {
    report(`The data was made by a newer version of Ledgerly (version ${raw.version}).`);
    return { ok: false, data: null, errors, errorCount };
  }

  const data = migrate(raw);

  if (!Array.isArray(data.transactions)) report('"transactions" is missing or isn\u2019t a list.');
  if (!Array.isArray(data.budgets)) report('"budgets" is missing or isn\u2019t a list.');
  if (errorCount > 0) {
    return { ok: false, data: null, errors, errorCount };
  }

  // Why check duplicate ids: AppState looks records up by id, and two records
  // with one id would make edits and deletes hit the wrong one.
  const seenIds = new Set();
  data.transactions.forEach(function checkTransaction(record, index) {
    const problem = validateTransactionRecord(record);
    if (problem) {
      report(`Transaction ${index + 1} ${problem}.`);
    } else if (seenIds.has(record.id)) {
      report(`Transaction ${index + 1} has the same id as an earlier one.`);
    } else {
      seenIds.add(record.id);
    }
  });

  const seenBudgets = new Set();
  data.budgets.forEach(function checkBudget(record, index) {
    const problem = validateBudgetRecord(record);
    if (problem) {
      report(`Budget ${index + 1} ${problem}.`);
    } else if (seenBudgets.has(record.id)) {
      report(`Budget ${index + 1} repeats ${record.category} for ${record.month}.`);
    } else {
      seenBudgets.add(record.id);
    }
  });

  const recurringLog = data.recurringLog === undefined ? {} : data.recurringLog;
  if (!isPlainObject(recurringLog) || !Object.values(recurringLog).every(function isMonth(value) { return MONTH_PATTERN.test(String(value)); })) {
    report('"recurringLog" should map ids to months (YYYY-MM).');
  }

  const settings = data.settings === undefined ? {} : data.settings;
  if (!isPlainObject(settings) || (settings.currency !== undefined && !CURRENCY_PATTERN.test(String(settings.currency)))) {
    report('"settings" is invalid.');
  }

  if (errorCount > 0) {
    return { ok: false, data: null, errors, errorCount };
  }

  return {
    ok: true,
    errors: [],
    errorCount: 0,
    data: {
      transactions: data.transactions.map(function copyTransaction(t) {
        return { id: t.id, type: t.type, amount: t.amount, category: t.category, date: t.date, note: t.note, recurring: t.recurring, templateId: t.templateId };
      }),
      budgets: data.budgets.map(function copyBudget(b) {
        return { id: b.id, month: b.month, category: b.category, amount: b.amount };
      }),
      recurringLog: Object.assign({}, recurringLog),
      settings: settings.currency ? { currency: settings.currency } : {}
    }
  };
}
