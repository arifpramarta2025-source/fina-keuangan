import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Transaction } from '../src/types/index.ts';
import { buildCategoryDetail, buildDailyDetail } from '../src/utils/chartDetail.ts';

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

const grey = () => '#999999';

test('a day adds up its income, spending and spending per category', () => {
  const day = [
    tx({ type: 'income', amount: 1_000_000, category: 'Gaji' }),
    tx({ amount: 300_000, category: 'Konsumsi Pokok' }),
    tx({ amount: 100_000, category: 'Transportasi' }),
    tx({ amount: 999, date: '2026-12-06' }),
  ];
  const detail = buildDailyDetail('2026-12-05', day, [], grey);

  assert.equal(detail.income, 1_000_000);
  assert.equal(detail.expense, 400_000);
  assert.equal(detail.net, 600_000);
  assert.equal(detail.transactions.length, 3);
  assert.deepEqual(
    detail.categoryBreakdown.map((row) => [row.category, row.amount, row.percentage]),
    [
      ['Konsumsi Pokok', 300_000, 75],
      ['Transportasi', 100_000, 25],
    ]
  );
});

test('a transaction present in both lists is counted once', () => {
  const shared = tx({ amount: 250_000 });
  const detail = buildDailyDetail('2026-12-05', [shared], [shared], grey);

  assert.equal(detail.transactions.length, 1);
  assert.equal(detail.expense, 250_000);
});

test('a day outside the chosen month is found in the full list', () => {
  const older = tx({ date: '2026-10-10', amount: 70_000 });
  const detail = buildDailyDetail('2026-10-10', [], [older], grey);

  assert.equal(detail.expense, 70_000);
});

test('a category shows its share of the month and its subcategories', () => {
  const month = [
    tx({ amount: 300_000, subCategory: 'Beras' }),
    tx({ amount: 100_000 }),
    tx({ amount: 600_000, category: 'Transportasi' }),
    tx({ type: 'income', amount: 9_000_000, category: 'Konsumsi Pokok' }),
  ];
  const detail = buildCategoryDetail('Konsumsi Pokok', month, 1_000_000, '#123456');

  assert.equal(detail.total, 400_000);
  assert.equal(detail.count, 2);
  assert.equal(detail.avgPerTx, 200_000);
  assert.equal(detail.shareOfTotalExpense, 40);
  assert.equal(detail.color, '#123456');
  assert.deepEqual(
    detail.subcategoryBreakdown.map((row) => [row.subCategory, row.amount, row.percentage]),
    [
      ['Beras', 300_000, 75],
      ['Umum / Lainnya', 100_000, 25],
    ]
  );
});

test('a category without spending gives zeros, not a division error', () => {
  const detail = buildCategoryDetail('Hiburan', [], 0, '#000000');

  assert.equal(detail.total, 0);
  assert.equal(detail.avgPerTx, 0);
  assert.equal(detail.shareOfTotalExpense, 0);
});
