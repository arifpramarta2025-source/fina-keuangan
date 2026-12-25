import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  auditBlocker,
  auditableMonths,
  buildAuditFacts,
  computeHealthScore,
  defaultAuditMonth,
  formatAuditTime,
} from '../src/utils/auditMetrics.ts';
import { buildAuditPrompt, readAuditFacts } from '../server/routes/audit.ts';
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
    date: '2026-11-05',
    paymentMethod: 'Tunai',
    budgetClassification: 'needs',
    createdAt: '2026-11-05T10:00:00.000Z',
    ...overrides,
  };
}

const budget: BudgetSettings = {
  monthlyIncomeTarget: 10_000_000,
  emergencyFundTarget: 24_000_000,
  currentEmergencyFund: 12_000_000,
  needsPercentage: 50,
  wantsPercentage: 30,
  savingsPercentage: 20,
};

const TODAY = '2026-12-03';

const ledger: Transaction[] = [
  // December has barely begun.
  tx({ date: '2026-12-02', amount: 40_000, merchant: 'Kopi' }),
  // November, the last full month.
  tx({ date: '2026-11-25', type: 'income', amount: 10_000_000, category: 'Gaji' }),
  tx({
    date: '2026-11-03',
    amount: 4_000_000,
    category: 'Kebutuhan Tempat Tinggal',
    merchant: 'Sewa Kontrakan',
  }),
  tx({ date: '2026-11-04', amount: 1_000_000 }),
  tx({
    date: '2026-11-10',
    amount: 2_000_000,
    category: 'Hobi',
    merchant: 'Toko Kamera',
    budgetClassification: 'wants',
  }),
  tx({
    date: '2026-11-26',
    amount: 2_000_000,
    category: 'Tabungan dan Investasi',
    merchant: 'Reksadana',
    budgetClassification: 'savings',
  }),
  ...[5, 9, 14, 20].map((day) =>
    tx({
      date: `2026-11-${String(day).padStart(2, '0')}`,
      amount: 25_000,
      category: 'Jajan',
      merchant: 'Kopi Kenangan',
      budgetClassification: 'wants',
    })
  ),
  // October, for comparison.
  tx({ date: '2026-10-25', type: 'income', amount: 10_000_000, category: 'Gaji' }),
  tx({ date: '2026-10-03', amount: 4_000_000, category: 'Kebutuhan Tempat Tinggal' }),
  tx({ date: '2026-10-10', amount: 1_000_000, category: 'Hobi', budgetClassification: 'wants' }),
];

test('the audit defaults to the last full month and offers the recorded ones', () => {
  assert.equal(defaultAuditMonth(ledger, TODAY), '2026-11');
  assert.deepEqual(auditableMonths(ledger, TODAY), ['2026-12', '2026-11', '2026-10']);
  assert.equal(defaultAuditMonth([tx({ date: '2026-12-02' })], TODAY), '2026-12');
});

test('a month without income is not audited', () => {
  assert.match(auditBlocker(ledger, '2026-12') ?? '', /Belum ada pemasukan/);
  assert.match(auditBlocker(ledger, '2026-09') ?? '', /Belum ada transaksi/);
  assert.equal(auditBlocker(ledger, '2026-11'), null);
});

