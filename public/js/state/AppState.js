// AppState: the single source of truth.
//
// Data flows one way: a view builds a change → state.apply(change) → the
// state updates → listeners are told → app.js saves and re-renders.
// Views never edit data directly, so every edit goes through one place that
// can be saved, tested and (from Phase 6) undone.
//
// Pure logic: no DOM, no localStorage. app.js connects it to the page.

import { Transaction } from '../models/Transaction.js';
import { Budget } from '../models/Budget.js';
import { insertSorted, indexOfRecord, rangeByDate } from '../dsa/sortedByDate.js';
import { History } from '../dsa/history.js';
import { invert } from './changes.js';

export const DEFAULT_SETTINGS = Object.freeze({ currency: 'INR' });

export class AppState {
  // Transactions sorted by date, oldest first (see dsa/sortedByDate.js).
  #transactions = [];
  // Why also a Map: finding a record by id is then O(1) (hashing), while the
  // sorted array keeps date ranges fast. Both always hold the same records.
  #transactionsById = new Map();
  // Budgets keyed by "YYYY-MM:Category".
  #budgets = new Map();
  // Recurring bookkeeping: template id → last month generated ("YYYY-MM").
  #recurringLog = {};
  #settings = Object.assign({}, DEFAULT_SETTINGS);
  #listeners = new Set();
  // Undo/redo (dsa/history.js). Phase 6 only had to add this field and the
  // undo()/redo() methods: every edit already arrived as a change object.
  #history;

  constructor(data = {}, { historyLimit } = {}) {
    this.#history = new History(historyLimit);
    this.#load(data);
  }

