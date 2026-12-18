// "Change" objects: every edit to the data is described by one of these and
// handed to AppState.apply(change). This is the command pattern.
//
// Why plain objects, built from day one: undo/redo (Phase 6) only needs the
// opposite of a change, and because every change says exactly what it did
// (including the "before" version for edits), the opposite can be computed
// with no extra bookkeeping. Views never change data any other way.
//
// Shapes:
//   { type: 'add',    entity, item }
//   { type: 'remove', entity, item }
//   { type: 'update', entity, before, after }
//   { type: 'batch',  label, changes: [...] }
// `entity` is 'transaction' or 'budget'.

import { formatINR } from '../utils/money.js';

export function addTransaction(item) {
  return { type: 'add', entity: 'transaction', item };
}

export function updateTransaction(before, after) {
  return { type: 'update', entity: 'transaction', before, after };
}

export function removeTransaction(item) {
  return { type: 'remove', entity: 'transaction', item };
}

export function addBudget(item) {
  return { type: 'add', entity: 'budget', item };
}

export function updateBudget(before, after) {
  return { type: 'update', entity: 'budget', before, after };
}

export function removeBudget(item) {
  return { type: 'remove', entity: 'budget', item };
}

// Several changes that undo and redo as one step (e.g. "copy last month's budgets").
export function batch(changes, label) {
  return { type: 'batch', label, changes };
}

// The opposite of a change: applying a change and then its inverse leaves
// the data exactly as it was.
export function invert(change) {
  switch (change.type) {
    case 'add':
      return { type: 'remove', entity: change.entity, item: change.item };
    case 'remove':
      return { type: 'add', entity: change.entity, item: change.item };
    case 'update':
      return { type: 'update', entity: change.entity, before: change.after, after: change.before };
    case 'batch':
      // Undo the parts in reverse order, like taking plates off a stack.
      return { type: 'batch', label: change.label, changes: change.changes.slice().reverse().map(invert) };
    default:
      throw new Error(`Unknown change type: ${change.type}`);
  }
}

// A short description for messages and screen readers: "Deleted: Rent, ₹15,000".
export function describeChange(change) {
  if (change.type === 'batch') {
    return change.label;
  }
  const item = change.type === 'update' ? change.after : change.item;
  const verb = { add: 'Added', update: 'Edited', remove: 'Deleted' }[change.type];
  const what = change.entity === 'budget' ? `${item.category} budget` : item.category;
  return `${verb}: ${what}, ${formatINR(item.amount)}`;
}
