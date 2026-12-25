import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  FINN_CONTEXT_LIMITS,
  buildFinnContext,
  findMonthsInText,
  monthLabel,
  shiftMonth,
  type LoadedHistory,
} from '../src/utils/finnContext.ts';
import type { BudgetSettings, Transaction } from '../src/types/index.ts';

const TODAY = '2026-12-14';
const CURRENT = '2026-12';

const budget: BudgetSettings = {
  monthlyIncomeTarget: 10_000_000,
  emergencyFundTarget: 30_000_000,
  currentEmergencyFund: 12_000_000,
  needsPercentage: 50,
  wantsPercentage: 30,
  savingsPercentage: 20,
};

const liveWindow: LoadedHistory = {
  loadedFrom: '2026-10-01',
  isAllLoaded: false,
  unloadedCount: 5,
};

let seq = 0;
function tx(overrides: Partial<Transaction>): Transaction {
  seq += 1;
  return {
    id: `tx-${seq}`,
    type: 'expense',
    amount: 10_000,
    category: 'Makanan & Minuman',
    merchant: 'Warung',
    date: '2026-12-01',
    paymentMethod: 'Tunai',
    budgetClassification: 'needs',
    createdAt: `2026-12-01T10:00:${String(seq % 60).padStart(2, '0')}.000Z`,
    ...overrides,
  };
}

const ledger: Transaction[] = [
  tx({
    date: '2026-12-10',
    merchant: 'Kopi Kenangan',
    amount: 30_000,
    budgetClassification: 'wants',
  }),
  tx({ date: '2026-12-01', type: 'income', merchant: 'Gaji', category: 'Gaji', amount: 135_000 }),
  tx({ date: '2026-11-25', merchant: 'Kos', category: 'Tempat Tinggal', amount: 2_100_000 }),
  tx({ date: '2026-11-03', merchant: 'Indomaret', category: 'Belanja Rumah', amount: 400_000 }),
  tx({ date: '2026-11-01', type: 'income', merchant: 'Gaji', category: 'Gaji', amount: 9_000_000 }),
  tx({
    date: '2026-11-15',
    merchant: 'Reksa Dana',
    category: 'Investasi',
    amount: 1_000_000,
    budgetClassification: 'savings',
  }),
];

function build(question: string, overrides: Partial<Parameters<typeof buildFinnContext>[0]> = {}) {
  return buildFinnContext({
    transactions: ledger,
    budgetSettings: budget,
    history: liveWindow,
    question,
    today: TODAY,
    ...overrides,
  });
}

test('month keys move across years and read as Indonesian labels', () => {
  assert.equal(shiftMonth('2026-01', -1), '2025-12');
  assert.equal(shiftMonth('2026-12', 1), '2027-01');
  assert.equal(shiftMonth('2026-12', -14), '2025-10');
  assert.equal(monthLabel('2026-11'), 'November 2026');
});

test('month names, abbreviations and relative words are read from a question', () => {
  const cases: Array<[string, string[]]> = [
    ['Bagaimana pengaturan keuangan saya di bulan November?', ['2026-11']],
    ['pengeluaran okt berapa?', ['2026-10']],
    ['How was my spending in October?', ['2026-10']],
    ['bulan lalu boros nggak?', ['2026-11']],
    ['Bagaimana bulan kemarin?', ['2026-11']],
    ['last month please', ['2026-11']],
    ['dua bulan yang lalu gimana?', ['2026-10']],
    ['3 bulan lalu', ['2026-09']],
    ['ringkasan 2026-10', ['2026-10']],
    ['transaksi 11/2025', ['2025-11']],
    ['januari kemarin', ['2026-01']],
    ['November tahun lalu', ['2025-11']],
    ['Desember 2025', ['2025-12']],
    ['bandingkan oktober dengan bulan ini', ['2026-10', '2026-12']],
    ['Bandingkan Nov dan Okt', ['2026-11', '2026-10']],
  ];
  for (const [question, expected] of cases) {
    assert.deepEqual(findMonthsInText(question, CURRENT), expected, question);
  }
});

test('questions without a month, or with look-alike words, name no month', () => {
  for (const question of [
    'Apakah aman beli iPhone 16 seharga 16 juta?',
    'Berapa jajan di bakso Pak Agus?',
    'may I buy a laptop?',
    'Beli kopi tanggal 3 desa sebelah',
  ]) {
    assert.deepEqual(findMonthsInText(question, CURRENT), [], question);
  }
});

test('a month name without a year never points to the future', () => {
  assert.deepEqual(findMonthsInText('desember', '2027-01'), ['2026-12']);
  assert.deepEqual(findMonthsInText('januari', '2027-01'), ['2027-01']);
});

test('every loaded month gets its own summary, newest first', () => {
  const context = build('halo');

  assert.equal(context.currentMonth, '2026-12');
  assert.deepEqual(
    context.monthlySummaries.map((m) => m.month),
    ['2026-12', '2026-11', '2026-10']
  );
  assert.deepEqual(context.dataCoverage.availableMonths, [
    'Desember 2026',
    'November 2026',
    'Oktober 2026',
  ]);

  const november = context.monthlySummaries[1];
  assert.equal(november.label, 'November 2026');
  assert.equal(november.transactionCount, 4);
  assert.equal(november.totalIncome, 9_000_000);
  assert.equal(november.totalExpense, 3_500_000);
  assert.equal(november.netCashflow, 5_500_000);
  // Rp5,5 juta left unspent plus Rp1 juta set aside, out of Rp9 juta.
  assert.equal(november.savingsRate, 72.2);
  assert.equal(november.needsTotal, 2_500_000);
  assert.equal(november.savingsTotal, 1_000_000);
  assert.equal(november.topExpenseCategories[0].category, 'Tempat Tinggal');
  assert.equal(november.topExpenseCategories[0].percentage, 60);

  // October is inside the loaded window but has no transactions: it reads as empty, not missing.
  const october = context.monthlySummaries[2];
  assert.equal(october.transactionCount, 0);
  assert.equal(october.totalExpense, 0);

  assert.equal(context.dataCoverage.hasUnloadedOlderHistory, true);
  assert.equal(context.dataCoverage.unloadedOlderTransactionCount, 5);
  assert.equal(context.budget.currentEmergencyFund, 12_000_000);
  assert.deepEqual(context.requestedMonths, []);
  assert.deepEqual(context.focusedMonthTransactions, []);
});

