import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  parseAmountToPaise, paiseToInputValue, formatINR, formatSignedINR, convertPaise, formatCurrency, MAX_PAISE
} from '../public/js/utils/money.js';

test('parses rupees and paise into whole paise without float errors', function () {
  assert.equal(parseAmountToPaise('12.50'), 1250);
  assert.equal(parseAmountToPaise('12.5'), 1250);
  assert.equal(parseAmountToPaise('15000'), 1500000);
  // 0.29 * 100 is 28.999999999999996 in floating point; text splitting is exact.
  assert.equal(parseAmountToPaise('0.29'), 29);
  assert.equal(parseAmountToPaise('  249.99 '), 24999);
});

test('accepts commas as thousands separators', function () {
  assert.equal(parseAmountToPaise('15,000'), 1500000);
  assert.equal(parseAmountToPaise('1,50,000.75'), 15000075);
});

test('rejects anything the amount pattern does not allow', function () {
  for (const bad of ['', 'abc', '-5', '1.234', '12345678', '1e3', '.5', '5.', null, undefined]) {
    assert.equal(parseAmountToPaise(bad), null, `expected null for ${bad}`);
  }
});

test('the largest allowed amount is ₹99,99,999.99', function () {
  assert.equal(parseAmountToPaise('9999999.99'), MAX_PAISE);
});

test('paise back to an input value drops .00 but keeps real paise', function () {
  assert.equal(paiseToInputValue(1500000), '15000');
  assert.equal(paiseToInputValue(1250), '12.50');
  assert.equal(paiseToInputValue(1205), '12.05');
});

test('formats rupees with Indian digit grouping', function () {
  assert.equal(formatINR(15000000), '₹1,50,000');
  assert.equal(formatINR(1250), '₹12.50');
  assert.equal(formatSignedINR(25000, 'expense'), '\u2212₹250');
  assert.equal(formatSignedINR(25000, 'income'), '+₹250');
});

test('converts for display only', function () {
  assert.equal(convertPaise(10000, 0.012), 1.2);
  assert.match(formatCurrency(1.2, 'USD'), /\$1\.20/);
});
