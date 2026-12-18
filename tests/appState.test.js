import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AppState } from '../public/js/state/AppState.js';
import { Transaction } from '../public/js/models/Transaction.js';
import { Budget } from '../public/js/models/Budget.js';
import * as changes from '../public/js/state/changes.js';
import { makeTransaction, makeBudget } from './helpers.js';

function ids(state) {
  return state.transactions.map(function id(t) { return t.id; });
}

test('loads data and keeps transactions sorted by date', function () {
  const state = new AppState({
    transactions: [
      makeTransaction({ id: 'b', date: '2026-12-10' }),
      makeTransaction({ id: 'a', date: '2026-11-02' }),
      makeTransaction({ id: 'c', date: '2026-12-15' })
    ],
    budgets: [makeBudget()]
  });
  assert.deepEqual(ids(state), ['a', 'b', 'c']);
  assert.ok(state.transactions[0] instanceof Transaction);
  assert.ok(state.getBudget('2026-12', 'Food') instanceof Budget);
  assert.equal(state.settings.currency, 'INR');
});

test('apply add, update (moving the date) and remove', function () {
  const state = new AppState();
  const first = new Transaction(makeTransaction({ id: 'x', date: '2026-12-01' }));
  const second = new Transaction(makeTransaction({ id: 'y', date: '2026-12-05' }));
  state.apply(changes.addTransaction(first));
  state.apply(changes.addTransaction(second));
  assert.deepEqual(ids(state), ['x', 'y']);

  const moved = first.withChanges({ date: '2026-12-09', amount: 1 });
  state.apply(changes.updateTransaction(first, moved));
  assert.deepEqual(ids(state), ['y', 'x']);
  assert.equal(state.getTransaction('x').amount, 1);

  state.apply(changes.removeTransaction(moved));
  assert.deepEqual(ids(state), ['y']);
  assert.equal(state.getTransaction('x'), null);
});

test('applying a change and then its inverse restores the data exactly', function () {
  const state = new AppState({ transactions: [makeTransaction({ id: 'keep' })], budgets: [makeBudget()] });
  const before = JSON.stringify(state);
  const budget = state.getBudget('2026-12', 'Food');
  const all = changes.batch([
    changes.addTransaction(makeTransaction({ id: 'n1', date: '2026-01-01' })),
    changes.updateBudget(budget, budget.withAmount(1)),
    changes.addBudget(makeBudget({ category: 'Rent' })),
    changes.removeTransaction(state.getTransaction('keep'))
  ], 'Several');
  state.apply(all);
  assert.notEqual(JSON.stringify(state), before);
  state.apply(changes.invert(all));
  assert.equal(JSON.stringify(state), before);
});

test('rejects duplicate ids, duplicate budgets and missing records', function () {
  const state = new AppState({ transactions: [makeTransaction()], budgets: [makeBudget()] });
  assert.throws(function () { state.apply(changes.addTransaction(makeTransaction())); }, /Duplicate/);
  assert.throws(function () { state.apply(changes.addBudget(makeBudget())); }, /already exists/);
  assert.throws(function () { state.apply(changes.removeTransaction(makeTransaction({ id: 'ghost' }))); }, /No transaction/);
});

test('listeners hear every change and can unsubscribe', function () {
  const state = new AppState();
  const heard = [];
  const stop = state.subscribe(function listen(event) { heard.push(event.type); });
  state.apply(changes.addTransaction(makeTransaction()));
  state.updateSettings({ currency: 'USD' });
  state.replaceAll({}, 'reset');
  stop();
  state.apply(changes.addTransaction(makeTransaction()));
  assert.deepEqual(heard, ['apply', 'settings', 'replace']);
});

test('range queries and month budgets', function () {
  const state = new AppState({
    transactions: [
      makeTransaction({ id: 'a', date: '2026-10-31' }),
      makeTransaction({ id: 'b', date: '2026-11-01' }),
      makeTransaction({ id: 'c', date: '2026-11-30' }),
      makeTransaction({ id: 'd', date: '2026-12-01' })
    ],
    budgets: [makeBudget({ month: '2026-11' }), makeBudget({ month: '2026-12' })]
  });
  assert.deepEqual(state.transactionsBetween('2026-11-01', '2026-11-30').map(function id(t) { return t.id; }), ['b', 'c']);
  assert.equal(state.budgetsForMonth('2026-11').length, 1);
});

test('the returned list is a copy', function () {
  const state = new AppState({ transactions: [makeTransaction()] });
  state.transactions.pop();
  assert.equal(state.transactionCount, 1);
});

test('describes changes for messages', function () {
  const rent = makeTransaction({ category: 'Rent', amount: 1500000 });
  assert.equal(changes.describeChange(changes.removeTransaction(rent)), 'Deleted: Rent, ₹15,000');
  assert.equal(changes.describeChange(changes.addBudget(makeBudget())), 'Added: Food budget, ₹5,000');
});
