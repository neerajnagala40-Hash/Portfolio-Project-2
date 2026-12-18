// Dashboard: this month at a glance.

import { el } from './dom.js';
import { pageHeader, tile, sectionHeader, bar, transactionRow, addTransactionButton } from './components.js';
import { summarize, transactionsInMonth, categoryTotals, overBudget, recentTransactions, formatPercent } from '../state/selectors.js';
import { formatINR } from '../utils/money.js';
import { monthOf, formatMonthLabel } from '../utils/dates.js';

export const title = 'Dashboard';

function welcomeCard(ctx) {
  return el('section', { class: 'card welcome', 'aria-labelledby': 'welcome-title' },
    el('h2', { id: 'welcome-title', text: 'Welcome to Ledgerly' }),
    el('p', null, 'Track income and expenses, set monthly budgets and see where your money goes. Everything stays in this browser: no account, no server.'),
    el('p', { class: 'muted text-sm' }, 'New here? Load about three months of example data to explore every feature. You can reset it any time from Settings.'),
    el('div', { class: 'welcome__actions' },
      el('button', { type: 'button', class: 'btn btn--primary', 'data-focus-key': 'load-sample', onClick: function load() { ctx.loadSampleData(); } }, 'Load sample data'),
      el('button', { type: 'button', class: 'btn btn--secondary', onClick: function startEmpty() { ctx.openTransactionForm(); } }, 'Start empty: add a transaction')
    )
  );
}

function overBudgetAlerts(rows) {
  if (rows.length === 0) return null;
  return el('section', { class: 'section', 'aria-labelledby': 'alerts-title' },
    el('h2', { id: 'alerts-title', class: 'visually-hidden', text: 'Budget warnings' }),
    el('ul', { class: 'alert-list' },
      rows.map(function toAlert(row) {
        return el('li', { class: 'banner banner--error' },
          el('p', { class: 'banner__text' },
            el('strong', null, `${row.category} is over budget`),
            ` by ${formatINR(row.spent - row.limit)} (spent ${formatINR(row.spent)} of ${formatINR(row.limit)}).`
          ),
          el('a', { href: '#/budgets', class: 'btn btn--secondary btn--small' }, 'View budgets')
        );
      })
    )
  );
}

function topCategories(rows) {
  const top = rows.slice(0, 5);
  return el('section', { class: 'section card', 'aria-labelledby': 'top-title' },
    sectionHeader('Top spending this month', 'top-title', el('a', { href: '#/reports', class: 'text-sm' }, 'Full report')),
    top.length === 0
      ? el('p', { class: 'muted' }, 'No expenses recorded this month yet.')
      : el('ul', { class: 'stack', style: { listStyle: 'none', padding: '0' } },
        top.map(function toRow(row) {
          return el('li', { class: 'stack', style: { gap: '0.375rem' } },
            el('div', { class: 'budget-row__top' },
              el('span', { class: 'budget-row__name' }, row.category),
              el('span', { class: 'budget-row__numbers' }, `${formatINR(row.amount)} · ${formatPercent(row.share)}`)
            ),
            bar(row.share, 'expense', true)
          );
        })
      )
  );
}

function recentList(ctx) {
  const recent = recentTransactions(ctx.state, 5);
  return el('section', { class: 'section card card--flush', 'aria-labelledby': 'recent-title' },
    el('div', { style: { padding: '1rem 1rem 0.5rem' } },
      sectionHeader('Recent transactions', 'recent-title', el('a', { href: '#/transactions', class: 'text-sm' }, 'See all'))
    ),
    recent.length === 0
      ? el('p', { class: 'muted', style: { padding: '0 1rem 1rem' } }, 'Nothing yet.')
      : el('ul', { class: 'tx-list' }, recent.map(function toRow(t) { return transactionRow(t, ctx); }))
  );
}

export function render(main, ctx) {
  const month = monthOf(ctx.today());
  const summary = summarize(transactionsInMonth(ctx.state, month));

  main.append(pageHeader({
    title: 'Dashboard',
    subtitle: `${formatMonthLabel(month)} at a glance`,
    actions: addTransactionButton(ctx)
  }));

  if (ctx.state.isEmpty) {
    main.append(welcomeCard(ctx));
  }

  main.append(
    el('section', { 'aria-labelledby': 'summary-title' },
      el('h2', { id: 'summary-title', class: 'visually-hidden', text: `Summary for ${formatMonthLabel(month)}` }),
      el('div', { class: 'tiles' },
        tile({ label: 'Income', value: formatINR(summary.income), valueClass: 'amount--income', converted: ctx.convert(summary.income) }),
        tile({ label: 'Expenses', value: formatINR(summary.expense), valueClass: 'amount--expense', converted: ctx.convert(summary.expense) }),
        tile({
          label: 'Net balance',
          value: `${summary.net < 0 ? '\u2212' : ''}${formatINR(Math.abs(summary.net))}`,
          valueClass: summary.net < 0 ? 'amount--expense' : '',
          converted: ctx.convert(summary.net)
        }),
        tile({ label: 'Savings rate', value: formatPercent(summary.savingsRate), hint: summary.savingsRate === null ? 'No income this month yet' : 'Net ÷ income' })
      )
    ),
    overBudgetAlerts(overBudget(ctx.state, month)) || '',
    el('div', { class: 'grid-2 section' },
      recentList(ctx),
      topCategories(categoryTotals(transactionsInMonth(ctx.state, month), 'expense'))
    )
  );
}
