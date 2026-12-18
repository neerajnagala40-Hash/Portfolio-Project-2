// Budgets: a monthly limit per expense category, with progress bars.

import { el, icon } from './dom.js';
import { pageHeader, bar } from './components.js';
import { budgetProgress, transactionsInMonth, categoryTotals, formatPercent } from '../state/selectors.js';
import { EXPENSE_CATEGORIES } from '../models/categories.js';
import { formatINR } from '../utils/money.js';
import { monthOf, addMonths, formatMonthLabel } from '../utils/dates.js';

export const title = 'Budgets';

// The month being viewed. Module-level so it survives moving between pages.
let viewedMonth = null;

const LEVEL_TEXT = { ok: 'On track', warn: 'Near limit', over: 'Over budget' };

export function monthSwitcher(month, onChange, idPrefix) {
  return el('div', { class: 'month-switcher', role: 'group', 'aria-label': 'Choose month' },
    el('button', {
      type: 'button', class: 'btn btn--ghost btn--small', id: `${idPrefix}-prev`,
      'aria-label': `Previous month, ${formatMonthLabel(addMonths(month, -1))}`,
      onClick: function previous() { onChange(addMonths(month, -1)); }
    }, icon('chevronLeft')),
    // aria-live: hearing the new month confirms the button worked.
    el('p', { class: 'month-switcher__label', 'aria-live': 'polite' }, formatMonthLabel(month)),
    el('button', {
      type: 'button', class: 'btn btn--ghost btn--small', id: `${idPrefix}-next`,
      'aria-label': `Next month, ${formatMonthLabel(addMonths(month, 1))}`,
      onClick: function next() { onChange(addMonths(month, 1)); }
    }, icon('chevronRight'))
  );
}

function budgetRow(row, ctx, month) {
  const { category, limit, spent, remaining, ratio, level } = row;
  const detail = level === 'over'
    ? `Over by ${formatINR(spent - limit)}`
    : `${formatINR(remaining)} left`;
  return el('li', { class: 'budget-row' },
    el('div', { class: 'budget-row__top' },
      el('p', { class: 'budget-row__name' },
        category,
        el('span', { class: `badge badge--${level}` }, LEVEL_TEXT[level])
      ),
      el('div', { class: 'budget-row__actions' },
        el('button', {
          type: 'button', class: 'btn btn--ghost btn--small', 'data-focus-key': `editbudget-${category}`,
          'aria-label': `Edit ${category} budget`,
          onClick: function edit() { ctx.openBudgetForm(month, category, row.budget, spent); }
        }, icon('edit'), el('span', { 'aria-hidden': 'true' }, 'Edit')),
        el('button', {
          type: 'button', class: 'btn btn--ghost btn--small', 'data-focus-key': `removebudget-${category}`,
          'aria-label': `Remove ${category} budget`,
          onClick: function remove() { ctx.removeBudget(row.budget); }
        }, icon('trash'), el('span', { 'aria-hidden': 'true' }, 'Remove'))
      )
    ),
    el('p', { class: 'budget-row__numbers' },
      `${formatINR(spent)} of ${formatINR(limit)} (${formatPercent(ratio)}) \u00b7 `,
      el('strong', { class: level === 'over' ? 'amount--expense' : '' }, detail)
    ),
    bar(ratio, level)
  );
}

