// Ledgerly entry point: connects the pure logic (state, services) to the page.
//
// This is the only module that knows about everything. It:
//   1. loads saved data and builds the AppState,
//   2. saves and re-renders whenever the state changes,
//   3. runs the router, which picks the view to render into <main>,
//   4. gives views a `ctx` object of actions (open the form, delete, …),
//      so views never import storage or touch other views directly.

import { AppState } from './state/AppState.js';
import { createStorage, StorageFullError } from './services/storage.js';
import { buildSampleData } from './services/sampleData.js';
import { generateRecurring } from './services/recurring.js';
import { buildBackup, backupFileName, parseBackup } from './services/importExport.js';
import { createRatesService } from './services/currency.js';
import { convertPaise, formatCurrency } from './utils/money.js';
import { startRouter } from './router.js';
import { todayISO, formatMonthLabel } from './utils/dates.js';
import {
  describeChange, addTransaction, updateTransaction, removeTransaction, addBudget, updateBudget, removeBudget, batch
} from './state/changes.js';
import { showToast, showBanner, removeBanner, confirmDialog, announce } from './views/ui.js';
import { openTransactionForm } from './views/transactionForm.js';
import { openBudgetForm } from './views/budgetForm.js';
import * as dashboard from './views/dashboard.js';
import * as transactions from './views/transactions.js';
import * as budgets from './views/budgets.js';
import * as reports from './views/reports.js';
import * as settings from './views/settings.js';
import * as notFound from './views/notFound.js';

const VIEWS = {
  dashboard,
  transactions,
  budgets,
  reports,
  settings
};

// ---------- 1. Load ----------

// Why a try/catch around just reading `window.localStorage`: in some browsers
// with storage blocked, touching the property itself throws a SecurityError.
function getLocalStorage() {
  try {
    return window.localStorage;
  } catch (error) {
    return null;
  }
}

const localStore = getLocalStorage();
const storage = createStorage(localStore);
const loaded = storage.load();
const state = new AppState(loaded.data || {});

if (loaded.status === 'corrupt') {
  showBanner('load', 'warning',
    `Your saved data couldn\u2019t be read, so Ledgerly started fresh. A copy was kept in this browser (key \u201cledgerly:corrupt-backup\u201d). Details: ${loaded.error.problems.join(' ')}`);
} else if (loaded.status === 'unavailable') {
  showBanner('storage', 'warning',
    'This browser is blocking storage, so changes won\u2019t be kept after you close the tab. Export a backup from Settings to keep your data.');
}

// ---------- 2. Save and re-render on every change ----------

function save() {
  try {
    storage.save(state.toJSON());
    removeBanner('storage');
  } catch (error) {
    showBanner('storage', 'error', error instanceof StorageFullError
      ? 'Browser storage is full, so your latest change wasn\u2019t saved. Export a backup from Settings, then delete old entries.'
      : 'Changes can\u2019t be saved in this browser (storage is blocked). Export a backup from Settings to keep your data.');
  }
}

let currentRoute = null;

// Exchange rates (display only). Re-render the screens that show converted
// totals whenever the rates' state changes (loading → ready, offline…).
const RATE_ROUTES = new Set(['dashboard', 'reports', 'settings']);
const rates = createRatesService({
  // Wrapped so fetch is always called on window (calling a detached
  // window.fetch on another object throws "Illegal invocation").
  fetchFn: function fetchFromWindow(url) { return window.fetch(url); },
  backend: localStore,
  isOnline: function isOnline() { return navigator.onLine !== false; }
});
rates.subscribe(function onRatesChange() {
  if (RATE_ROUTES.has(currentRoute)) renderRoute(currentRoute, false);
});

// Adds any monthly entries that are due (see services/recurring.js).
// Safe to run any number of times: it never adds the same month twice.
function runRecurring(announceResult) {
  const result = generateRecurring(state.transactions, state.recurringLog, todayISO());
  if (!result.changed) return;
  state.addGenerated(result.items, result.log);
  if (announceResult && result.items.length > 0) {
    const names = Array.from(new Set(result.items.map(function name(t) { return t.category; }))).join(', ');
    showToast(`Added ${result.items.length} monthly ${result.items.length === 1 ? 'entry' : 'entries'}: ${names}.`);
  }
}

