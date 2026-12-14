/**
 * Builds the financial data Finn receives with each question: one short summary per loaded
 * month, the latest transactions, and the transactions of any month the question names.
 * Pure functions, so the browser and the tests share them.
 */
import type { BudgetSettings, Transaction } from '../types';
import { MONTHS } from './dates';
import { calculateSummary } from './storage';

/** Caps that keep each request small, however much history is loaded. */
export const FINN_CONTEXT_LIMITS = {
  monthlySummaries: 24,
  topCategoriesPerMonth: 6,
  recentTransactions: 8,
  focusedMonths: 3,
  focusedTransactionsPerMonth: 40,
  textLength: 80,
} as const;

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const NUMBER_WORDS: Record<string, number> = {
  satu: 1,
  se: 1,
  dua: 2,
  tiga: 3,
  empat: 4,
  lima: 5,
  enam: 6,
  tujuh: 7,
  delapan: 8,
  sembilan: 9,
  sepuluh: 10,
  sebelas: 11,
  'dua belas': 12,
};

/** Month words in a question. "agus" (a common name) and "may" (an English verb) are left out. */
const QUESTION_MONTHS = Object.fromEntries(
  Object.entries(MONTHS).filter(([word]) => word !== 'agus' && word !== 'may')
);

const MONTH_PATTERN = Object.keys(QUESTION_MONTHS)
  .sort((a, b) => b.length - a.length)
  .join('|');
const COUNT_PATTERN = `\\d{1,2}|${Object.keys(NUMBER_WORDS)
  .sort((a, b) => b.length - a.length)
  .join('|')}`;

function pad(value: number): string {
  return String(value).padStart(2, '0');
}

