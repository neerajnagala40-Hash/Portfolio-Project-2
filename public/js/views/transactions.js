// Transactions: the full list with search and filters.

import { el } from './dom.js';
import { pageHeader, transactionRow, addTransactionButton } from './components.js';
import { filterTransactions, groupByDateNewestFirst, hasActiveFilters, summarize, EMPTY_FILTERS } from '../state/selectors.js';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES, isValidCategory } from '../models/categories.js';
import { formatDisplayDate } from '../utils/dates.js';
import { formatINR } from '../utils/money.js';

export const title = 'Transactions';

// Why module-level: the filters survive moving to another page and back
// during this visit (they're view settings, so they're not saved or undone).
let filters = Object.assign({}, EMPTY_FILTERS);

// Why show 50 at a time: a year of entries is 1,000+ rows. Rendering them
// all makes every re-render slower and the page very long. The newest 50
// are shown first; "Show more" adds 50 more. Totals and counts always
// cover every match, not just the visible rows.
const PAGE_SIZE = 50;
let visibleCount = PAGE_SIZE;

function categoryOptions() {
  function toOptions(list) {
    return list.map(function toOption(name) { return el('option', { value: name }, name); });
  }
  const groups = [];
  if (filters.type !== 'income') groups.push(el('optgroup', { label: 'Expense' }, toOptions(EXPENSE_CATEGORIES)));
  if (filters.type !== 'expense') groups.push(el('optgroup', { label: 'Income' }, toOptions(INCOME_CATEGORIES)));
  return [el('option', { value: 'all' }, 'All categories'), groups];
}

function field(id, label, control, extraClass) {
  return el('div', { class: `field ${extraClass || ''}` },
    el('label', { class: 'field__label', for: id }, label),
    control
  );
}

function renderResults(container, ctx) {
  const results = filterTransactions(ctx.state, filters);
  const totals = summarize(results);
  const filtered = hasActiveFilters(filters);

  const countText = results.length === 1 ? '1 transaction' : `${results.length} transactions`;
  const countLine = filtered
    ? `${countText} match \u00b7 income ${formatINR(totals.income)} \u00b7 expenses ${formatINR(totals.expense)}`
    : `${countText} in total`;

  let list;
  const backwards = filters.from && filters.to && filters.from > filters.to;
  if (backwards) {
    list = el('div', { class: 'empty-state empty-state--center' },
      el('p', { class: 'amount--expense' }, 'The “From” date is after the “To” date, so nothing can match. Swap them or clear one.')
    );
  } else if (ctx.state.transactionCount === 0) {
    list = el('div', { class: 'empty-state empty-state--center' },
      el('p', null, 'No transactions yet.'),
      addTransactionButton(ctx, 'Add your first transaction')
    );
  } else if (results.length === 0) {
    list = el('div', { class: 'empty-state empty-state--center' },
      el('p', null, 'Nothing matches these filters.'),
      el('button', { type: 'button', class: 'btn btn--secondary', onClick: function clear() { clearFilters(ctx); } }, 'Clear filters')
    );
  } else {
    // The list is oldest first, so the newest N are the last N.
    const shown = results.slice(-visibleCount);
    const hidden = results.length - shown.length;
    list = groupByDateNewestFirst(shown).map(function toGroup(group) {
      const headingId = `day-${group.date}`;
      return el('section', { 'aria-labelledby': headingId },
        el('h3', { class: 'tx-group__date', id: headingId }, formatDisplayDate(group.date)),
        el('ul', { class: 'tx-list' }, group.items.map(function toRow(t) {
          return transactionRow(t, ctx, { showDate: false });
        }))
      );
    });
    if (hidden > 0) {
      list.push(el('div', { class: 'empty-state empty-state--center', style: { paddingBlock: '1rem' } },
        el('button', {
          type: 'button', class: 'btn btn--secondary', id: 'show-more',
          onClick: function showMore() {
            visibleCount += PAGE_SIZE;
            renderResults(container, ctx);
            document.getElementById(hidden > PAGE_SIZE ? 'show-more' : 'filter-text').focus();
          }
        }, `Show ${Math.min(PAGE_SIZE, hidden)} more (${hidden} older not shown)`)
      ));
    }
  }

  container.replaceChildren(
    el('div', { class: 'filters__footer' },
      // role="status": screen readers hear the new count after each filter change.
      el('p', { role: 'status' }, countLine),
      filtered ? el('button', { type: 'button', class: 'link-button', id: 'clear-filters', onClick: function clear() { clearFilters(ctx); } }, 'Clear filters') : null
    ),
    el('div', { class: 'card card--flush section', style: { marginTop: '0.75rem' } }, list)
  );
}

