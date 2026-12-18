// Validation rules, shared by the forms, saved data and imported backups.
// Pure functions: each returns error messages, the view decides where to show them.
//
// Why one module: the same rules guard the form, localStorage and imported files,
// so a record that passes here is safe everywhere (see PROJECT_SPEC F9, F10).

import { AMOUNT_PATTERN, MAX_PAISE, parseAmountToPaise } from './money.js';
import { DATE_PATTERN, MONTH_PATTERN, isValidISODate } from './dates.js';
import { isValidCategory, isValidType } from '../models/categories.js';
import { Budget } from '../models/Budget.js';

export { AMOUNT_PATTERN, DATE_PATTERN, MONTH_PATTERN };

export const NOTE_MAX_LENGTH = 120;

// Why block < and >: notes are always shown with textContent, so they can't
// run as HTML anyway. Rejecting angle brackets is a second layer of defence
// (and keeps backups free of anything that looks like markup).
export const NOTE_FORBIDDEN_PATTERN = /[<>]/;

const ID_PATTERN = /^[A-Za-z0-9:_-]{1,80}$/;

// ---------- Single fields (used by the forms) ----------

export function validateAmount(text) {
  const cleaned = String(text ?? '').trim();
  if (cleaned === '') {
    return { value: null, error: 'Enter an amount, for example 250 or 249.50.' };
  }
  const paise = parseAmountToPaise(cleaned);
  if (paise === null) {
    return { value: null, error: 'Use numbers only, with up to 2 decimal places (maximum ₹99,99,999.99).' };
  }
  if (paise === 0) {
    return { value: null, error: 'The amount must be more than ₹0.' };
  }
  return { value: paise, error: null };
}

export function validateDate(text, today) {
  const cleaned = String(text ?? '').trim();
  if (cleaned === '') {
    return { value: null, error: 'Choose a date.' };
  }
  if (!DATE_PATTERN.test(cleaned)) {
    return { value: null, error: 'Use the format YYYY-MM-DD, for example 2026-12-18.' };
  }
  if (!isValidISODate(cleaned)) {
    return { value: null, error: 'That date doesn\u2019t exist. Check the day and month.' };
  }
  // ISO dates compare correctly as plain strings, so no Date objects are needed.
  if (cleaned > today) {
    return { value: null, error: 'The date can\u2019t be in the future.' };
  }
  return { value: cleaned, error: null };
}

export function validateNote(text) {
  const cleaned = String(text ?? '').trim();
  if (cleaned.length > NOTE_MAX_LENGTH) {
    return { value: null, error: `Keep the note to ${NOTE_MAX_LENGTH} characters or fewer (now ${cleaned.length}).` };
  }
  if (NOTE_FORBIDDEN_PATTERN.test(cleaned)) {
    return { value: null, error: 'The note can\u2019t contain < or >.' };
  }
  return { value: cleaned, error: null };
}

// ---------- Whole forms ----------

// `fields` holds the raw form values (strings, plus a boolean for recurring).
// Returns { valid, value, errors }, where errors maps a field name to its message.
export function validateTransactionForm(fields, today) {
  const errors = {};
  const type = fields.type;
  if (!isValidType(type)) {
    errors.type = 'Choose income or expense.';
  }
  const amount = validateAmount(fields.amount);
  if (amount.error) errors.amount = amount.error;

  if (!isValidCategory(type, fields.category)) {
    errors.category = 'Choose a category.';
  }
  const date = validateDate(fields.date, today);
  if (date.error) errors.date = date.error;

  const note = validateNote(fields.note);
  if (note.error) errors.note = note.error;

  const valid = Object.keys(errors).length === 0;
  return {
    valid,
    errors,
    value: valid
      ? { type, amount: amount.value, category: fields.category, date: date.value, note: note.value, recurring: Boolean(fields.recurring) }
      : null
  };
}

export function validateBudgetForm(fields) {
  const errors = {};
  if (!isValidCategory('expense', fields.category)) {
    errors.category = 'Choose an expense category.';
  }
  if (!MONTH_PATTERN.test(String(fields.month ?? ''))) {
    errors.month = 'Choose a month.';
  }
  const amount = validateAmount(fields.amount);
  if (amount.error) errors.amount = amount.error;

  const valid = Object.keys(errors).length === 0;
  return {
    valid,
    errors,
    value: valid ? { category: fields.category, month: fields.month, amount: amount.value } : null
  };
}

// ---------- Saved records (localStorage and imported files) ----------
// These check data that was already converted (amount in paise), so they
// test types and ranges instead of form text. Each returns an error or null.

function isPaise(value) {
  return Number.isInteger(value) && value > 0 && value <= MAX_PAISE;
}

export function validateTransactionRecord(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return 'is not an object';
  if (typeof record.id !== 'string' || !ID_PATTERN.test(record.id)) return 'has a missing or invalid id';
  if (!isValidType(record.type)) return 'has a type that isn\u2019t "income" or "expense"';
  if (!isPaise(record.amount)) return 'has an amount that isn\u2019t a whole number of paise between 1 and 999999999';
  if (!isValidCategory(record.type, record.category)) return `has an unknown ${record.type} category`;
  if (!isValidISODate(record.date)) return 'has an invalid date (expected YYYY-MM-DD)';
  if (typeof record.note !== 'string' || record.note.length > NOTE_MAX_LENGTH || NOTE_FORBIDDEN_PATTERN.test(record.note)) {
    return `has a note that is too long or contains < or >`;
  }
  if (typeof record.recurring !== 'boolean') return 'has a "recurring" value that isn\u2019t true or false';
  if (record.templateId !== null && (typeof record.templateId !== 'string' || !ID_PATTERN.test(record.templateId))) {
    return 'has an invalid templateId';
  }
  return null;
}

export function validateBudgetRecord(record) {
  if (!record || typeof record !== 'object' || Array.isArray(record)) return 'is not an object';
  if (!MONTH_PATTERN.test(String(record.month))) return 'has an invalid month (expected YYYY-MM)';
  if (!isValidCategory('expense', record.category)) return 'has an unknown expense category';
  if (!isPaise(record.amount)) return 'has an amount that isn\u2019t a whole number of paise between 1 and 999999999';
  if (record.id !== Budget.idFor(record.month, record.category)) return 'has an id that doesn\u2019t match its month and category';
  return null;
}
