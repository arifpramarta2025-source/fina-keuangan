import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  barWidth,
  buildAllocation,
  buildMonthComparison,
  buildMonthlyTrend,
  dailyScale,
  dashboardMonths,
  estimateEmergencyCoverage,
} from '../src/utils/dashboardMetrics.ts';
import { calculateSummary } from '../src/utils/storage.ts';
import { usualClassification } from '../src/utils/suggestions.ts';
import type { BudgetSettings, Transaction } from '../src/types/index.ts';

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

const budget: BudgetSettings = {
  monthlyIncomeTarget: 10_000_000,
  emergencyFundTarget: 30_000_000,
  currentEmergencyFund: 12_000_000,
  needsPercentage: 60,
  wantsPercentage: 15,
  savingsPercentage: 25,
};

test('shares are a percentage of this month income and carry the owner targets', () => {
  const summary = calculateSummary([
    tx({ type: 'income', amount: 8_000_000, budgetClassification: 'savings' }),
    tx({ amount: 4_000_000 }),
    tx({ amount: 1_000_000, budgetClassification: 'wants' }),
    tx({ amount: 2_000_000, budgetClassification: 'savings' }),
  ]);
  const allocation = buildAllocation(summary, budget);

  assert.equal(allocation.baseSource, 'income');
  assert.equal(allocation.needs.percentage, 50);
  assert.equal(allocation.wants.percentage, 13);
  assert.equal(allocation.savings.percentage, 25);
  assert.deepEqual(
    [allocation.needs.target, allocation.wants.target, allocation.savings.target],
    [60, 15, 25]
  );
  assert.equal(allocation.unallocated, 1_000_000);
  // Rp1 juta unspent plus Rp2 juta set aside, out of Rp8 juta.
  assert.equal(summary.savingsRate, 37.5);
});

test('before payday the shares use the income target instead of dividing by zero', () => {
  const summary = calculateSummary([tx({ amount: 500_000 })]);
  const allocation = buildAllocation(summary, budget);

  assert.equal(allocation.baseSource, 'target');
  assert.equal(allocation.needs.percentage, 5);
  assert.equal(summary.savingsRate, 0);
});

test('with no income and no target there is no percentage at all', () => {
  const summary = calculateSummary([tx({ amount: 500_000 })]);
  const allocation = buildAllocation(summary, { ...budget, monthlyIncomeTarget: 0 });

  assert.equal(allocation.baseSource, null);
  assert.equal(allocation.needs.percentage, null);
  assert.equal(allocation.needs.barWidth, 100);
});

test('an overspent month keeps the stacked bar inside its track', () => {
  const summary = calculateSummary([
    tx({ type: 'income', amount: 1_000_000 }),
    tx({ amount: 1_500_000 }),
    tx({ amount: 500_000, budgetClassification: 'wants' }),
  ]);
  const allocation = buildAllocation(summary, budget);

  assert.equal(allocation.needs.percentage, 150);
  assert.equal(allocation.needs.barWidth + allocation.wants.barWidth, 100);
  assert.equal(allocation.unallocated, -1_000_000);
});

test('emergency cover uses full earlier months, not the running one or savings', () => {
  const coverage = estimateEmergencyCoverage(
    [
      tx({ date: '2026-12-02', amount: 50_000 }), // running month, ignored
      tx({ date: '2026-11-10', amount: 3_000_000 }),
      tx({ date: '2026-11-12', amount: 1_000_000, budgetClassification: 'wants' }),
      tx({ date: '2026-11-25', amount: 2_000_000, budgetClassification: 'savings' }),
      tx({ date: '2026-11-25', type: 'income', amount: 9_000_000 }),
      tx({ date: '2026-10-03', amount: 2_000_000 }),
      tx({ date: '2026-07-03', amount: 9_000_000 }), // older than three months, ignored
    ],
    '2026-12',
    12_000_000
  );

  assert.equal(coverage.monthsUsed, 2);
  assert.equal(coverage.monthlyCost, 3_000_000);
  assert.equal(coverage.months, 4);
});

