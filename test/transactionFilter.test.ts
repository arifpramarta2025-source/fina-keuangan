import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Transaction } from '../src/types/index.ts';
import { NO_FILTERS, filterTransactions, totalsByType } from '../src/utils/transactionFilter.ts';

let nextId = 0;
function tx(overrides: Partial<Transaction>): Transaction {
  nextId += 1;
  return {
    id: `tx-${nextId}`,
    type: 'expense',
    amount: 100_000,
    category: 'Konsumsi Pokok',
    merchant: 'Warung',
    date: '2026-12-05',
    paymentMethod: 'Tunai',
    budgetClassification: 'needs',
    createdAt: '2026-12-05T10:00:00.000Z',
    ...overrides,
  };
}

const merchants = (list: Transaction[]) => list.map((item) => item.merchant);

test('with no filter, everything is listed newest first', () => {
  const list = [
    tx({ merchant: 'Lama', date: '2026-11-01' }),
    tx({ merchant: 'Baru', date: '2026-12-20' }),
  ];
  assert.deepEqual(merchants(filterTransactions(list, NO_FILTERS)), ['Baru', 'Lama']);
});

test('search looks at merchant, category, subcategory and notes, ignoring case', () => {
  const list = [
    tx({ merchant: 'Indomaret' }),
    tx({ merchant: 'A', category: 'Transportasi' }),
    tx({ merchant: 'B', subCategory: 'Bensin' }),
    tx({ merchant: 'C', notes: 'titipan ibu' }),
    tx({ merchant: 'D' }),
  ];
  const found = (search: string) =>
    merchants(filterTransactions(list, { ...NO_FILTERS, search })).sort();

  assert.deepEqual(found('INDO'), ['Indomaret']);
  assert.deepEqual(found('transport'), ['A']);
  assert.deepEqual(found('bensin'), ['B']);
  assert.deepEqual(found('Ibu'), ['C']);
  assert.deepEqual(found('   '), ['A', 'B', 'C', 'D', 'Indomaret']);
});

test('type, category and recorder filters narrow the list together', () => {
  const list = [
    tx({ merchant: 'Gaji', type: 'income', category: 'Gaji' }),
    tx({ merchant: 'Makan', category: 'Konsumsi Pokok' }),
    tx({ merchant: 'Ojek', category: 'Transportasi' }),
  ];
  assert.deepEqual(merchants(filterTransactions(list, { ...NO_FILTERS, type: 'income' })), [
    'Gaji',
  ]);
  assert.deepEqual(
    merchants(
      filterTransactions(list, { ...NO_FILTERS, type: 'expense', category: 'Transportasi' })
    ),
    ['Ojek']
  );
  assert.deepEqual(filterTransactions(list, { ...NO_FILTERS, recorder: 'Bukan Anggota' }), []);
});

test('the list can be ordered by date or by amount, either way', () => {
  const list = [
    tx({ merchant: 'Kecil', amount: 10_000, date: '2026-12-03' }),
    tx({ merchant: 'Besar', amount: 900_000, date: '2026-12-01' }),
    tx({ merchant: 'Sedang', amount: 50_000, date: '2026-12-02' }),
  ];
  const ordered = (sortBy: typeof NO_FILTERS.sortBy) =>
    merchants(filterTransactions(list, { ...NO_FILTERS, sortBy }));

  assert.deepEqual(ordered('date-desc'), ['Kecil', 'Sedang', 'Besar']);
  assert.deepEqual(ordered('date-asc'), ['Besar', 'Sedang', 'Kecil']);
  assert.deepEqual(ordered('amount-desc'), ['Besar', 'Sedang', 'Kecil']);
  assert.deepEqual(ordered('amount-asc'), ['Kecil', 'Sedang', 'Besar']);
});

test('filtering leaves the original list untouched', () => {
  const list = [tx({ date: '2026-11-01' }), tx({ date: '2026-12-20' })];
  const before = list.map((item) => item.id);
  filterTransactions(list, NO_FILTERS);
  assert.deepEqual(
    list.map((item) => item.id),
    before
  );
});

test('totals add income and spending separately', () => {
  const totals = totalsByType([
    tx({ type: 'income', amount: 5_000_000 }),
    tx({ amount: 200_000 }),
    tx({ amount: 50_000 }),
  ]);
  assert.deepEqual(totals, { income: 5_000_000, expense: 250_000 });
});
