import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateAmount, validateDate, validateNote, validateTransactionForm, validateBudgetForm,
  validateTransactionRecord, validateBudgetRecord
} from '../public/js/utils/validation.js';
import { makeTransaction, makeBudget } from './helpers.js';

const TODAY = '2026-12-18';

test('amount: empty, malformed, zero and valid', function () {
  assert.match(validateAmount('').error, /Enter an amount/);
  assert.match(validateAmount('12.345').error, /up to 2 decimal places/);
  assert.match(validateAmount('0').error, /more than ₹0/);
  assert.match(validateAmount('0.00').error, /more than ₹0/);
  assert.deepEqual(validateAmount('99.9'), { value: 9990, error: null });
});

test('date: format, real day, not in the future', function () {
  assert.match(validateDate('', TODAY).error, /Choose a date/);
  assert.match(validateDate('18/12/2026', TODAY).error, /YYYY-MM-DD/);
  assert.match(validateDate('2026-02-30', TODAY).error, /doesn’t exist/);
  assert.match(validateDate('2026-12-19', TODAY).error, /future/);
  assert.deepEqual(validateDate('2026-12-18', TODAY), { value: '2026-12-18', error: null });
});

test('note: optional, max 120 characters, no angle brackets', function () {
  assert.deepEqual(validateNote('  lunch  '), { value: 'lunch', error: null });
  assert.deepEqual(validateNote(''), { value: '', error: null });
  assert.match(validateNote('x'.repeat(121)).error, /120 characters/);
  assert.match(validateNote('<script>').error, /< or >/);
});

test('transaction form: collects every error at once', function () {
  const result = validateTransactionForm({ type: 'expense', amount: 'abc', category: 'Salary', date: '', note: '' }, TODAY);
  assert.equal(result.valid, false);
  assert.deepEqual(Object.keys(result.errors).sort(), ['amount', 'category', 'date']);
  assert.equal(result.value, null);
});

test('transaction form: a valid form returns clean values in paise', function () {
  const result = validateTransactionForm(
    { type: 'income', amount: '85,000', category: 'Salary', date: '2026-12-01', note: ' December ', recurring: true }, TODAY
  );
  assert.equal(result.valid, true);
  assert.deepEqual(result.value, {
    type: 'income', amount: 8500000, category: 'Salary', date: '2026-12-01', note: 'December', recurring: true
  });
});

test('category must match the type', function () {
  const result = validateTransactionForm({ type: 'income', amount: '10', category: 'Food', date: TODAY }, TODAY);
  assert.equal(result.errors.category, 'Choose a category.');
});

test('budget form', function () {
  assert.equal(validateBudgetForm({ category: 'Food', month: '2026-12', amount: '5000' }).value.amount, 500000);
  const bad = validateBudgetForm({ category: 'Salary', month: '2026-13', amount: '' });
  assert.deepEqual(Object.keys(bad.errors).sort(), ['amount', 'category', 'month']);
});

test('stored transaction records are checked by type and range', function () {
  assert.equal(validateTransactionRecord(makeTransaction()), null);
  assert.match(validateTransactionRecord(makeTransaction({ amount: 12.5 })), /whole number of paise/);
  assert.match(validateTransactionRecord(makeTransaction({ amount: 0 })), /whole number of paise/);
  assert.match(validateTransactionRecord(makeTransaction({ type: 'gift' })), /type/);
  assert.match(validateTransactionRecord(makeTransaction({ date: '2026-02-31' })), /date/);
  assert.match(validateTransactionRecord(makeTransaction({ note: '<b>' })), /note/);
  assert.match(validateTransactionRecord(makeTransaction({ id: '' })), /id/);
  assert.match(validateTransactionRecord(makeTransaction({ recurring: 'yes' })), /recurring/);
  assert.match(validateTransactionRecord([]), /not an object/);
});

test('stored budget records need a matching id', function () {
  assert.equal(validateBudgetRecord(makeBudget()), null);
  assert.match(validateBudgetRecord(Object.assign(makeBudget(), { id: 'x' })), /id/);
  assert.match(validateBudgetRecord(makeBudget({ category: 'Salary' })), /category/);
});