test('emergency cover is unknown until a full month is recorded', () => {
  const coverage = estimateEmergencyCoverage(
    [tx({ date: '2026-12-02', amount: 50_000 })],
    '2026-12',
    12_000_000
  );
  assert.equal(coverage.months, null);
  assert.equal(coverage.monthsUsed, 0);
});

test('emergency cover reaches back across a new year', () => {
  const coverage = estimateEmergencyCoverage(
    [tx({ date: '2026-12-20', amount: 6_000_000 })],
    '2027-01',
    12_000_000
  );
  assert.equal(coverage.months, 2);
});

test('daily bars share one scale per direction', () => {
  const scale = dailyScale([
    { income: 0, expense: 20_000 },
    { income: 15_000_000, expense: 5_000_000 },
  ]);

  assert.deepEqual(scale, { maxIncome: 15_000_000, maxExpense: 5_000_000 });
  assert.equal(barWidth(5_000_000, scale.maxExpense), 100);
  assert.equal(barWidth(2_500_000, scale.maxExpense), 50);
  assert.equal(barWidth(20_000, scale.maxExpense), 2); // still visible
  assert.equal(barWidth(0, scale.maxExpense), 0);
  assert.deepEqual(dailyScale([]), { maxIncome: 0, maxExpense: 0 });
});

test('a category suggests the allocation it was given most often', () => {
  const history = [
    tx({ category: 'Jajan', budgetClassification: 'wants', date: '2026-11-01' }),
    tx({ category: 'Jajan', budgetClassification: 'wants', date: '2026-11-02' }),
    tx({ category: 'Jajan', budgetClassification: 'needs', date: '2026-12-01' }),
    tx({ category: 'Hobi', budgetClassification: 'needs', date: '2026-11-01' }),
    tx({ category: 'Hobi', budgetClassification: 'wants', date: '2026-12-01' }),
    tx({ category: 'Gaji', type: 'income', budgetClassification: 'savings' }),
  ];

  assert.equal(usualClassification(history, 'Jajan'), 'wants');
  assert.equal(usualClassification(history, 'Hobi'), 'wants'); // a tie goes to the latest
  assert.equal(usualClassification(history, 'Gaji'), null); // income has no allocation
  assert.equal(usualClassification(history, 'Kesehatan'), null);
});

test('the monthly trend has one row per loaded month, oldest first', () => {
  const rows = buildMonthlyTrend({
    transactions: [
      tx({ date: '2026-12-02', amount: 50_000 }),
      tx({ date: '2026-11-25', type: 'income', amount: 9_000_000 }),
      tx({ date: '2026-11-10', amount: 3_000_000 }),
      tx({ date: '2026-11-26', amount: 2_000_000, budgetClassification: 'savings' }),
      tx({ date: '2027-01-01', amount: 99 }), // dated ahead, not a month yet
    ],
    today: '2026-12-19',
    loadedFrom: '2026-10-01',
    isAllLoaded: false,
  });

  assert.deepEqual(
    rows.map((row) => [row.label, row.income, row.expense, row.netCashflow, row.isRunning]),
    [
      ['Okt 2026', 0, 0, 0, false], // loaded and empty: a real zero
      ['Nov 2026', 9_000_000, 5_000_000, 4_000_000, false],
      ['Des 2026', 0, 50_000, -50_000, true],
    ]
  );
  // Rp4 juta unspent plus Rp2 juta set aside, out of Rp9 juta; no rate without income.
  assert.equal(rows[1].savingsRate?.toFixed(1), '66.7');
  assert.equal(rows[2].savingsRate, null);
});