function isMonthKey(value: string): boolean {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

/** "2026-11" becomes "November 2026". */
export function monthLabel(month: string): string {
  const [year, value] = month.split('-').map(Number);
  return `${MONTH_NAMES[value - 1]} ${year}`;
}

/** Moves a YYYY-MM key by whole months; negative goes back. */
export function shiftMonth(month: string, delta: number): string {
  const [year, value] = month.split('-').map(Number);
  const index = year * 12 + (value - 1) + delta;
  return `${Math.floor(index / 12)}-${pad((index % 12) + 1)}`;
}

function toCount(word: string): number {
  return /^\d+$/.test(word) ? Number(word) : (NUMBER_WORDS[word] ?? 0);
}

/**
 * Months a question names, in the order they appear, as YYYY-MM keys. A month written without
 * a year means its latest occurrence up to the current month, so "Januari" asked in December
 * 2026 is January 2026.
 */
export function findMonthsInText(text: string, currentMonth: string): string[] {
  let rest = ` ${text.toLowerCase()} `;
  const found: Array<{ index: number; month: string }> = [];
  const [currentYear, currentValue] = currentMonth.split('-').map(Number);

  const collect = (pattern: RegExp, toMonth: (match: RegExpExecArray) => string | null) => {
    for (const match of rest.matchAll(new RegExp(pattern.source, 'g'))) {
      const month = toMonth(match as RegExpExecArray);
      if (month && isMonthKey(month)) found.push({ index: match.index ?? 0, month });
      // Blank out what was read, keeping positions, so shorter rules do not read it again.
      const start = match.index ?? 0;
      rest =
        rest.slice(0, start) + ' '.repeat(match[0].length) + rest.slice(start + match[0].length);
    }
  };

  // 2026-11 or 2026/11, also when a day follows.
  collect(/\b(20\d{2})[-/](0?[1-9]|1[0-2])\b/, (m) => `${m[1]}-${pad(Number(m[2]))}`);
  // 11/2026 or 11-2026.
  collect(/\b(0?[1-9]|1[0-2])[-/](20\d{2})\b/, (m) => `${m[2]}-${pad(Number(m[1]))}`);
  // "2 bulan lalu", "dua bulan yang lalu", "3 months ago".
  collect(
    new RegExp(
      `\\b(${COUNT_PATTERN})\\s*(?:bulan|bln)\\s+(?:yang\\s+|yg\\s+)?(?:lalu|sebelumnya|kemarin)\\b`
    ),
    (m) => shiftMonth(currentMonth, -toCount(m[1]))
  );
  collect(/\b(\d{1,2})\s+months?\s+ago\b/, (m) => shiftMonth(currentMonth, -Number(m[1])));
  // "bulan lalu", "bulan kemarin", "last month", "bulan ini", "this month".
  collect(
    /\b(?:bulan|bln)\s+(?:yang\s+|yg\s+)?(?:lalu|kemarin|kemaren|kmrn|sebelumnya)\b|\blast\s+month\b|\bprevious\s+month\b/,
    () => shiftMonth(currentMonth, -1)
  );
  collect(/\b(?:bulan|bln)\s+ini\b|\bthis\s+month\b/, () => currentMonth);
  // "November", "nov 2025", "Oktober tahun lalu", "okt.".
  collect(
    new RegExp(
      `\\b(${MONTH_PATTERN})\\b\\.?(?:\\s+(?:tahun\\s+)?(20\\d{2})\\b|\\s+(tahun\\s+lalu)\\b)?`
    ),
    (m) => {
      const value = QUESTION_MONTHS[m[1]];
      if (m[2]) return `${m[2]}-${pad(value)}`;
      const year = m[3] || value > currentValue ? currentYear - 1 : currentYear;
      return `${year}-${pad(value)}`;
    }
  );

  const months: string[] = [];
  for (const { month } of found.sort((a, b) => a.index - b.index)) {
    if (!months.includes(month)) months.push(month);
  }
  return months;
}

function clip(text: string | undefined): string | undefined {
  const value = text?.trim();
  if (!value) return undefined;
  const max = FINN_CONTEXT_LIMITS.textLength;
  return value.length > max ? `${value.slice(0, max - 1)}…` : value;
}

function round(value: number, digits = 1): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

/** Newest first; the time it was recorded breaks ties within a day. */
function byNewest(a: Transaction, b: Transaction): number {
  return b.date.localeCompare(a.date) || (b.createdAt || '').localeCompare(a.createdAt || '');
}

export interface FinnTransaction {
  date: string;
  type: Transaction['type'];
  merchant: string;
  category: string;
  subCategory?: string;
  amount: number;
  classification: Transaction['budgetClassification'];
  notes?: string;
}

function compact(tx: Transaction): FinnTransaction {
  return {
    date: tx.date,
    type: tx.type,
    merchant: clip(tx.merchant) ?? '',
    category: tx.category,
    subCategory: clip(tx.subCategory),
    amount: tx.amount,
    classification: tx.budgetClassification,
    notes: clip(tx.notes),
  };
}

export interface MonthlySummary {
  month: string;
  label: string;
  transactionCount: number;
  totalIncome: number;
  totalExpense: number;
  netCashflow: number;
  savingsRate: number;
  needsTotal: number;
  wantsTotal: number;
  savingsTotal: number;
  topExpenseCategories: Array<{
    category: string;
    amount: number;
    percentage: number;
    count: number;
  }>;
}

export function summarizeMonth(month: string, transactions: Transaction[]): MonthlySummary {
  const summary = calculateSummary(transactions);
  return {
    month,
    label: monthLabel(month),
    transactionCount: transactions.length,
    totalIncome: summary.totalIncome,
    totalExpense: summary.totalExpense,
    netCashflow: summary.netCashflow,
    savingsRate: round(summary.savingsRate),
    needsTotal: summary.needsTotal,
    wantsTotal: summary.wantsTotal,
    savingsTotal: summary.savingsTotal,
    topExpenseCategories: summary.topCategories
      .slice(0, FINN_CONTEXT_LIMITS.topCategoriesPerMonth)
      .map((stat) => ({
        category: stat.category,
        amount: stat.amount,
        percentage: round(stat.percentage),
        count: stat.count,
      })),
  };
}

/** What useOlderTransactions knows about history outside the live window. */
export interface LoadedHistory {
  /** First day of the oldest loaded month (YYYY-MM-DD); empty once all history is loaded. */
  loadedFrom: string;
  isAllLoaded: boolean;
  /** Older transactions not loaded yet; null when the count could not be read. */
  unloadedCount: number | null;
}

export interface FinnContextInput {
  transactions: Transaction[];
  budgetSettings: BudgetSettings;
  history: LoadedHistory;
  question: string;
  /** The user's earlier questions, oldest first, so "rinciannya?" keeps the month asked about. */
  earlierQuestions?: string[];
  /** Today on this device, YYYY-MM-DD. */
  today: string;
}

export function buildFinnContext({
  transactions,
  budgetSettings,
  history,
  question,
  earlierQuestions = [],
  today,
}: FinnContextInput) {
  const limits = FINN_CONTEXT_LIMITS;
  const currentMonth = today.slice(0, 7);

  const byMonth = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    const month = tx.date?.slice(0, 7);
    if (!month || !isMonthKey(month)) continue;
    if (!byMonth.has(month)) byMonth.set(month, []);
    byMonth.get(month)!.push(tx);
  }

  // Every month from the oldest loaded one to now counts as loaded, even with no transactions,
  // so an empty month reads as empty and not as missing.
  const months = [...byMonth.keys()].sort();
  const windowMonth = history.isAllLoaded ? null : history.loadedFrom.slice(0, 7);
  let firstMonth = months[0] ?? currentMonth;
  if (windowMonth && isMonthKey(windowMonth) && windowMonth < firstMonth) firstMonth = windowMonth;
  if (firstMonth > currentMonth) firstMonth = currentMonth;

  const loaded = new Set(months);
  for (let month = firstMonth; month <= currentMonth; month = shiftMonth(month, 1)) {
    loaded.add(month);
  }
  const availableMonths = [...loaded].sort().reverse();
  const summarizedMonths = availableMonths.slice(0, limits.monthlySummaries);

  const hasUnloadedOlderHistory = history.isAllLoaded
    ? false
    : history.unloadedCount === null
      ? null
      : history.unloadedCount > 0;

  // A follow-up such as "rinciannya?" keeps the month of the question right before it.
  let requested = findMonthsInText(question, currentMonth);
  const previousQuestion = earlierQuestions[earlierQuestions.length - 1];
  if (requested.length === 0 && previousQuestion) {
    requested = findMonthsInText(previousQuestion, currentMonth);
  }
  requested = requested.slice(0, limits.focusedMonths);

  const focusedMonthTransactions = requested
    .filter((month) => loaded.has(month))
    .map((month) => {
      const all = [...(byMonth.get(month) ?? [])];
      const isComplete = all.length <= limits.focusedTransactionsPerMonth;
      const chosen = isComplete
        ? all
        : [...all].sort((a, b) => b.amount - a.amount).slice(0, limits.focusedTransactionsPerMonth);
      return {
        month,
        label: monthLabel(month),
        transactionCount: all.length,
        shownCount: chosen.length,
        selection: isComplete
          ? 'semua transaksi bulan ini'
          : `${chosen.length} transaksi dengan nominal terbesar`,
        transactions: chosen.sort(byNewest).map(compact),
      };
    });

  return {
    today,
    currentMonth,
    currentMonthLabel: monthLabel(currentMonth),
    dataCoverage: {
      oldestLoadedMonth: monthLabel(availableMonths[availableMonths.length - 1]),
      availableMonths: availableMonths.map(monthLabel),
      monthsWithoutSummary: availableMonths.length - summarizedMonths.length,
      allHistoryLoaded: history.isAllLoaded,
      hasUnloadedOlderHistory,
      unloadedOlderTransactionCount: history.isAllLoaded ? 0 : history.unloadedCount,
    },
    budget: {
      monthlyIncomeTarget: budgetSettings.monthlyIncomeTarget,
      needsPercentage: budgetSettings.needsPercentage,
      wantsPercentage: budgetSettings.wantsPercentage,
      savingsPercentage: budgetSettings.savingsPercentage,
      currentEmergencyFund: budgetSettings.currentEmergencyFund,
      emergencyFundTarget: budgetSettings.emergencyFundTarget,
    },
    monthlySummaries: summarizedMonths.map((month) =>
      summarizeMonth(month, byMonth.get(month) ?? [])
    ),
    requestedMonths: requested.map((month) => ({
      month,
      label: monthLabel(month),
      isLoaded: loaded.has(month),
    })),
    focusedMonthTransactions,
    recentTransactions: [...transactions]
      .sort(byNewest)
      .slice(0, limits.recentTransactions)
      .map(compact),
  };
}

export type FinnContext = ReturnType<typeof buildFinnContext>;
