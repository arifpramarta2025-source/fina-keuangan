import assert from 'node:assert/strict';
import { test } from 'node:test';
import { buildSuggestions, matchSuggestions } from '../src/utils/suggestions.ts';
import type { Transaction } from '../src/types/index.ts';

function tx(overrides: Partial<Transaction>): Transaction {
  return {
    id: Math.random().toString(36).slice(2),
    type: 'expense',
    amount: 10000,
    category: 'Makanan & Minuman',
    merchant: 'Warung',
    date: '2026-12-01',
    paymentMethod: 'Tunai',
    budgetClassification: 'needs',
    createdAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

const history: Transaction[] = [
  tx({ merchant: 'Kopi Kenangan', amount: 25000, date: '2026-12-01', subCategory: 'Kopi' }),
  tx({
    merchant: 'kopi kenangan ',
    amount: 28000,
    date: '2026-12-05',
    paymentMethod: 'QRIS / E-Wallet',
  }),
  tx({ merchant: 'Kopi Kenangan', amount: 22000, date: '2026-11-20' }),
  tx({ merchant: 'Indomaret', amount: 54000, date: '2026-12-08', category: 'Belanja Rumah' }),
  tx({ merchant: 'Toko Kopi Tuku', amount: 30000, date: '2026-12-02' }),
  tx({ merchant: 'Gaji Kantor', type: 'income', amount: 9000000, budgetClassification: 'savings' }),
];

test('past transactions are grouped per merchant with the latest details', () => {
  const list = buildSuggestions(history, 'expense');
  const kopi = list.find((s) => s.merchant.toLowerCase() === 'kopi kenangan');

  assert.ok(kopi);
  assert.equal(kopi.count, 3);
  assert.equal(kopi.lastAmount, 28000);
  assert.equal(kopi.lastDate, '2026-12-05');
  assert.equal(kopi.paymentMethod, 'QRIS / E-Wallet');
  assert.equal(list[0], kopi, 'the merchant used most often comes first');
});

test('expense and income suggestions stay apart', () => {
  assert.equal(buildSuggestions(history, 'income').length, 1);
  assert.ok(buildSuggestions(history, 'expense').every((s) => s.merchant !== 'Gaji Kantor'));
});

test('typing matches the start of the name or of a word first', () => {
  const list = buildSuggestions(history, 'expense');

  assert.deepEqual(
    matchSuggestions(list, 'kop').map((s) => s.merchant.toLowerCase()),
    ['kopi kenangan', 'toko kopi tuku']
  );
  assert.deepEqual(
    matchSuggestions(list, 'maret').map((s) => s.merchant),
    ['Indomaret']
  );
});

test('an empty box or an exact name suggests nothing', () => {
  const list = buildSuggestions(history, 'expense');

  assert.deepEqual(matchSuggestions(list, '   '), []);
  assert.deepEqual(matchSuggestions(list, 'Indomaret'), []);
});
