// Set or change one category's budget for one month (a small dialog).

import { el } from './dom.js';
import { openDialog } from './ui.js';
import { validateBudgetForm } from '../utils/validation.js';
import { paiseToInputValue, formatINR } from '../utils/money.js';
import { formatMonthLabel } from '../utils/dates.js';
import { Budget } from '../models/Budget.js';

// `existing` is a Budget when editing. `onSave(before, after)`.
export function openBudgetForm({ month, category, existing, spent, onSave }) {
  const amountInput = el('input', {
    class: 'input', id: 'budget-amount', type: 'text', inputmode: 'decimal', autocomplete: 'off',
    value: existing ? paiseToInputValue(existing.amount) : '', placeholder: '0',
    'aria-describedby': 'budget-amount-hint budget-amount-error'
  });
  const error = el('p', { class: 'field__error', id: 'budget-amount-error' });

  function showError(message) {
    error.textContent = message || '';
    if (message) {
      amountInput.setAttribute('aria-invalid', 'true');
    } else {
      amountInput.removeAttribute('aria-invalid');
    }
  }

  const form = el('form', { id: 'budget-form', novalidate: true, class: 'form-grid' },
    el('p', null, `${category} \u00b7 ${formatMonthLabel(month)}`),
    el('div', { class: 'field' },
      el('label', { class: 'field__label', for: 'budget-amount' }, 'Monthly limit'),
      el('div', { class: 'input-prefix' }, el('span', { class: 'input-prefix__symbol', 'aria-hidden': 'true' }, '₹'), amountInput),
      el('p', { class: 'field__hint', id: 'budget-amount-hint' }, `Spent so far this month: ${formatINR(spent)}.`),
      error
    )
  );

  let submitted = false;
  form.addEventListener('input', function recheck() {
    if (submitted) showError(validateBudgetForm({ category, month, amount: amountInput.value }).errors.amount);
  });

  const { close } = openDialog({
    title: existing ? 'Edit budget' : 'Set budget',
    body: el('div', null,
      form,
      el('div', { class: 'form-actions' },
        el('button', { type: 'button', class: 'btn btn--ghost', onClick: function cancel() { close('cancel'); } }, 'Cancel'),
        el('button', { type: 'submit', class: 'btn btn--primary', form: 'budget-form' }, 'Save budget')
      )
    )
  });

  form.addEventListener('submit', function submit(event) {
    event.preventDefault();
    submitted = true;
    const result = validateBudgetForm({ category, month, amount: amountInput.value });
    if (!result.valid) {
      showError(result.errors.amount || result.errors.category || result.errors.month);
      amountInput.focus();
      return;
    }
    if (existing && existing.amount === result.value.amount) {
      close('cancel');
      return;
    }
    close('save');
    onSave(existing || null, existing ? existing.withAmount(result.value.amount) : new Budget(result.value));
  });

  amountInput.focus();
}