function clearFilters(ctx) {
  filters = Object.assign({}, EMPTY_FILTERS);
  visibleCount = PAGE_SIZE;
  // Re-render the whole view so every control shows its reset value.
  const main = document.getElementById('main');
  main.replaceChildren();
  render(main, ctx);
  document.getElementById('filter-text').focus();
}

export function render(main, ctx) {
  const results = el('div', { id: 'tx-results' });

  const textInput = el('input', {
    class: 'input', id: 'filter-text', type: 'search', value: filters.text, autocomplete: 'off',
    placeholder: 'e.g. groceries, rent'
  });
  const typeSelect = el('select', { class: 'select', id: 'filter-type', value: filters.type },
    el('option', { value: 'all' }, 'All types'),
    el('option', { value: 'expense' }, 'Expenses only'),
    el('option', { value: 'income' }, 'Income only')
  );
  const categorySelect = el('select', { class: 'select', id: 'filter-category', value: filters.category }, categoryOptions());
  // Date range: uses binary search on the date-sorted list (dsa/sortedByDate.js).
  const fromInput = el('input', { class: 'input', id: 'filter-from', type: 'date', value: filters.from, max: ctx.today() });
  const toInput = el('input', { class: 'input', id: 'filter-to', type: 'date', value: filters.to, max: ctx.today() });

  // Typing re-renders only the results, so the search box keeps focus and
  // the caret stays where it is.
  textInput.addEventListener('input', function onText() {
    filters.text = textInput.value;
    visibleCount = PAGE_SIZE;
    renderResults(results, ctx);
  });
  typeSelect.addEventListener('change', function onType() {
    filters.type = typeSelect.value;
    visibleCount = PAGE_SIZE;
    // A category from the other type can't match anything: reset it.
    if (filters.category !== 'all' && filters.type !== 'all' && !isValidCategory(filters.type, filters.category)) {
      filters.category = 'all';
    }
    categorySelect.replaceChildren(...categoryOptions().flat());
    categorySelect.value = filters.category;
    renderResults(results, ctx);
  });
  categorySelect.addEventListener('change', function onCategory() {
    filters.category = categorySelect.value;
    visibleCount = PAGE_SIZE;
    renderResults(results, ctx);
  });
  // "change", not "input": a date input fires input on every digit typed,
  // before the date is complete. An incomplete date reads as "" (no limit).
  fromInput.addEventListener('change', function onFrom() {
    filters.from = fromInput.value;
    visibleCount = PAGE_SIZE;
    renderResults(results, ctx);
  });
  toInput.addEventListener('change', function onTo() {
    filters.to = toInput.value;
    visibleCount = PAGE_SIZE;
    renderResults(results, ctx);
  });

  main.append(
    pageHeader({
      title: 'Transactions',
      subtitle: 'Search, filter, edit and delete your entries.',
      actions: addTransactionButton(ctx)
    }),
    // role="search" marks this as the page's search landmark.
    el('div', { role: 'search' },
      el('form', {
        class: 'card filters',
        'aria-label': 'Filter transactions',
        // Enter in the search box shouldn't reload the page.
        onSubmit: function noSubmit(event) { event.preventDefault(); }
      },
      field('filter-text', 'Search notes and categories', textInput, 'filters__search'),
      field('filter-type', 'Type', typeSelect),
      field('filter-category', 'Category', categorySelect),
      field('filter-from', 'From', fromInput),
      field('filter-to', 'To', toInput)
      )
    ),
    results
  );
  renderResults(results, ctx);
}

// For tests and for app.js (e.g. after an import, old filters may hide everything).
export function resetFilters() {
  filters = Object.assign({}, EMPTY_FILTERS);
  visibleCount = PAGE_SIZE;
}