state.subscribe(function onStateChange() {
  save();
  updateHistoryButtons();
  if (currentRoute) {
    renderRoute(currentRoute, false);
  }
});

// ---------- Undo / redo ----------

const undoButton = document.getElementById('undo-button');
const redoButton = document.getElementById('redo-button');

// The buttons are disabled when there's nothing to undo/redo, and their
// accessible name says what they would undo ("Undo: Deleted: Rent, ₹15,000").
// The name starts with the visible word, as WCAG 2.5.3 asks.
function updateHistoryButtons() {
  undoButton.disabled = !state.canUndo;
  redoButton.disabled = !state.canRedo;
  undoButton.title = state.canUndo ? `Undo: ${describeChange(state.nextUndo)}` : 'Nothing to undo';
  redoButton.title = state.canRedo ? `Redo: ${describeChange(state.nextRedo)}` : 'Nothing to redo';
  undoButton.setAttribute('aria-label', undoButton.title.replace('Nothing to undo', 'Undo'));
  redoButton.setAttribute('aria-label', redoButton.title.replace('Nothing to redo', 'Redo'));
}

function undo() {
  const change = state.undo();
  if (change) showToast(`Undone: ${describeChange(change)}`, { actionLabel: 'Redo', onAction: redo });
}

function redo() {
  const change = state.redo();
  if (change) showToast(`Redone: ${describeChange(change)}`, { actionLabel: 'Undo', onAction: undo });
}

undoButton.addEventListener('click', undo);
redoButton.addEventListener('click', redo);

// Shortcuts: Ctrl/Cmd+Z undo; Ctrl/Cmd+Shift+Z or Ctrl+Y redo. Ignored while
// typing in a field (there, Ctrl+Z should undo the typing, as usual) and
// while a dialog is open.
function isTypingTarget(target) {
  return target instanceof HTMLElement &&
    (target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName));
}

document.addEventListener('keydown', function onShortcut(event) {
  if (!(event.ctrlKey || event.metaKey) || event.altKey) return;
  if (isTypingTarget(event.target) || document.querySelector('dialog[open]')) return;
  const key = event.key.toLowerCase();
  if (key === 'z' && !event.shiftKey) {
    event.preventDefault();
    undo();
  } else if ((key === 'z' && event.shiftKey) || (key === 'y' && event.ctrlKey && !event.metaKey)) {
    event.preventDefault();
    redo();
  }
});

// ---------- 3. Render the current route ----------

const main = document.getElementById('main');

// Re-rendering replaces the view's elements, so the focused button would
// disappear. Before re-rendering we remember it by id or data-focus-key,
// then focus the new element with the same key. If that element is gone
// (its row was deleted), focus moves to the same kind of button on the next
// row, then the previous row, then the page heading, so keyboard users
// never get dropped back at the top of the page.
function focusSelector(element) {
  if (element.id) return `#${CSS.escape(element.id)}`;
  if (element.dataset.focusKey) return `[data-focus-key="${CSS.escape(element.dataset.focusKey)}"]`;
  return null;
}

// A view action can name where focus should go after the next render
// (e.g. after setting a budget, its new Edit button). Used once, then cleared.
let pendingFocus = null;

function rememberFocus() {
  if (pendingFocus) {
    const target = [pendingFocus];
    pendingFocus = null;
    return target.concat(rememberFocusFromActive());
  }
  return rememberFocusFromActive();
}

function rememberFocusFromActive() {
  const active = document.activeElement;
  if (!active || active === main || !main.contains(active)) return [];
  const own = focusSelector(active);
  if (!own) return ['#page-title'];
  const candidates = [own];
  const key = active.dataset.focusKey;
  if (key) {
    // Same action on neighbouring rows: "delete-t-abc" → other "delete-…" keys.
    const action = key.split('-')[0];
    const peers = Array.from(main.querySelectorAll(`[data-focus-key^="${action}-"]`));
    const index = peers.indexOf(active);
    for (const peer of peers.slice(index + 1).concat(peers.slice(0, index).reverse())) {
      candidates.push(focusSelector(peer));
    }
  }
  candidates.push('#page-title');
  return candidates;
}