test('every figure of the audit comes from the ledger', () => {
  const facts = buildAuditFacts({
    transactions: ledger,
    budgetSettings: budget,
    month: '2026-11',
    today: TODAY,
  });

  assert.equal(facts.period.label, 'November 2026');
  assert.equal(facts.period.isRunningMonth, false);
  assert.equal(facts.totals.income, 10_000_000);
  assert.equal(facts.totals.expense, 9_100_000);
  assert.equal(facts.totals.netCashflow, 900_000);
  assert.equal(facts.totals.savingsRate, 29); // Rp2 juta set aside plus Rp900 ribu unspent
  assert.equal(facts.allocation.needs.percentage, 50);
  assert.equal(facts.allocation.wants.percentage, 21);
  assert.equal(facts.allocation.savings.percentage, 20);

  // Living costs: November Rp7,1 juta and October Rp5 juta, so Rp6,05 juta a month.
  assert.equal(facts.emergencyFund.basedOnMonths, 2);
  assert.equal(facts.emergencyFund.monthlyLivingCost, 6_050_000);
  assert.equal(facts.emergencyFund.monthsCovered, 2);
  assert.equal(facts.emergencyFund.targetMonths, 4);

  const hobby = facts.categories.find((item) => item.category === 'Hobi');
  assert.deepEqual(facts.comparisonMonths, ['Oktober 2026']);
  assert.equal(hobby?.previousMonthlyAverage, 1_000_000);
  assert.equal(hobby?.changePercent, 100);
  assert.equal(facts.categories.find((item) => item.category === 'Jajan')?.changePercent, null);

  assert.deepEqual(facts.frequentMerchants, [
    { merchant: 'Kopi Kenangan', category: 'Jajan', count: 4, total: 100_000, average: 25_000 },
  ]);
  assert.equal(facts.largestExpenses[0].amount, 4_000_000);
  assert.equal(facts.largestExpenses.length, 8);
});

test('the same ledger always gives the same score, with its reasons', () => {
  const build = () =>
    buildAuditFacts({
      transactions: ledger,
      budgetSettings: budget,
      month: '2026-11',
      today: TODAY,
    }).score;
  const score = build();

  // Saving 30/30, needs 20/20, wants 15/15, cash flow 15/15, emergency fund 2 of 4 months 10/20.
  assert.equal(score.value, 90);
  assert.equal(score.status, 'Prima');
  assert.deepEqual(
    score.breakdown.map((part) => [part.label, part.points, part.max]),
    [
      ['Tingkat tabungan', 30, 30],
      ['Kebutuhan pokok', 20, 20],
      ['Gaya hidup', 15, 15],
      ['Arus kas', 15, 15],
      ['Dana darurat', 10, 20],
    ]
  );
  assert.deepEqual(build(), score);
});

test('overspending and a missing emergency measure lower and rescale the score', () => {
  const score = computeHealthScore({
    income: 10_000_000,
    netCashflow: -1_000_000,
    savingsRate: -10,
    needsPercent: 65,
    wantsPercent: 45,
    budget,
    monthsCovered: null,
    targetMonths: 6,
  });

  // Saving 0, needs 10 (15 points over), wants 3.75 (15 over), cash flow 7.5; 21.25 of 80.
  assert.deepEqual(
    score.breakdown.map((part) => part.points),
    [0, 10, 3.8, 7.5]
  );
  assert.equal(score.value, 27);
  assert.equal(score.status, 'Kritis');
});

test('a running month is marked as not final', () => {
  const facts = buildAuditFacts({
    transactions: [...ledger, tx({ date: '2026-12-01', type: 'income', amount: 5_000_000 })],
    budgetSettings: budget,
    month: '2026-12',
    today: TODAY,
  });

  assert.equal(facts.period.isRunningMonth, true);
  assert.equal(facts.period.dayOfMonth, 3);
  assert.equal(facts.period.daysInMonth, 31);
  assert.match(buildAuditPrompt(facts), /hari ke-3 dari 31/);
});

test('the prompt hands over the facts and forbids new figures', () => {
  const facts = buildAuditFacts({
    transactions: ledger,
    budgetSettings: budget,
    month: '2026-11',
    today: TODAY,
  });
  const prompt = buildAuditPrompt(facts);

  assert.match(prompt, /Jangan menghitung ulang/);
  assert.ok(prompt.includes(JSON.stringify(facts)));
  assert.equal(readAuditFacts(facts), facts);
  assert.equal(readAuditFacts({ summary: {} }), null);
  assert.equal(readAuditFacts({ ...facts, padding: 'x'.repeat(40_000) }), null);
});

test('the audit time shows its date; older audits show what they stored', () => {
  assert.match(formatAuditTime('2026-12-19T03:32:00.000Z'), /19 Des 2026/);
  assert.equal(formatAuditTime('10.32'), '10.32');
  assert.equal(formatAuditTime(undefined), 'Baru saja');
});
