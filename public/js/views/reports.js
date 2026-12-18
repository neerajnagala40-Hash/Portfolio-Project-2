// Reports: a month's totals, spending by category and the last 6 months.
//
// Charts are tables. Each table row holds the numbers and a CSS bar, so the
// same element is both the chart (for sighted users) and the accessible
// data (for screen readers): no separate "hidden table" to keep in sync.

import { el } from './dom.js';
import { pageHeader, tile, bar, monthSwitcher } from './components.js';
import { currencyControl } from './currencyControl.js';
import { summarize, transactionsInMonth, categoryTotals, monthlySeries, formatPercent } from '../state/selectors.js';
import { formatINR } from '../utils/money.js';
import { monthOf, formatMonthLabel, formatShortMonth } from '../utils/dates.js';

export const title = 'Reports';

let viewedMonth = null;

function signedINR(paise) {
  return `${paise < 0 ? '\u2212' : ''}${formatINR(Math.abs(paise))}`;
}

function breakdownTable(rows, type, month) {
  const total = rows.reduce(function sum(acc, row) { return acc + row.amount; }, 0);
  const noun = type === 'expense' ? 'Spending' : 'Income';
  if (rows.length === 0) {
    return el('p', { class: 'muted', style: { padding: '1rem' } }, `No ${type === 'expense' ? 'expenses' : 'income'} in ${formatMonthLabel(month)}.`);
  }
  return el('div', { class: 'table-wrap' },
    el('table', { class: 'data-table' },
      el('caption', { class: 'visually-hidden' }, `${noun} by category, ${formatMonthLabel(month)}`),
      el('thead', null, el('tr', null,
        el('th', { scope: 'col' }, 'Category'),
        el('th', { scope: 'col', class: 'num' }, 'Amount'),
        el('th', { scope: 'col', class: 'num' }, 'Share'),
        el('th', { scope: 'col', class: 'data-table__bar' }, el('span', { class: 'visually-hidden' }, 'Bar'))
      )),
      el('tbody', null, rows.map(function toRow(row) {
        return el('tr', null,
          el('th', { scope: 'row' }, row.category),
          el('td', { class: 'num' }, formatINR(row.amount)),
          el('td', { class: 'num' }, formatPercent(row.share)),
          el('td', { class: 'data-table__bar' }, bar(row.share, type))
        );
      })),
      el('tfoot', null, el('tr', null,
        el('th', { scope: 'row' }, 'Total'),
        el('td', { class: 'num' }, formatINR(total)),
        el('td', { class: 'num' }, '100%'),
        el('td', null)
      ))
    )
  );
}

function trendTable(series) {
  // Bars share one scale: the biggest income or expense in the 6 months.
  const max = series.reduce(function biggest(acc, m) { return Math.max(acc, m.income, m.expense); }, 0);
  function cell(amount, variant) {
    return el('td', { class: 'num' },
      el('div', { class: 'stack', style: { gap: '0.25rem', minWidth: '5.5rem' } },
        formatINR(amount),
        bar(max ? amount / max : 0, variant, true)
      )
    );
  }
  return el('div', {
    class: 'table-wrap',
    // Focusable so keyboard users can scroll it sideways on small screens.
    tabindex: '0', role: 'region', 'aria-labelledby': 'trend-title'
  },
  el('table', { class: 'data-table' },
    el('caption', { class: 'visually-hidden' }, 'Income and expenses for the last 6 months'),
    el('thead', null, el('tr', null,
      el('th', { scope: 'col' }, 'Month'),
      el('th', { scope: 'col', class: 'num' }, 'Income'),
      el('th', { scope: 'col', class: 'num' }, 'Expenses'),
      el('th', { scope: 'col', class: 'num' }, 'Net'),
      el('th', { scope: 'col', class: 'num' }, 'Saved')
    )),
    el('tbody', null, series.map(function toRow(m) {
      return el('tr', null,
        el('th', { scope: 'row' }, el('abbr', { title: formatMonthLabel(m.month), style: { textDecoration: 'none' } }, formatShortMonth(m.month))),
        cell(m.income, 'income'),
        cell(m.expense, 'expense'),
        el('td', { class: `num ${m.net < 0 ? 'amount--expense' : ''}` }, signedINR(m.net)),
        el('td', { class: 'num' }, formatPercent(m.savingsRate))
      );
    }))
  )
  );
}

export function render(main, ctx) {
  const currentMonth = monthOf(ctx.today());
  if (!viewedMonth) viewedMonth = currentMonth;
  const month = viewedMonth;

  function changeMonth(next) {
    const activeId = document.activeElement && document.activeElement.id;
    viewedMonth = next;
    main.replaceChildren();
    render(main, ctx);
    if (activeId && document.getElementById(activeId)) document.getElementById(activeId).focus();
  }

  const monthTransactions = transactionsInMonth(ctx.state, month);
  const summary = summarize(monthTransactions);

  main.append(
    pageHeader({
      title: 'Reports',
      subtitle: 'Totals, where the money went, and how months compare.',
      actions: monthSwitcher(month, changeMonth, 'report-month')
    }),
    currencyControl(ctx),
    el('section', { class: 'section', 'aria-labelledby': 'report-summary-title' },
      el('h2', { id: 'report-summary-title', class: 'section__header' }, formatMonthLabel(month)),
      el('div', { class: 'tiles' },
        tile({ label: 'Income', value: formatINR(summary.income), valueClass: 'amount--income', converted: ctx.convert(summary.income) }),
        tile({ label: 'Expenses', value: formatINR(summary.expense), valueClass: 'amount--expense', converted: ctx.convert(summary.expense) }),
        tile({ label: 'Net', value: signedINR(summary.net), valueClass: summary.net < 0 ? 'amount--expense' : '', converted: ctx.convert(summary.net) }),
        tile({ label: 'Savings rate', value: formatPercent(summary.savingsRate), hint: summary.savingsRate === null ? 'No income this month' : `${summary.count} transactions` })
      )
    ),
    el('div', { class: 'grid-2 section' },
      el('section', { class: 'card card--flush', 'aria-labelledby': 'spend-title' },
        el('h2', { id: 'spend-title', style: { padding: '1rem 1rem 0.5rem' } }, 'Spending by category'),
        breakdownTable(categoryTotals(monthTransactions, 'expense'), 'expense', month)
      ),
      el('section', { class: 'card card--flush', 'aria-labelledby': 'income-title' },
        el('h2', { id: 'income-title', style: { padding: '1rem 1rem 0.5rem' } }, 'Income by category'),
        breakdownTable(categoryTotals(monthTransactions, 'income'), 'income', month)
      )
    ),
    el('section', { class: 'section card card--flush', 'aria-labelledby': 'trend-title' },
      el('h2', { id: 'trend-title', style: { padding: '1rem 1rem 0.5rem' } }, `Last 6 months to ${formatMonthLabel(month)}`),
      el('p', { class: 'scroll-hint', 'aria-hidden': 'true' }, 'Scroll the table sideways to see Net and Saved →'),
      trendTable(monthlySeries(ctx.state, month, 6))
    )
  );
}