  #load(data) {
    this.#transactions = [];
    this.#transactionsById = new Map();
    this.#budgets = new Map();
    for (const record of data.transactions || []) {
      this.#addTransaction(Transaction.fromJSON(record));
    }
    for (const record of data.budgets || []) {
      this.#addBudget(Budget.fromJSON(record));
    }
    this.#recurringLog = Object.assign({}, data.recurringLog);
    this.#settings = Object.assign({}, DEFAULT_SETTINGS, data.settings);
  }

  // ---------- Reading ----------

  // A copy, oldest first, so callers can't reorder the real list by accident.
  get transactions() {
    return this.#transactions.slice();
  }

  get transactionCount() {
    return this.#transactions.length;
  }

  get isEmpty() {
    return this.#transactions.length === 0 && this.#budgets.size === 0;
  }

  getTransaction(id) {
    return this.#transactionsById.get(id) || null;
  }

  // Transactions between two ISO dates (inclusive) using binary search.
  transactionsBetween(start, end) {
    return rangeByDate(this.#transactions, start, end);
  }

  get budgets() {
    return Array.from(this.#budgets.values());
  }

  getBudget(month, category) {
    return this.#budgets.get(Budget.idFor(month, category)) || null;
  }

  budgetsForMonth(month) {
    return this.budgets.filter(function inMonth(budget) {
      return budget.month === month;
    });
  }

  get recurringLog() {
    return Object.assign({}, this.#recurringLog);
  }

  get settings() {
    return Object.assign({}, this.#settings);
  }

  // ---------- Changing (the only way in) ----------

  apply(change) {
    this.#run(change);
    this.#history.record(change);
    this.#emit({ type: 'apply', change });
    return change;
  }

  // Undo = apply the inverse of the latest change. Returns that change, or null.
  undo() {
    const change = this.#history.takeUndo();
    if (!change) return null;
    this.#runSafely(invert(change));
    this.#emit({ type: 'undo', change });
    return change;
  }

  // Redo = apply the undone change again. Returns it, or null.
  redo() {
    const change = this.#history.takeRedo();
    if (!change) return null;
    this.#runSafely(change);
    this.#emit({ type: 'redo', change });
    return change;
  }

  // If a history step can no longer be applied (it should never happen, but
  // data could have changed outside the history), the history is cleared
  // rather than left pointing at records that don't exist.
  #runSafely(change) {
    try {
      this.#run(change);
    } catch (error) {
      this.#history.clear();
      throw error;
    }
  }

  get canUndo() {
    return this.#history.canUndo;
  }

  get canRedo() {
    return this.#history.canRedo;
  }

  get nextUndo() {
    return this.#history.peekUndo();
  }

  get nextRedo() {
    return this.#history.peekRedo();
  }

  #run(change) {
    switch (change.type) {
      case 'add':
        this.#add(change.entity, change.item);
        break;
      case 'remove':
        this.#remove(change.entity, change.item);
        break;
      case 'update':
        // Remove then re-add: if the date changed, the record moves to its new
        // place in the sorted list.
        this.#remove(change.entity, change.before);
        this.#add(change.entity, change.after);
        break;
      case 'batch':
        for (const part of change.changes) {
          this.#run(part);
        }
        break;
      default:
        throw new Error(`Unknown change type: ${change.type}`);
    }
  }

  #add(entity, item) {
    if (entity === 'transaction') {
      this.#addTransaction(Transaction.fromJSON(item));
    } else if (entity === 'budget') {
      this.#addBudget(Budget.fromJSON(item));
    } else {
      throw new Error(`Unknown entity: ${entity}`);
    }
  }

  #remove(entity, item) {
    if (entity === 'transaction') {
      const stored = this.#transactionsById.get(item.id);
      if (!stored) {
        throw new Error(`No transaction with id ${item.id}`);
      }
      this.#transactions.splice(indexOfRecord(this.#transactions, stored), 1);
      this.#transactionsById.delete(stored.id);
    } else if (entity === 'budget') {
      if (!this.#budgets.delete(item.id)) {
        throw new Error(`No budget with id ${item.id}`);
      }
    } else {
      throw new Error(`Unknown entity: ${entity}`);
    }
  }

  // Why throw on a duplicate id: it can only happen through a bug, and failing
  // loudly is better than two records that edits can't tell apart.
  #addTransaction(transaction) {
    if (this.#transactionsById.has(transaction.id)) {
      throw new Error(`Duplicate transaction id ${transaction.id}`);
    }
    insertSorted(this.#transactions, transaction);
    this.#transactionsById.set(transaction.id, transaction);
  }

  #addBudget(budget) {
    if (this.#budgets.has(budget.id)) {
      throw new Error(`A ${budget.category} budget for ${budget.month} already exists`);
    }
    this.#budgets.set(budget.id, budget);
  }

  // ---------- Changes that are not user edits ----------

  // Replaces everything (import, sample data, reset).
  // The undo history is cleared: undoing an edit made before an import would
  // try to change records that no longer exist.
  replaceAll(data, reason = 'replace') {
    this.#load(data);
    this.#history.clear();
    this.#emit({ type: 'replace', reason });
  }

  // Adds automatically generated recurring entries and records how far each
  // template has been generated.
  addGenerated(items, recurringLog) {
    for (const item of items) {
      this.#addTransaction(Transaction.fromJSON(item));
    }
    this.#recurringLog = Object.assign({}, recurringLog);
    this.#emit({ type: 'generated', items });
  }

  updateSettings(patch) {
    this.#settings = Object.assign({}, this.#settings, patch);
    this.#emit({ type: 'settings' });
  }

  // ---------- Listening ----------

  // Returns a function that stops listening.
  subscribe(listener) {
    const listeners = this.#listeners;
    listeners.add(listener);
    return function unsubscribe() {
      listeners.delete(listener);
    };
  }

  #emit(event) {
    for (const listener of this.#listeners) {
      listener(event, this);
    }
  }

  // ---------- Saving ----------

  toJSON() {
    return {
      transactions: this.#transactions.map(function toPlain(t) { return t.toJSON(); }),
      budgets: this.budgets.map(function toPlain(b) { return b.toJSON(); }),
      recurringLog: this.recurringLog,
      settings: this.settings
    };
  }
}
