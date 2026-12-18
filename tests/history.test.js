import { test } from 'node:test';
import assert from 'node:assert/strict';
import { History } from '../public/js/dsa/history.js';
import { AppState } from '../public/js/state/AppState.js';
import { Transaction } from '../public/js/models/Transaction.js';
import * as changes from '../public/js/state/changes.js';
import { makeTransaction, makeBudget } from './helpers.js';

test('two stacks: undo is last-in first-out, redo reverses undo', function () {
  const history = new History();
  history.record('A');
  history.record('B');
  assert.equal(history.takeUndo(), 'B');
  assert.equal(history.takeUndo(), 'A');
  assert.equal(history.takeUndo(), null);
  assert.equal(history.takeRedo(), 'A');
  assert.equal(history.peekUndo(), 'A');
  assert.equal(history.peekRedo(), 'B');
});

test('a new change after an undo empties the redo stack', function () {
  const history = new History();
  history.record('A');
  history.takeUndo();
  assert.equal(history.canRedo, true);
  history.record('B');
  assert.equal(history.canRedo, false);
});

test('history is capped, dropping the oldest steps', function () {
  const history = new History(3);
  ['A', 'B', 'C', 'D', 'E'].forEach(function add(c) { history.record(c); });
  assert.deepEqual(history.size, { undo: 3, redo: 0 });
  assert.equal(history.takeUndo(), 'E');
  assert.equal(history.takeUndo(), 'D');
  assert.equal(history.takeUndo(), 'C');
  assert.equal(history.takeUndo(), null);
});

test('AppState: undo and redo add, edit and delete of transactions', function () {
  const state = new AppState();
  const original = new Transaction(makeTransaction({ id: 'x', amount: 100 }));
  state.apply(changes.addTransaction(original));
  const edited = original.withChanges({ amount: 999, date: '2026-12-01' });
  state.apply(changes.updateTransaction(original, edited));
  state.apply(changes.removeTransaction(edited));
  assert.equal(state.getTransaction('x'), null);

  state.undo(); // un-delete
  assert.equal(state.getTransaction('x').amount, 999);
  state.undo(); // un-edit
  assert.equal(state.getTransaction('x').amount, 100);
  assert.equal(state.getTransaction('x').date, '2026-12-10');
  state.undo(); // un-add
  assert.equal(state.transactionCount, 0);
  assert.equal(state.canUndo, false);

  state.redo();
  state.redo();
  assert.equal(state.getTransaction('x').amount, 999);
  state.redo();
  assert.equal(state.getTransaction('x'), null);
  assert.equal(state.canRedo, false);
});

test('AppState: budgets and batches undo as one step', function () {
  const state = new AppState({ budgets: [makeBudget()] });
  const before = JSON.stringify(state);
  state.apply(changes.batch([
    changes.addBudget(makeBudget({ category: 'Rent' })),
    changes.addBudget(makeBudget({ category: 'Bills' }))
  ], 'Copied 2 budgets'));
  assert.equal(state.budgets.length, 3);
  assert.equal(state.nextUndo.label, 'Copied 2 budgets');
  state.undo();
  assert.equal(JSON.stringify(state), before);
});

test('AppState: undo/redo emit events; replaceAll clears history; generated entries are not undoable', function () {
  const state = new AppState();
  const events = [];
  state.subscribe(function listen(event) { events.push(event.type); });
  state.apply(changes.addTransaction(makeTransaction()));
  state.addGenerated([makeTransaction({ id: 'gen', templateId: 't-1' })], { 't-1': '2026-12' });
  state.undo();
  assert.equal(state.getTransaction('gen') !== null, true);
  assert.equal(state.canUndo, false);
  state.redo();
  state.replaceAll({}, 'import');
  assert.equal(state.canUndo, false);
  assert.equal(state.canRedo, false);
  assert.deepEqual(events, ['apply', 'generated', 'undo', 'redo', 'replace']);
});

test('AppState: undo with nothing to undo returns null', function () {
  const state = new AppState();
  assert.equal(state.undo(), null);
  assert.equal(state.redo(), null);
});

test('AppState: the history limit is 50 by default', function () {
  const state = new AppState();
  for (let i = 0; i < 60; i += 1) {
    state.apply(changes.addTransaction(makeTransaction({ id: `t${i}` })));
  }
  let undone = 0;
  while (state.undo()) undone += 1;
  assert.equal(undone, 50);
  assert.equal(state.transactionCount, 10);
});
