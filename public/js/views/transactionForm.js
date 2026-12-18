// The add/edit transaction form, shown in a modal <dialog>.
//
// Validation: the browser's built-in checks are turned off (novalidate) so
// every message comes from the same rules as imports (utils/validation.js)
// and appears inline under its field, linked with aria-describedby so screen
// readers read it with the field.

import { el, append } from './dom.js';
import { openDialog } from './ui.js';
import { validateTransactionForm, NOTE_MAX_LENGTH } from '../utils/validation.js';
import { paiseToInputValue } from '../utils/money.js';
import { categoriesFor } from '../models/categories.js';
import { Transaction } from '../models/Transaction.js';
import { createId } from '../utils/ids.js';

const FIELD_LABELS = { type: 'Type', amount: 'Amount', category: 'Category', date: 'Date', note: 'Note' };

// `existing` is a Transaction when editing, undefined when adding.
// `onSave(before, after)` receives the old and new versions (before is null when adding).
export function openTransactionForm({ existing, today, onSave }) {
  const isEdit = Boolean(existing);
  const start = existing
    ? { type: existing.type, amount: paiseToInputValue(existing.amount), category: existing.category, date: existing.date, note: existing.note, recurring: existing.recurring }
    : { type: 'expense', amount: '', category: '', date: today, note: '', recurring: false };

  // Fields that have shown an error are re-checked as the user types, so the
  // message disappears as soon as it's fixed (but no nagging before submit).
  const touched = new Set();

  const summary = el('p', { class: 'form-summary', id: 'tx-form-summary', tabindex: '-1', hidden: true });

  function errorSlot(name) {
    return el('p', { class: 'field__error', id: `tx-${name}-error` });
  }

  // ----- Type (radio buttons styled as a switch) -----
  const typeInputs = ['expense', 'income'].map(function makeRadio(type) {
    return el('input', { type: 'radio', name: 'type', id: `tx-type-${type}`, value: type, checked: start.type === type });
  });
  const typeField = el('fieldset', { class: 'fieldset field', 'aria-describedby': 'tx-type-error' },
    el('legend', { class: 'fieldset__legend' }, 'Type'),
    el('div', { class: 'segmented' },
      typeInputs[0], el('label', { for: 'tx-type-expense' }, 'Expense'),
      typeInputs[1], el('label', { for: 'tx-type-income' }, 'Income')
    ),
    errorSlot('type')
  );

  // ----- Amount -----
  const amountInput = el('input', {
    class: 'input', id: 'tx-amount', name: 'amount', type: 'text', inputmode: 'decimal', autocomplete: 'off',
    value: start.amount, 'aria-describedby': 'tx-amount-hint tx-amount-error', placeholder: '0.00'
  });
  const amountField = el('div', { class: 'field' },
    el('label', { class: 'field__label', for: 'tx-amount' }, 'Amount'),
    el('div', { class: 'input-prefix' }, el('span', { class: 'input-prefix__symbol', 'aria-hidden': 'true' }, '₹'), amountInput),
    el('p', { class: 'field__hint', id: 'tx-amount-hint' }, 'In rupees, up to 2 decimal places (e.g. 249.50).'),
    errorSlot('amount')
  );

  // ----- Category (options depend on the type) -----
  const categorySelect = el('select', { class: 'select', id: 'tx-category', name: 'category', 'aria-describedby': 'tx-category-error' });
  function fillCategories(type, selected) {
    // Why append() and not replaceChildren(list): DOM methods take nodes or
    // strings, so an array would be turned into one "[object …]" string.
    categorySelect.replaceChildren();
    append(categorySelect, [
      el('option', { value: '' }, 'Choose a category'),
      categoriesFor(type).map(function toOption(name) { return el('option', { value: name }, name); })
    ]);
    // Keep the choice if it's valid for the new type, otherwise reset it.
    categorySelect.value = categoriesFor(type).includes(selected) ? selected : '';
  }
  fillCategories(start.type, start.category);
  const categoryField = el('div', { class: 'field' },
    el('label', { class: 'field__label', for: 'tx-category' }, 'Category'),
    categorySelect,
    errorSlot('category')
  );

  // ----- Date -----
  const dateInput = el('input', {
    class: 'input', id: 'tx-date', name: 'date', type: 'date', max: today, value: start.date,
    'aria-describedby': 'tx-date-error'
  });
  const dateField = el('div', { class: 'field' },
    el('label', { class: 'field__label', for: 'tx-date' }, 'Date'),
    dateInput,
    errorSlot('date')
  );

  // ----- Note (optional, with a character counter) -----
  const noteInput = el('input', {
    class: 'input', id: 'tx-note', name: 'note', type: 'text', autocomplete: 'off', value: start.note,
    'aria-describedby': 'tx-note-hint tx-note-error'
  });
  const noteCounter = el('p', { class: 'field__hint', id: 'tx-note-hint' });
  function updateCounter() {
    noteCounter.textContent = `Optional. ${noteInput.value.trim().length} of ${NOTE_MAX_LENGTH} characters.`;
  }
  updateCounter();
  const noteField = el('div', { class: 'field form-grid__full' },
    el('label', { class: 'field__label', for: 'tx-note' }, 'Note'),
    noteInput,
    noteCounter,
    errorSlot('note')
  );

  // ----- Recurring -----
  // A generated entry can't become a template itself (it would repeat twice).
  const recurringInput = el('input', { type: 'checkbox', id: 'tx-recurring', name: 'recurring', checked: start.recurring, 'aria-describedby': 'tx-recurring-hint' });
  let recurringHint = 'Ledgerly adds this entry again on the same day every month (on the last day in shorter months).';
  if (isEdit && existing.recurring) {
    recurringHint = 'Changes apply to this entry and to future months. Entries already added stay as they are. Untick to stop repeating.';
  }
  const recurringField = existing && existing.templateId
    ? el('p', { class: 'field__hint form-grid__full' }, 'This entry was added automatically from a monthly entry. Changes here affect this month only.')
    : el('div', { class: 'field form-grid__full' },
      el('label', { class: 'checkbox', for: 'tx-recurring' }, recurringInput, el('span', null, 'Repeat every month')),
      el('p', { class: 'field__hint', id: 'tx-recurring-hint' }, recurringHint)
    );

  const controls = { type: typeInputs, amount: amountInput, category: categorySelect, date: dateInput, note: noteInput };

  function readFields() {
    const checked = typeInputs.find(function isChecked(input) { return input.checked; });
    return {
      type: checked ? checked.value : '',
      amount: amountInput.value,
      category: categorySelect.value,
      date: dateInput.value,
      note: noteInput.value,
      recurring: existing && existing.templateId ? false : recurringInput.checked
    };
  }

  function showErrors(errors, onlyTouched) {
    for (const name of Object.keys(controls)) {
      if (onlyTouched && !touched.has(name)) continue;
      const message = errors[name] || '';
      document.getElementById(`tx-${name}-error`).textContent = message;
      const targets = Array.isArray(controls[name]) ? controls[name] : [controls[name]];
      for (const target of targets) {
        if (message) {
          target.setAttribute('aria-invalid', 'true');
        } else {
          target.removeAttribute('aria-invalid');
        }
      }
    }
  }

  function revalidate() {
    if (touched.size === 0) return;
    showErrors(validateTransactionForm(readFields(), today).errors, true);
  }

  const form = el('form', { id: 'tx-form', novalidate: true, class: 'form-grid form-grid--2' },
    el('div', { class: 'form-grid__full' }, summary),
    el('div', { class: 'form-grid__full' }, typeField),
    amountField,
    categoryField,
    dateField,
    noteField,
    recurringField
  );

  typeInputs.forEach(function listen(input) {
    input.addEventListener('change', function typeChanged() {
      fillCategories(input.value, categorySelect.value);
      revalidate();
    });
  });
  form.addEventListener('input', function onInput(event) {
    if (event.target === noteInput) updateCounter();
    revalidate();
  });

  const { close } = openDialog({
    title: isEdit ? 'Edit transaction' : 'Add transaction',
    body: el('div', null,
      form,
      el('div', { class: 'form-actions' },
        el('button', { type: 'button', class: 'btn btn--ghost', onClick: function cancel() { close('cancel'); } }, 'Cancel'),
        el('button', { type: 'submit', class: 'btn btn--primary', form: 'tx-form' }, isEdit ? 'Save changes' : 'Add transaction')
      )
    )
  });

  form.addEventListener('submit', function submit(event) {
    event.preventDefault();
    const result = validateTransactionForm(readFields(), today);
    if (!result.valid) {
      Object.keys(result.errors).forEach(function markTouched(name) { touched.add(name); });
      showErrors(result.errors, false);
      const names = Object.keys(result.errors);
      summary.textContent = names.length === 1
        ? `Please fix the ${FIELD_LABELS[names[0]].toLowerCase()} below.`
        : `Please fix ${names.length} problems below: ${names.map(function label(n) { return FIELD_LABELS[n].toLowerCase(); }).join(', ')}.`;
      summary.hidden = false;
      // Focus the first invalid field so keyboard users land on the problem.
      const first = controls[names[0]];
      (Array.isArray(first) ? first[0] : first).focus();
      return;
    }

    const after = isEdit
      ? existing.withChanges(result.value)
      : new Transaction(Object.assign({ id: createId('t') }, result.value));

    // Nothing changed: just close (an empty edit shouldn't fill the undo history).
    if (isEdit && JSON.stringify(after) === JSON.stringify(existing)) {
      close('cancel');
      return;
    }
    close('save');
    onSave(isEdit ? existing : null, after);
  });

  amountInput.focus();
}
