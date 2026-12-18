// Small building blocks shared by several views.

import { el, icon } from './dom.js';
import { announce } from './ui.js';
import { formatINR, formatSignedINR } from '../utils/money.js';
import { formatDisplayDate, formatMonthLabel, addMonths } from '../utils/dates.js';

// Every view starts with this. The <h1> gets tabindex="-1" so the router can
// move focus to it after a route change (screen-reader users then hear the
// new page's name, as they would after a full page load).
export function pageHeader({ title, subtitle, actions }) {
  return el('div', { class: 'page-header' },
    el('div', { class: 'page-header__text' },
      el('h1', { id: 'page-title', tabindex: '-1', text: title }),
      subtitle ? el('p', { class: 'page-header__subtitle' }, subtitle) : null
    ),
    actions ? el('div', { class: 'page-header__actions' }, actions) : null
  );
}

// A summary tile. `converted` is an optional "≈ $1,234.56" line.
export function tile({ label, value, hint, valueClass, converted }) {
  return el('div', { class: 'card tile' },
    el('p', { class: 'tile__label' }, label),
    el('p', { class: `tile__value ${valueClass || ''}` }, value),
    converted ? el('p', { class: 'converted' }, converted) : null,
    hint ? el('p', { class: 'tile__hint' }, hint) : null
  );
}

export function sectionHeader(title, id, extra) {
  return el('div', { class: 'section__header' },
    el('h2', { id, text: title }),
    extra || null
  );
}

// A bar drawn with CSS: the width is the percentage. Capped at 100% so an
// over-budget bar fills the track instead of overflowing it.
export function bar(ratio, variant, thin = false) {
  const percent = Math.max(0, Math.min(1, ratio)) * 100;
  return el('div', { class: `bar${thin ? ' bar--thin' : ''}`, 'aria-hidden': 'true' },
    el('div', { class: `bar__fill bar__fill--${variant}`, style: { width: `${percent}%` } })
  );
}

export function addTransactionButton(ctx, label = 'Add transaction') {
  return el('button', {
    type: 'button',
    class: 'btn btn--primary',
    'data-focus-key': 'add-transaction',
    onClick: function openForm() { ctx.openTransactionForm(); }
  }, icon('plus'), label);
}

// One transaction as a list row. Edit/Delete buttons get a full accessible
// name ("Edit Food, ₹250 on 10 Dec 2026"), because a screen-reader user
// browsing buttons would otherwise hear "Edit, Edit, Edit".
export function transactionRow(t, ctx, options = {}) {
  const description = `${t.category}, ${formatINR(t.amount)} on ${formatDisplayDate(t.date)}`;
  // Lists grouped under a date heading hide the date on each row.
  const meta = [options.showDate === false ? '' : formatDisplayDate(t.date), t.note].filter(Boolean).join(' \u00b7 ');
  return el('li', { class: 'tx' },
    el('div', { class: 'tx__main' },
      el('p', { class: 'tx__title' },
        t.category,
        t.recurring ? el('span', { class: 'badge badge--recurring', title: 'Repeats every month' }, icon('repeat'), 'Monthly') : null,
        t.templateId ? el('span', { class: 'badge', title: 'Added automatically from a monthly entry' }, 'Auto') : null
      ),
      meta ? el('p', { class: 'tx__meta' }, meta) : null
    ),
    el('p', { class: `tx__amount amount--${t.type}` },
      el('span', { class: 'visually-hidden' }, t.type === 'income' ? 'Income ' : 'Expense '),
      formatSignedINR(t.amount, t.type)
    ),
    options.actions === false ? null : el('div', { class: 'tx__actions' },
      el('button', {
        type: 'button',
        class: 'btn btn--ghost btn--small',
        'aria-label': `Edit ${description}`,
        'data-focus-key': `edit-${t.id}`,
        onClick: function edit() { ctx.openTransactionForm(t); }
      }, icon('edit'), el('span', { 'aria-hidden': 'true' }, 'Edit')),
      el('button', {
        type: 'button',
        class: 'btn btn--ghost btn--small',
        'aria-label': `Delete ${description}`,
        'data-focus-key': `delete-${t.id}`,
        onClick: function remove() { ctx.deleteTransaction(t); }
      }, icon('trash'), el('span', { 'aria-hidden': 'true' }, 'Delete'))
    )
  );
}

// Previous / next month buttons with the month name between them.
// Why announce(): the view is rebuilt for the new month, and a live region
// that is itself brand new isn't read out. The shared announcer always is.
export function monthSwitcher(month, onChange, idPrefix) {
  function go(target) {
    onChange(target);
    announce(`Showing ${formatMonthLabel(target)}`);
  }
  return el('div', { class: 'month-switcher', role: 'group', 'aria-label': 'Choose month' },
    el('button', {
      type: 'button', class: 'btn btn--ghost btn--small', id: `${idPrefix}-prev`,
      'aria-label': `Previous month, ${formatMonthLabel(addMonths(month, -1))}`,
      onClick: function previous() { go(addMonths(month, -1)); }
    }, icon('chevronLeft')),
    el('p', { class: 'month-switcher__label' }, formatMonthLabel(month)),
    el('button', {
      type: 'button', class: 'btn btn--ghost btn--small', id: `${idPrefix}-next`,
      'aria-label': `Next month, ${formatMonthLabel(addMonths(month, 1))}`,
      onClick: function next() { go(addMonths(month, 1)); }
    }, icon('chevronRight'))
  );
}
