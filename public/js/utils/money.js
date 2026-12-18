// Money helpers. Pure functions: no DOM, no localStorage, so node:test can test them.
//
// Why paise (whole numbers): computers store decimals in binary, so
// 0.1 + 0.2 === 0.30000000000000004. Integers up to 2^53 are exact, so every
// amount is stored as whole paise (₹12.50 → 1250) and only turned back into
// rupees when it is shown on screen.

// Up to 7 rupee digits and up to 2 paise digits: "15000", "249.5", "249.50".
export const AMOUNT_PATTERN = /^\d{1,7}(\.\d{1,2})?$/;

// ₹99,99,999.99, the largest amount the pattern allows.
export const MAX_PAISE = 999999999;

// Turns what the user typed into whole paise, or null if it isn't a valid amount.
// Why no parseFloat: "0.29" * 100 is 28.999999999999996. Splitting the text
// at the dot and joining the two whole numbers never touches a decimal.
export function parseAmountToPaise(text) {
  // Why strip commas: people in India naturally type "15,000".
  const cleaned = String(text ?? '').trim().replace(/,/g, '');
  if (!AMOUNT_PATTERN.test(cleaned)) {
    return null;
  }
  const parts = cleaned.split('.');
  const rupees = Number(parts[0]);
  const paise = Number((parts[1] || '').padEnd(2, '0'));
  return rupees * 100 + paise;
}

// The reverse, for filling an edit form: 1250 → "12.50", 150000 → "1500".
export function paiseToInputValue(paise) {
  const rupees = Math.floor(paise / 100);
  const rest = paise % 100;
  return rest === 0 ? String(rupees) : `${rupees}.${String(rest).padStart(2, '0')}`;
}

// Why a cache: creating an Intl.NumberFormat is slow compared with using one,
// and a list re-renders many amounts. A Map keyed by "currency|digits" means
// each formatter is built once (hashing, O(1) lookup).
const formatters = new Map();

function getFormatter(currency, fractionDigits) {
  const key = `${currency}|${fractionDigits}`;
  if (!formatters.has(key)) {
    // en-IN gives Indian grouping for rupees (₹1,50,000) and still formats
    // other currencies correctly ($1,800.00).
    formatters.set(key, new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency,
      minimumFractionDigits: fractionDigits,
      maximumFractionDigits: fractionDigits
    }));
  }
  return formatters.get(key);
}

// 1500000 → "₹15,000"; 1250 → "₹12.50". Whole rupees hide ".00" to reduce noise.
export function formatINR(paise) {
  const digits = paise % 100 === 0 ? 0 : 2;
  return getFormatter('INR', digits).format(paise / 100);
}

// "+₹15,000" for income, "−₹250" for expenses (a real minus sign, U+2212).
export function formatSignedINR(paise, type) {
  return `${type === 'income' ? '+' : '\u2212'}${formatINR(paise)}`;
}

// Converts stored rupees into another currency for display only (never saved).
// `rate` is how many units of `currency` one rupee buys.
export function convertPaise(paise, rate) {
  return (paise / 100) * rate;
}

export function formatCurrency(amount, currency) {
  return getFormatter(currency, 2).format(amount);
}
