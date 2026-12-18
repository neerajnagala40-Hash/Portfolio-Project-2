// Shared builders so each test only spells out the fields it cares about.

export function makeTransaction(overrides = {}) {
  return Object.assign({
    id: 't-1',
    type: 'expense',
    amount: 25000,
    category: 'Food',
    date: '2026-12-10',
    note: '',
    recurring: false,
    templateId: null
  }, overrides);
}

export function makeBudget(overrides = {}) {
  const budget = Object.assign({ month: '2026-12', category: 'Food', amount: 500000 }, overrides);
  budget.id = `${budget.month}:${budget.category}`;
  return budget;
}
