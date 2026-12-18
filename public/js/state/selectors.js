// Read-only calculations over the state: totals, budgets, reports.
// Pure functions built with map, filter and reduce, tested with node:test.

import { lastMonths } from '../utils/dates.js';

// Every transaction in a month, found with two binary searches.
// "-31" works for every month: no real date sorts after "YYYY-MM-31" within it.
export function transactionsInMonth(state, month) {
  return state.transactionsBetween(`${month}-01`, `${month}-31`);
}

// Income, expenses, net and savings rate for any list of transactions.
export function summarize(transactions) {
  const totals = transactions.reduce(function addUp(sums, t) {
    sums[t.type] += t.amount;
    return sums;
  }, { income: 0, expense: 0 });
  const net = totals.income - totals.expense;
  return {
    income: totals.income,
    expense: totals.expense,
    net,
    savingsRate: savingsRate(totals.income, net),
    count: transactions.length
  };
}

// Net ÷ income, or null when there was no income (shown as "—"), because
// dividing by zero would give Infinity or NaN.
export function savingsRate(income, net) {
  return income > 0 ? net / income : null;
}

// Totals per category in ONE pass: a Map keyed by category gives O(1)
// lookup per transaction (hashing), so this is O(n) instead of O(n × categories).
// Returns the biggest first, each with its share of the total.
export function categoryTotals(transactions, type = 'expense') {
  const byCategory = new Map();
  for (const t of transactions) {
    if (t.type === type) {
      byCategory.set(t.category, (byCategory.get(t.category) || 0) + t.amount);
    }
  }
  const total = Array.from(byCategory.values()).reduce(function sum(a, b) { return a + b; }, 0);
  return Array.from(byCategory, function toRow([category, amount]) {
    return { category, amount, share: total > 0 ? amount / total : 0 };
  }).sort(function biggestFirst(a, b) {
    return b.amount - a.amount || a.category.localeCompare(b.category);
  });
}

// Budget colour rule: below 80% → ok (green), 80–100% → warn (amber), over 100% → over (red).
export const WARN_AT = 0.8;

export function budgetLevel(spent, limit) {
  if (spent > limit) return 'over';
  if (spent >= limit * WARN_AT) return 'warn';
  return 'ok';
}

// Every budget in a month with what was spent against it.
export function budgetProgress(state, month) {
  const spentByCategory = new Map(categoryTotals(transactionsInMonth(state, month), 'expense').map(function pair(row) {
    return [row.category, row.amount];
  }));
  return state.budgetsForMonth(month)
    .map(function withSpending(budget) {
      const spent = spentByCategory.get(budget.category) || 0;
      return {
        budget,
        category: budget.category,
        limit: budget.amount,
        spent,
        remaining: budget.amount - spent,
        ratio: spent / budget.amount,
        level: budgetLevel(spent, budget.amount)
      };
    })
    .sort(function byCategory(a, b) { return a.category.localeCompare(b.category); });
}

export function overBudget(state, month) {
  return budgetProgress(state, month).filter(function isOver(row) { return row.level === 'over'; });
}

// Totals for the last `count` months ending at endMonth (oldest first).
export function monthlySeries(state, endMonth, count = 6) {
  return lastMonths(endMonth, count).map(function summarizeMonth(month) {
    return Object.assign({ month }, summarize(transactionsInMonth(state, month)));
  });
}

// The newest `count` transactions, newest first. The list is sorted oldest
// first, so the newest are simply at the end: no sorting needed.
export function recentTransactions(state, count = 5) {
  return state.transactions.slice(-count).reverse();
}

// "34.5%" or "—". One decimal place, rounded.
export function formatPercent(ratio) {
  if (ratio === null || ratio === undefined || !Number.isFinite(ratio)) {
    return '\u2014';
  }
  return `${(Math.round(ratio * 1000) / 10).toFixed(1).replace(/\.0$/, '')}%`;
}

// ---------- Search and filter ----------

export const EMPTY_FILTERS = Object.freeze({ text: '', type: 'all', category: 'all', from: '', to: '' });

export function hasActiveFilters(filters) {
  return Object.keys(EMPTY_FILTERS).some(function differs(key) {
    return filters[key] !== EMPTY_FILTERS[key];
  });
}

// All filters work together (AND). Order matters for speed: the date range
// comes first because two binary searches shrink the list in O(log n);
// the cheap checks then run only on what's left.
export function filterTransactions(state, filters) {
  const text = filters.text.trim().toLowerCase();
  return state.transactionsBetween(filters.from || null, filters.to || null).filter(function matches(t) {
    if (filters.type !== 'all' && t.type !== filters.type) return false;
    if (filters.category !== 'all' && t.category !== filters.category) return false;
    if (text && !t.note.toLowerCase().includes(text) && !t.category.toLowerCase().includes(text)) return false;
    return true;
  });
}

// Groups a list (oldest first) into days, newest day first, for display.
export function groupByDateNewestFirst(transactions) {
  const groups = [];
  for (let i = transactions.length - 1; i >= 0; i -= 1) {
    const t = transactions[i];
    const last = groups[groups.length - 1];
    if (last && last.date === t.date) {
      last.items.push(t);
    } else {
      groups.push({ date: t.date, items: [t] });
    }
  }
  return groups;
}
