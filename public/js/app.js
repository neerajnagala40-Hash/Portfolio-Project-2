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
import { createRatesService } from './services/currency.js';
import { convertPaise, formatCurrency } from './utils/money.js';
import { startRouter } from './router.js';
import { todayISO, formatMonthLabel } from './utils/dates.js';
import {
  describeChange, addTransaction, updateTransaction, removeTransaction, addBudget, updateBudget, removeBudget, batch
} from './state/changes.js';
import { showToast, showBanner, removeBanner, confirmDialog } from './views/ui.js';
import { openTransactionForm } from './views/transactionForm.js';
import { openBudgetForm } from './views/budgetForm.js';
import * as dashboard from './views/dashboard.js';
import * as transactions from './views/transactions.js';
import * as budgets from './views/budgets.js';
import * as reports from './views/reports.js';
import * as notFound from './views/notFound.js';
import { makePlaceholder } from './views/placeholder.js';

const VIEWS = {
  dashboard,
  transactions,
  budgets,
  reports,
  settings: makePlaceholder('Settings', 6)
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
  if (currentRoute) {
    renderRoute(currentRoute, false);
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

  // Every user edit ends here: apply it, then confirm it in a toast.
  applyChange: function applyChange(change, extraMessage = '') {
    state.apply(change);
    showToast(`${describeChange(change)}${extraMessage ? `. ${extraMessage}` : ''}`);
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

startRouter(function onRoute(name) {
  renderRoute(name, true);
});