test('the monthly trend stops at a year and starts at the first record once all is loaded', () => {
  const old = [tx({ date: '2024-02-02' }), tx({ date: '2026-12-01' })];
  const year = buildMonthlyTrend({
    transactions: old,
    today: '2026-12-19',
    loadedFrom: '',
    isAllLoaded: true,
  });
  assert.equal(year.length, 12);
  assert.equal(year[0].label, 'Jan 2026');

  const young = buildMonthlyTrend({
    transactions: [tx({ date: '2026-11-03' })],
    today: '2026-12-19',
    loadedFrom: '',
    isAllLoaded: true,
  });
  assert.deepEqual(
    young.map((row) => row.month),
    ['2026-11', '2026-12']
  );
});

test('a running month is compared over the same days of the month before', () => {
  const comparison = buildMonthComparison({
    transactions: [
      tx({ date: '2026-12-03', amount: 300_000 }),
      tx({ date: '2026-12-10', amount: 6_000_000, type: 'income', category: 'Gaji' }),
      tx({ date: '2026-11-05', amount: 400_000 }),
      // After the 19th: outside the compared days.
      tx({ date: '2026-11-25', amount: 9_000_000 }),
      tx({ date: '2026-11-25', amount: 5_000_000, type: 'income', category: 'Gaji' }),
    ],
    month: '2026-12',
    today: '2026-12-19',
    loadedFrom: '2026-10-01',
    isAllLoaded: false,
  });
  assert.ok(typeof comparison !== 'string');
  assert.equal(comparison.isPartial, true);
  assert.equal(comparison.basisLabel, '1–19 November 2026');
  assert.deepEqual(comparison.expense, { current: 300_000, previous: 400_000, changePercent: -25 });
  // No income by the 19th of November: a percentage against zero would mean nothing.
  assert.deepEqual(comparison.income, { current: 6_000_000, previous: 0, changePercent: null });
});

test('a finished month is compared with the whole month before, across a new year', () => {
  const comparison = buildMonthComparison({
    transactions: [
      tx({ date: '2026-01-31', amount: 600_000 }),
      tx({ date: '2025-12-31', amount: 400_000 }),
    ],
    month: '2026-01',
    today: '2026-03-02',
    loadedFrom: '2025-12-01',
    isAllLoaded: false,
  });
  assert.ok(typeof comparison !== 'string');
  assert.equal(comparison.isPartial, false);
  assert.equal(comparison.basisLabel, 'Desember 2025');
  assert.equal(comparison.expense.changePercent, 50);
});

test('there is no comparison with a month that was never loaded', () => {
  const input = {
    transactions: [tx({ date: '2026-10-03' })],
    today: '2026-12-19',
    loadedFrom: '2026-10-01',
    isAllLoaded: false,
  };
  assert.equal(buildMonthComparison({ ...input, month: '2026-10' }), 'not-loaded');
  assert.deepEqual(
    dashboardMonths(input).map((option) => option.label),
    ['Desember 2026', 'November 2026', 'Oktober 2026']
  );
});

test('with nothing older left to read, months before the first record are not shown', () => {
  const input = {
    transactions: [tx({ date: '2026-11-04' }), tx({ date: '2026-12-02' })],
    today: '2026-12-19',
    loadedFrom: '2026-10-01',
    isAllLoaded: true,
  };
  // October is inside the loaded window but recording began in November.
  assert.deepEqual(
    dashboardMonths(input).map((option) => option.month),
    ['2026-12', '2026-11']
  );
  assert.deepEqual(
    buildMonthlyTrend(input).map((row) => row.month),
    ['2026-11', '2026-12']
  );
  assert.equal(buildMonthComparison({ ...input, month: '2026-11' }), 'before-records');
  const december = buildMonthComparison({ ...input, month: '2026-12' });
  assert.ok(typeof december !== 'string');
  assert.equal(december.basisLabel, '1–19 November 2026');
});

test('a quiet month after recording began is still a real zero', () => {
  const months = dashboardMonths({
    transactions: [tx({ date: '2026-10-04' }), tx({ date: '2026-12-02' })],
    today: '2026-12-19',
    loadedFrom: '2026-10-01',
    isAllLoaded: true,
  }).map((option) => option.month);
  assert.deepEqual(months, ['2026-12', '2026-11', '2026-10']);
});
