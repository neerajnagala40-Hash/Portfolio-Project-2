import { test } from 'node:test';
import assert from 'node:assert/strict';
import { AppState } from '../public/js/state/AppState.js';
import {
  summarize, categoryTotals, budgetLevel, budgetProgress, overBudget, monthlySeries,
  transactionsInMonth, recentTransactions, formatPercent, savingsRate,
  filterTransactions, EMPTY_FILTERS, hasActiveFilters, groupByDateNewestFirst
} from '../public/js/state/selectors.js';
import { makeTransaction, makeBudget } from './helpers.js';

function sampleState() {
  return new AppState({
    transactions: [
      makeTransaction({ id: 'a', type: 'income', category: 'Salary', amount: 10000000, date: '2026-12-01' }),
      makeTransaction({ id: 'b', category: 'Food', amount: 400000, date: '2026-12-03' }),
      makeTransaction({ id: 'c', category: 'Food', amount: 100000, date: '2026-12-31' }),
      makeTransaction({ id: 'd', category: 'Rent', amount: 2000000, date: '2026-12-05' }),
      makeTransaction({ id: 'e', category: 'Food', amount: 999900, date: '2026-11-30' })
    ],
    budgets: [
      makeBudget({ category: 'Food', amount: 500000 }),
      makeBudget({ category: 'Rent', amount: 1500000 }),
      makeBudget({ category: 'Transport', amount: 100000 })
    ]
  });
}

test('month filter includes the 1st and the 31st, excludes other months', function () {
  assert.deepEqual(transactionsInMonth(sampleState(), '2026-12').map(function id(t) { return t.id; }), ['a', 'b', 'd', 'c']);
});

test('summarize: income, expense, net and savings rate', function () {
  const summary = summarize(transactionsInMonth(sampleState(), '2026-12'));
  assert.deepEqual(summary, { income: 10000000, expense: 2500000, net: 7500000, savingsRate: 0.75, count: 4 });
});

test('savings rate is null with no income (no division by zero)', function () {
  assert.equal(savingsRate(0, -500), null);
  assert.equal(summarize([]).savingsRate, null);
  assert.equal(formatPercent(null), '\u2014');
  assert.equal(formatPercent(0.3456), '34.6%');
  assert.equal(formatPercent(0.5), '50%');
  assert.equal(formatPercent(-0.25), '-25%');
});

test('category totals: one pass, biggest first, with shares', function () {
  const rows = categoryTotals(transactionsInMonth(sampleState(), '2026-12'));
  assert.deepEqual(rows.map(function name(r) { return [r.category, r.amount]; }), [['Rent', 2000000], ['Food', 500000]]);
  assert.equal(rows[0].share, 0.8);
  assert.deepEqual(categoryTotals([], 'expense'), []);
});

test('budget levels: below 80% ok, 80–100% warn, above 100% over', function () {
  assert.equal(budgetLevel(79, 100), 'ok');
  assert.equal(budgetLevel(80, 100), 'warn');
  assert.equal(budgetLevel(100, 100), 'warn');
  assert.equal(budgetLevel(101, 100), 'over');
});

test('budget progress per category in a month', function () {
  const rows = budgetProgress(sampleState(), '2026-12');
  assert.deepEqual(rows.map(function view(r) { return [r.category, r.spent, r.level]; }), [
    ['Food', 500000, 'warn'],
    ['Rent', 2000000, 'over'],
    ['Transport', 0, 'ok']
  ]);
  assert.equal(rows[1].remaining, -500000);
  assert.deepEqual(overBudget(sampleState(), '2026-12').map(function c(r) { return r.category; }), ['Rent']);
});

test('monthly series covers N months, oldest first, including empty ones', function () {
  const series = monthlySeries(sampleState(), '2026-12', 3);
  assert.deepEqual(series.map(function m(s) { return [s.month, s.expense]; }), [['2026-10', 0], ['2026-11', 999900], ['2026-12', 2500000]]);
});

test('recent transactions are newest first', function () {
  assert.deepEqual(recentTransactions(sampleState(), 2).map(function id(t) { return t.id; }), ['c', 'd']);
});

test('filters combine: type, category, text (note or category, any case) and date range', function () {
  const state = new AppState({
    transactions: [
      makeTransaction({ id: 'a', type: 'income', category: 'Salary', amount: 100, date: '2026-12-01', note: 'December pay' }),
      makeTransaction({ id: 'b', category: 'Food', note: 'Swiggy order', date: '2026-12-03' }),
      makeTransaction({ id: 'c', category: 'Food', note: 'Groceries', date: '2026-11-20' }),
      makeTransaction({ id: 'd', category: 'Transport', note: 'Cab to food court', date: '2026-12-04' })
    ]
  });
  function ids(filters) {
    return filterTransactions(state, Object.assign({}, EMPTY_FILTERS, filters)).map(function id(t) { return t.id; });
  }
  assert.deepEqual(ids({}), ['c', 'a', 'b', 'd']);
  assert.deepEqual(ids({ type: 'income' }), ['a']);
  assert.deepEqual(ids({ category: 'Food' }), ['c', 'b']);
  assert.deepEqual(ids({ text: 'FOOD' }), ['c', 'b', 'd']);
  assert.deepEqual(ids({ text: '  swiggy ' }), ['b']);
  assert.deepEqual(ids({ text: 'food', from: '2026-12-01' }), ['b', 'd']);
  assert.deepEqual(ids({ text: 'food', category: 'Food', to: '2026-11-30' }), ['c']);
  assert.deepEqual(ids({ text: 'nothing matches' }), []);
  assert.equal(hasActiveFilters(EMPTY_FILTERS), false);
  assert.equal(hasActiveFilters(Object.assign({}, EMPTY_FILTERS, { type: 'income' })), true);
});

test('groups by day, newest day first', function () {
  const groups = groupByDateNewestFirst([
    makeTransaction({ id: 'a', date: '2026-12-01' }),
    makeTransaction({ id: 'b', date: '2026-12-03' }),
    makeTransaction({ id: 'c', date: '2026-12-03' })
  ]);
  assert.deepEqual(groups.map(function g(x) { return [x.date, x.items.map(function id(t) { return t.id; })]; }), [
    ['2026-12-03', ['c', 'b']],
    ['2026-12-01', ['a']]
  ]);
});
