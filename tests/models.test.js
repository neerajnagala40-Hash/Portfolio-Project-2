import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Transaction } from '../public/js/models/Transaction.js';
import { Budget } from '../public/js/models/Budget.js';
import { isValidCategory, categoriesFor } from '../public/js/models/categories.js';
import { makeTransaction } from './helpers.js';

test('a transaction is immutable; edits make a new object', function () {
  const original = new Transaction(makeTransaction());
  assert.throws(function () { original.amount = 1; }, TypeError);
  const edited = original.withChanges({ amount: 99900 });
  assert.equal(original.amount, 25000);
  assert.equal(edited.amount, 99900);
  assert.equal(edited.id, original.id);
});

test('signed amount and JSON round trip', function () {
  const expense = new Transaction(makeTransaction());
  const income = new Transaction(makeTransaction({ type: 'income', category: 'Salary' }));
  assert.equal(expense.signedAmount, -25000);
  assert.equal(income.signedAmount, 25000);
  assert.deepEqual(Transaction.fromJSON(JSON.parse(JSON.stringify(expense))), expense);
});

test('a budget id is month + category', function () {
  const budget = new Budget({ month: '2026-12', category: 'Food', amount: 500000 });
  assert.equal(budget.id, '2026-12:Food');
  assert.equal(budget.withAmount(1).id, '2026-12:Food');
  assert.deepEqual(budget.toJSON(), { id: '2026-12:Food', month: '2026-12', category: 'Food', amount: 500000 });
});

test('categories belong to one type', function () {
  assert.equal(isValidCategory('expense', 'Food'), true);
  assert.equal(isValidCategory('income', 'Food'), false);
  assert.equal(isValidCategory('nope', 'Food'), false);
  assert.ok(categoriesFor('income').includes('Salary'));
});