test('a question about November sends November transactions', () => {
  const context = build('Bagaimana pengaturan keuangan saya di bulan November?');

  assert.deepEqual(context.requestedMonths, [
    { month: '2026-11', label: 'November 2026', isLoaded: true },
  ]);
  assert.equal(context.focusedMonthTransactions.length, 1);
  const focus = context.focusedMonthTransactions[0];
  assert.equal(focus.transactionCount, 4);
  assert.equal(focus.shownCount, 4);
  assert.ok(focus.transactions.every((t) => t.date.startsWith('2026-11')));
  assert.deepEqual(
    focus.transactions.map((t) => t.date),
    ['2026-11-25', '2026-11-15', '2026-11-03', '2026-11-01']
  );
});

test('"bulan lalu" focuses the previous month, and a follow-up keeps it', () => {
  assert.equal(build('bulan lalu gimana?').focusedMonthTransactions[0].month, '2026-11');

  const followUp = build('rinciannya dong', { earlierQuestions: ['halo', 'bulan lalu gimana?'] });
  assert.equal(followUp.focusedMonthTransactions[0].month, '2026-11');

  // Only the question right before carries over.
  const unrelated = build('oke makasih', { earlierQuestions: ['bulan lalu?', 'beli hp aman?'] });
  assert.deepEqual(unrelated.focusedMonthTransactions, []);
});

test('a month outside the loaded range is reported as not loaded', () => {
  const context = build('Bagaimana Agustus 2026?');
  assert.deepEqual(context.requestedMonths, [
    { month: '2026-08', label: 'Agustus 2026', isLoaded: false },
  ]);
  assert.deepEqual(context.focusedMonthTransactions, []);
  assert.equal(context.dataCoverage.oldestLoadedMonth, 'Oktober 2026');
});

test('with all history loaded, nothing older is left and coverage starts at the oldest record', () => {
  const context = build('halo', {
    transactions: [...ledger, tx({ date: '2026-06-20', amount: 50_000 })],
    history: { loadedFrom: '', isAllLoaded: true, unloadedCount: 0 },
  });
  assert.equal(context.dataCoverage.hasUnloadedOlderHistory, false);
  assert.equal(context.dataCoverage.oldestLoadedMonth, 'Juni 2026');
  assert.equal(context.monthlySummaries.length, 7);
});

test('an unknown count of older history is passed on as unknown', () => {
  const context = build('halo', {
    history: { loadedFrom: '2026-10-01', isAllLoaded: false, unloadedCount: null },
  });
  assert.equal(context.dataCoverage.hasUnloadedOlderHistory, null);
});

test('the payload stays small with years of history and a busy month', () => {
  const many: Transaction[] = [];
  for (let monthsBack = 0; monthsBack < 36; monthsBack += 1) {
    const month = shiftMonth(CURRENT, -monthsBack);
    for (let day = 1; day <= 28; day += 1) {
      for (let k = 0; k < 6; k += 1) {
        many.push(
          tx({
            date: `${month}-${String(day).padStart(2, '0')}`,
            amount: 1_000 * (day * 7 + k),
            merchant: `Toko ${k} dengan nama yang cukup panjang untuk diuji`,
            notes: 'catatan '.repeat(40),
          })
        );
      }
    }
  }

  const context = build('bandingkan november, oktober, september dan agustus', {
    transactions: many,
    history: { loadedFrom: '', isAllLoaded: true, unloadedCount: 0 },
  });
  const limits = FINN_CONTEXT_LIMITS;

  assert.equal(context.monthlySummaries.length, limits.monthlySummaries);
  assert.equal(context.dataCoverage.monthsWithoutSummary, 36 - limits.monthlySummaries);
  assert.equal(context.focusedMonthTransactions.length, limits.focusedMonths);
  for (const focus of context.focusedMonthTransactions) {
    assert.equal(focus.transactionCount, 168);
    assert.equal(focus.shownCount, limits.focusedTransactionsPerMonth);
    // The busy month keeps its largest transactions.
    assert.ok(focus.transactions.every((t) => t.amount >= 1_000 * (22 * 7)));
  }
  assert.equal(context.recentTransactions.length, limits.recentTransactions);
  assert.ok(
    context.recentTransactions.every((t) => (t.notes?.length ?? 0) <= limits.textLength),
    'notes are clipped'
  );

  const size = JSON.stringify(context).length;
  assert.ok(size < 60_000, `payload is ${size} characters`);
});

test('the server explains the new context to Finn and passes it on', async () => {
  process.env.GEMINI_API_KEY = '';
  const { buildChatRequest } = await import('../server/routes/chat.ts');
  const financialContext = build('November?');
  const { config } = buildChatRequest({ message: 'November?', financialContext });

  const instruction = String(config.systemInstruction);

  for (const key of ['monthlySummaries', 'focusedMonthTransactions', 'hasUnloadedOlderHistory']) {
    assert.ok(instruction.includes(key), key);
  }
  assert.ok(instruction.includes(JSON.stringify(financialContext)));
});
