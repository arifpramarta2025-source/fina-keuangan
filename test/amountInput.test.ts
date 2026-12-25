import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_AMOUNT,
  caretAfterDigits,
  formatAmountInput,
  parseAmountInput,
} from '../src/utils/amountInput.ts';

test('formatAmountInput groups thousands with dots and hides zero', () => {
  assert.equal(formatAmountInput(0), '');
  assert.equal(formatAmountInput(999), '999');
  assert.equal(formatAmountInput(1000), '1.000');
  assert.equal(formatAmountInput(1250000), '1.250.000');
  assert.equal(formatAmountInput(Number.NaN), '');
});

test('parseAmountInput keeps only digits, whatever was typed or pasted', () => {
  assert.equal(parseAmountInput(''), 0);
  assert.equal(parseAmountInput('1.250.000'), 1250000);
  assert.equal(parseAmountInput('Rp 48.500,-'), 48500);
  assert.equal(parseAmountInput('0025'), 25);
  assert.equal(parseAmountInput('9'.repeat(20)), MAX_AMOUNT);
});

test('caretAfterDigits keeps the caret after the same digit once separators move', () => {
  // "12|50" typed into "1.250": the caret sat after two digits.
  assert.equal(caretAfterDigits('1.250', 2), 3);
  assert.equal(caretAfterDigits('1.250.000', 7), 9);
  assert.equal(caretAfterDigits('1.250', 0), 0);
  assert.equal(caretAfterDigits('', 3), 0);
});
