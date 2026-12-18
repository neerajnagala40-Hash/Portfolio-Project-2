// Why a fixed list: budgets and reports group by category, so free text
// ("food", "Food ", "groceries") would split one total into several.
// Custom categories are listed as a future feature.

export const TRANSACTION_TYPES = Object.freeze(['expense', 'income']);

export const EXPENSE_CATEGORIES = Object.freeze([
  'Food', 'Rent', 'Transport', 'Shopping', 'Bills', 'Health', 'Entertainment', 'Education', 'Other'
]);

export const INCOME_CATEGORIES = Object.freeze(['Salary', 'Freelance', 'Gifts', 'Other income']);

// Sets give O(1) "is this allowed?" checks (hashing) instead of scanning an array.
const CATEGORY_SETS = {
  expense: new Set(EXPENSE_CATEGORIES),
  income: new Set(INCOME_CATEGORIES)
};

export function categoriesFor(type) {
  return type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;
}

export function isValidType(type) {
  return TRANSACTION_TYPES.includes(type);
}

export function isValidCategory(type, category) {
  const set = CATEGORY_SETS[type];
  return Boolean(set && set.has(category));
}