export function render(main, ctx) {
  const currentMonth = monthOf(ctx.today());
  if (!viewedMonth) viewedMonth = currentMonth;
  const month = viewedMonth;

  // Re-render for the new month, keeping focus on the arrow button pressed.
  function changeMonth(next) {
    const activeId = document.activeElement && document.activeElement.id;
    viewedMonth = next;
    main.replaceChildren();
    render(main, ctx);
    if (activeId && document.getElementById(activeId)) document.getElementById(activeId).focus();
  }

  const rows = budgetProgress(ctx.state, month);
  const budgeted = new Set(rows.map(function name(r) { return r.category; }));
  const spentByCategory = new Map(categoryTotals(transactionsInMonth(ctx.state, month), 'expense').map(function pair(r) { return [r.category, r.amount]; }));
  const unbudgeted = EXPENSE_CATEGORIES.filter(function missing(c) { return !budgeted.has(c); });

  const previousMonth = addMonths(month, -1);
  const toCopy = ctx.state.budgetsForMonth(previousMonth).filter(function notSetYet(b) { return !budgeted.has(b.category); });

  const totalLimit = rows.reduce(function sum(total, r) { return total + r.limit; }, 0);
  const totalSpent = rows.reduce(function sum(total, r) { return total + r.spent; }, 0);
  const overCount = rows.filter(function over(r) { return r.level === 'over'; }).length;

  main.append(
    pageHeader({
      title: 'Budgets',
      subtitle: 'A monthly spending limit for each expense category.',
      actions: monthSwitcher(month, changeMonth, 'budget-month')
    })
  );

  main.append(el('div', { class: 'tiles' },
    el('div', { class: 'card tile' }, el('p', { class: 'tile__label' }, 'Budgeted'), el('p', { class: 'tile__value' }, formatINR(totalLimit))),
    el('div', { class: 'card tile' }, el('p', { class: 'tile__label' }, 'Spent in budgeted categories'), el('p', { class: 'tile__value' }, formatINR(totalSpent))),
    el('div', { class: 'card tile' }, el('p', { class: 'tile__label' }, 'Left'), el('p', { class: `tile__value ${totalLimit - totalSpent < 0 ? 'amount--expense' : ''}` }, `${totalLimit - totalSpent < 0 ? '\u2212' : ''}${formatINR(Math.abs(totalLimit - totalSpent))}`)),
    el('div', { class: 'card tile' }, el('p', { class: 'tile__label' }, 'Over budget'), el('p', { class: `tile__value ${overCount ? 'amount--expense' : ''}` }, overCount === 1 ? '1 category' : `${overCount} categories`))
  ));

  if (toCopy.length > 0) {
    main.append(el('div', { class: 'banner banner--info' },
      el('p', { class: 'banner__text' }, `${formatMonthLabel(previousMonth)} had ${toCopy.length} budget${toCopy.length === 1 ? '' : 's'} not set for ${formatMonthLabel(month)}.`),
      el('button', {
        type: 'button', class: 'btn btn--secondary btn--small', id: 'copy-budgets',
        onClick: function copy() { ctx.copyBudgets(toCopy, month); }
      }, icon('copy'), `Copy from ${formatMonthLabel(previousMonth)}`)
    ));
  }

  main.append(el('section', { class: 'section', 'aria-labelledby': 'set-title' },
    el('div', { class: 'section__header' }, el('h2', { id: 'set-title' }, `Budgets for ${formatMonthLabel(month)}`)),
    rows.length === 0
      ? el('div', { class: 'card empty-state' }, el('p', null, 'No budgets for this month yet. Set one for any category below.'))
      : el('ul', { class: 'card card--flush', style: { listStyle: 'none', margin: '0' } }, rows.map(function toRow(row) { return budgetRow(row, ctx, month); }))
  ));

  if (unbudgeted.length > 0) {
    main.append(el('section', { class: 'section', 'aria-labelledby': 'unset-title' },
      el('div', { class: 'section__header' }, el('h2', { id: 'unset-title' }, 'No budget set')),
      el('ul', { class: 'card card--flush', style: { listStyle: 'none', margin: '0' } },
        unbudgeted.map(function toRow(category) {
          const spent = spentByCategory.get(category) || 0;
          return el('li', { class: 'budget-row' },
            el('div', { class: 'budget-row__top' },
              el('div', null,
                el('p', { class: 'budget-row__name' }, category),
                el('p', { class: 'budget-row__numbers' }, `${formatINR(spent)} spent`)
              ),
              el('button', {
                type: 'button', class: 'btn btn--secondary btn--small', 'data-focus-key': `setbudget-${category}`,
                'aria-label': `Set ${category} budget`,
                onClick: function setBudget() { ctx.openBudgetForm(month, category, null, spent); }
              }, icon('plus'), el('span', { 'aria-hidden': 'true' }, 'Set budget'))
            )
          );
        })
      )
    ));
  }
}
