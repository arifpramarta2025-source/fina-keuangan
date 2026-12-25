import assert from 'node:assert/strict';
import { test } from 'node:test';
import { toAmount, toClassification, toPaymentMethod } from '../src/utils/transactionInput.ts';

test('an allocation from the AI is one the rules accept, or the fallback', () => {
  assert.equal(toClassification('wants'), 'wants');
  assert.equal(toClassification(' Savings '), 'savings');
  assert.equal(toClassification('kebutuhan'), 'needs');
  assert.equal(toClassification(undefined, 'savings'), 'savings');
});

test('an amount from the AI is a whole, non-negative number', () => {
  assert.equal(toAmount(48500), 48500);
  assert.equal(toAmount('48500.6'), 48501);
  assert.equal(toAmount(-200), 0);
  assert.equal(toAmount('dua ribu'), 0);
  assert.equal(toAmount(undefined), 0);
});

test('a payment method outside the list falls back to the default', () => {
  assert.equal(toPaymentMethod('tunai'), 'Tunai');
  assert.equal(toPaymentMethod('Kartu Debit'), 'Kartu Debit');
  assert.equal(toPaymentMethod('BCA Virtual Account'), 'QRIS / E-Wallet');
  assert.equal(toPaymentMethod(null), 'QRIS / E-Wallet');
});