function restoreFocus(candidates) {
  for (const selector of candidates) {
    const target = main.querySelector(selector);
    if (target) {
      target.focus({ preventScroll: true });
      return;
    }
  }
}

function renderRoute(name, isNavigation) {
  const view = VIEWS[name] || notFound;
  const focusCandidates = isNavigation ? [] : rememberFocus();

  main.replaceChildren();
  view.render(main, ctx, name);
  document.title = `${view.title} \u00b7 Ledgerly`;

  document.querySelectorAll('.main-nav a').forEach(function markCurrent(link) {
    if (link.dataset.route === name) {
      link.setAttribute('aria-current', 'page');
    } else {
      link.removeAttribute('aria-current');
    }
  });

  if (isNavigation) {
    // Like a real page load: start at the top and tell screen readers where we are.
    window.scrollTo(0, 0);
    const heading = document.getElementById('page-title');
    if (heading && currentRoute !== null) heading.focus();
  } else {
    restoreFocus(focusCandidates);
  }
  currentRoute = name;
}

// ---------- 4. Actions views can call ----------

const ctx = {
  state,

  // A function, not a value: the app may stay open past midnight.
  today: function today() {
    return todayISO();
  },

  rates,

  // Converted amount for display, e.g. "≈ $1,234.56", or null when the
  // display currency is INR or no rate is available.
  convert: function convert(paise) {
    const currency = state.settings.currency;
    const rate = rates.rateFor(currency);
    return rate ? `≈ ${formatCurrency(convertPaise(paise, rate), currency)}` : null;
  },

  setCurrency: function setCurrency(code) {
    state.updateSettings({ currency: code });
    if (code !== 'INR') rates.load();
  },

  retryRates: function retryRates() {
    // The Retry button disappears once rates load; keep focus nearby.
    pendingFocus = '#currency-select';
    rates.load(true);
  },

  // Opens the add form (no argument) or the edit form (a transaction).
  openTransactionForm: function openForm(existing) {
    openTransactionForm({
      existing,
      today: todayISO(),
      onSave: function save(before, after) {
        ctx.applyChange(before ? updateTransaction(before, after) : addTransaction(after));
      }
    });
  },

  // Why no "Are you sure?": every delete can be undone (toast, button, Ctrl+Z),
  // which is faster for the user and just as safe.
  deleteTransaction: function deleteTransaction(transaction) {
    ctx.applyChange(removeTransaction(transaction), transaction.recurring ? 'Future monthly entries stopped.' : '');
  },

  // Every user edit ends here: apply it, then confirm it in a toast with Undo.
  // Screen readers hear e.g. "Deleted: Rent, ₹15,000. Undo with Control+Z."
  applyChange: function applyChange(change, extraMessage = '') {
    state.apply(change);
    const message = `${describeChange(change)}${extraMessage ? `. ${extraMessage}` : ''}`;
    showToast(message, {
      actionLabel: 'Undo',
      onAction: undo,
      announcement: `${message}. Undo with Control+Z, or the Undo button.`
    });
  },

  exportBackup: function exportBackup() {
    const json = JSON.stringify(buildBackup(state), null, 2);
    // A Blob turns the text into a file in memory; a temporary link with the
    // download attribute saves it. The object URL is released afterwards.
    const url = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = backupFileName(todayISO());
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(function release() { URL.revokeObjectURL(url); }, 1000);
    showToast(`Backup downloaded: ${link.download}`);
  },

  // Returns a message for the Settings view, or null if the user cancelled.
  importBackup: async function importBackup(text) {
    const result = parseBackup(text);
    if (!result.ok) {
      return { ok: false, text: 'The file has problems:', errors: result.errors, errorCount: result.errorCount };
    }
    const incoming = `${result.data.transactions.length} transactions and ${result.data.budgets.length} budgets`;
    const confirmed = await confirmDialog({
      title: 'Replace all current data?',
      message: [
        `The backup contains ${incoming}${result.exportedAt ? ` (exported ${new Date(result.exportedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' })})` : ''}.`,
        `Your current ${state.transactionCount} transactions and ${state.budgets.length} budgets will be replaced, and the undo history cleared.`
      ],
      confirmLabel: 'Replace all data',
      danger: true
    });
    if (!confirmed) return null;
    state.replaceAll(result.data, 'import');
    transactions.resetFilters();
    runRecurring(false);
    if (state.settings.currency !== 'INR') rates.load();
    announce(`Backup restored: ${incoming}.`);
    return { ok: true, text: `Backup restored: ${incoming}.` };
  },

  resetAllData: async function resetAllData() {
    const confirmed = await confirmDialog({
      title: 'Delete all data?',
      message: [
        `This deletes ${state.transactionCount} transactions, ${state.budgets.length} budgets and your settings from this browser.`,
        'It can\u2019t be undone. Export a backup first if you might need them.'
      ],
      confirmLabel: 'Delete everything',
      danger: true
    });
    if (!confirmed) return;
    state.replaceAll({}, 'reset');
    transactions.resetFilters();
    showToast('All data deleted. Ledgerly is empty.');
  },

  openBudgetForm: function openForm(month, category, existing, spent) {
    openBudgetForm({
      month, category, existing, spent,
      onSave: function save(before, after) {
        pendingFocus = `[data-focus-key="editbudget-${CSS.escape(category)}"]`;
        ctx.applyChange(before ? updateBudget(before, after) : addBudget(after));
      }
    });
  },

  removeBudget: function removeBudgetAction(budget) {
    ctx.applyChange(removeBudget(budget));
  },

  // One batch change, so a single Undo removes every copied budget.
  copyBudgets: function copyBudgets(fromBudgets, toMonth) {
    const label = `Copied ${fromBudgets.length} budget${fromBudgets.length === 1 ? '' : 's'} to ${formatMonthLabel(toMonth)}`;
    ctx.applyChange(batch(fromBudgets.map(function copy(b) {
      return addBudget({ id: `${toMonth}:${b.category}`, month: toMonth, category: b.category, amount: b.amount });
    }), label));
  },

  loadSampleData: async function loadSampleData() {
    if (!state.isEmpty) {
      const ok = await confirmDialog({
        title: 'Replace your data with sample data?',
        message: 'All current transactions and budgets will be replaced. Export a backup first if you want to keep them.',
        confirmLabel: 'Replace with sample data',
        danger: true
      });
      if (!ok) return;
    }
    // Keep the user's settings (e.g. display currency) when swapping data.
    state.replaceAll(Object.assign(buildSampleData(todayISO()), { settings: state.settings }), 'sample');
    transactions.resetFilters();
    runRecurring(false); // fills in the later months of salary, rent and broadband
    showToast('Sample data loaded: about three months of entries and budgets.');
  }
};

// The skip link points at #main, but in a hash router that would look like a
// route change. So it moves focus itself and leaves the URL alone.
document.getElementById('skip-link').addEventListener('click', function skipToMain(event) {
  event.preventDefault();
  main.focus();
});

// Only fetch rates when they're needed (a non-INR display currency).
if (state.settings.currency !== 'INR') rates.load();
// Coming back online: try again automatically.
window.addEventListener('online', function onOnline() {
  if (state.settings.currency !== 'INR') rates.load(true);
});

// Catch up recurring entries before the first render, so the first screen
// already includes this month's salary, rent and so on.
runRecurring(true);

// A tab left open past midnight (or past the 1st) catches up when it's looked at again.
document.addEventListener('visibilitychange', function onVisible() {
  if (document.visibilityState === 'visible') runRecurring(true);
});

updateHistoryButtons();

startRouter(function onRoute(name) {
  renderRoute(name, true);
});
