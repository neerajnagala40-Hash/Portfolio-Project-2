// "Show totals in" picker plus the exchange-rate status (shared by Reports and Settings).
// Shows one of four states: loading · ready · offline (saved rates) · error.

import { el } from './dom.js';
import { CURRENCIES } from '../services/currency.js';
import { formatDisplayDate } from '../utils/dates.js';

function retryButton(ctx) {
  return el('button', {
    type: 'button', class: 'btn btn--secondary btn--small', id: 'rates-retry',
    onClick: function retry() { ctx.retryRates(); }
  }, 'Retry');
}

function statusContent(ctx, currency) {
  const rates = ctx.rates.state;
  if (currency === 'INR') {
    return [el('span', null, 'Amounts are stored in rupees. Pick another currency to see converted totals.')];
  }
  if (rates.status === 'loading' || rates.status === 'idle') {
    return [el('span', { class: 'spinner', 'aria-hidden': 'true' }), el('span', null, 'Loading exchange rates\u2026')];
  }
  if (rates.status === 'error') {
    return [
      el('span', { class: 'amount--expense' }, `Couldn\u2019t load exchange rates. ${rates.error ? rates.error.message : ''} Totals are shown in rupees only.`),
      retryButton(ctx)
    ];
  }
  const rate = ctx.rates.rateFor(currency);
  if (!rate) {
    return [el('span', null, `A ${currency} rate isn\u2019t available right now. Totals are shown in rupees only.`), retryButton(ctx)];
  }
  const rateText = `1 INR = ${rate.toPrecision(4)} ${currency} \u00b7 ECB rate from ${formatDisplayDate(rates.date)}`;
  if (rates.status === 'offline') {
    return [el('span', { class: 'badge badge--warn' }, 'Offline'), el('span', null, `Using saved rates. ${rateText}.`), retryButton(ctx)];
  }
  return [el('span', { class: 'badge badge--ok' }, 'Live'), el('span', null, rateText)];
}

export function currencyControl(ctx) {
  const currency = ctx.state.settings.currency;
  const select = el('select', { class: 'select', id: 'currency-select', value: currency, 'aria-describedby': 'rate-status' },
    CURRENCIES.map(function toOption(c) { return el('option', { value: c.code }, `${c.code} \u2014 ${c.name}`); })
  );
  select.addEventListener('change', function changed() {
    ctx.setCurrency(select.value);
  });

  return el('div', { class: 'card stack', style: { gap: '0.75rem' } },
    el('div', { class: 'field', style: { maxWidth: '22rem' } },
      el('label', { class: 'field__label', for: 'currency-select' }, 'Show totals in'),
      select
    ),
    // role="status": the change from "Loading…" to the result is announced.
    el('p', { class: 'rate-status', id: 'rate-status', role: 'status' }, statusContent(ctx, currency)),
    el('p', { class: 'field__hint' }, 'Your data always stays in rupees; conversion only changes how totals are shown.')
  );
}
