/**
 * Figures the dashboard shows beyond plain totals: the 50/30/20 shares, how long the emergency
 * fund lasts, and bar lengths for the daily chart. Pure functions, so the tests cover them.
 */
import type { BudgetSettings, FinancialSummary, Transaction } from '../types';
import { monthLabel, shiftMonth } from './finnContext';
import { calculateSummary } from './storage';

export interface AllocationShare {
  amount: number;
  /** Share of the base in whole percent; null when there is no base to divide by. */
  percentage: number | null;
  /** The owner's own target from Pengaturan, in percent. */
  target: number;
  /** Width of this share in the stacked bar, 0-100. The three widths never pass 100 together. */
  barWidth: number;
}

export interface Allocation {
  /** What the shares are a percentage of. */
  base: number;
  /** Actual income when there is any, otherwise the monthly income target, otherwise nothing. */
  baseSource: 'income' | 'target' | null;
  needs: AllocationShare;
  wants: AllocationShare;
  savings: AllocationShare;
  /** Base not yet spent or set aside. Negative when the month is overspent. */
  unallocated: number;
}

/**
 * The 50/30/20 shares. Before payday the month has spending but no income, so the shares are
 * measured against the income target instead of dividing by zero.
 */
export function buildAllocation(summary: FinancialSummary, budget: BudgetSettings): Allocation {
  const baseSource: Allocation['baseSource'] =
    summary.totalIncome > 0 ? 'income' : budget.monthlyIncomeTarget > 0 ? 'target' : null;
  const base =
    baseSource === 'income'
      ? summary.totalIncome
      : baseSource === 'target'
        ? budget.monthlyIncomeTarget
        : 0;

  const used = summary.needsTotal + summary.wantsTotal + summary.savingsTotal;
  // Overspending would push the bar past its track, so the widths shrink to fit.
  const barTotal = Math.max(base, used);

  const share = (amount: number, target: number): AllocationShare => ({
    amount,
    percentage: base > 0 ? Math.round((amount / base) * 100) : null,
    target,
    barWidth: barTotal > 0 ? (amount / barTotal) * 100 : 0,
  });

  return {
    base,
    baseSource,
    needs: share(summary.needsTotal, budget.needsPercentage),
    wants: share(summary.wantsTotal, budget.wantsPercentage),
    savings: share(summary.savingsTotal, budget.savingsPercentage),
    unallocated: base - used,
  };
}

export interface EmergencyCoverage {
  /** Months of living costs the fund covers; null when no full month is loaded yet. */
  months: number | null;
  /** Average monthly needs and wants over the months used. */
  monthlyCost: number;
  /** How many full months the average is based on, 0 to 3. */
  monthsUsed: number;
}

const COVERAGE_MONTHS = 3;

/**
 * Compares the emergency fund with average living costs (needs and wants) of the last full
 * months. The running month is left out: early in a month its spending is far too small.
 * Money moved into savings is not a living cost, so it is left out too.
 */
export function estimateEmergencyCoverage(
  transactions: Transaction[],
  currentMonth: string,
  emergencyFund: number
): EmergencyCoverage {
  const costs: number[] = [];

  for (let back = 1; back <= COVERAGE_MONTHS; back += 1) {
    const month = shiftMonth(currentMonth, -back);
    const monthly = transactions.filter((tx) => tx.date.startsWith(month));
    if (monthly.length === 0) continue; // Not recorded or not loaded: no evidence either way.
    costs.push(
      monthly
        .filter((tx) => tx.type === 'expense' && tx.budgetClassification !== 'savings')
        .reduce((total, tx) => total + tx.amount, 0)
    );
  }

  const monthlyCost =
    costs.length > 0 ? costs.reduce((total, cost) => total + cost, 0) / costs.length : 0;

  return {
    months: monthlyCost > 0 ? emergencyFund / monthlyCost : null,
    monthlyCost,
    monthsUsed: costs.length,
  };
}

/** Bar length in percent of the largest value, with a visible sliver for any amount above zero. */
export function barWidth(value: number, max: number): number {
  if (value <= 0 || max <= 0) return 0;
  return Math.max(2, Math.min(100, Math.round((value / max) * 100)));
}

/** Largest daily income and expense, so every day's bar is drawn on the same scale. */
export function dailyScale(days: Array<{ income: number; expense: number }>): {
  maxIncome: number;
  maxExpense: number;
} {
  return {
    maxIncome: Math.max(0, ...days.map((day) => day.income)),
    maxExpense: Math.max(0, ...days.map((day) => day.expense)),
  };
}

export const TREND_MONTHS = 12;

const SHORT_MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

export interface MonthlyTrendRow {
  month: string;
  /** "Nov 2026". */
  label: string;
  income: number;
  expense: number;
  netCashflow: number;
  /** Null without income, when a rate would mean nothing. */
  savingsRate: number | null;
  /** The month is still running, so its totals are not final. */
  isRunning: boolean;
}

export interface MonthlyTrendInput {
  /** Every loaded transaction. */
  transactions: Transaction[];
  /** Today on this device, YYYY-MM-DD. */
  today: string;
  /** First day of the oldest loaded month; ignored once all history is loaded. */
  loadedFrom: string;
  /**
   * Nothing older remains unread: either all history was loaded or the server counted no older
   * transactions. The months before the first record are then months before recording began,
   * not months without spending, so they get no row.
   */
  isAllLoaded: boolean;
}

/**
 * One row per loaded month, oldest first, up to a year. A loaded month without transactions
 * is a real zero and gets a row; a month that was never loaded gets none, so a gap in what was
 * read is never drawn as a month without spending.
 */
export function buildMonthlyTrend({
  transactions,
  today,
  loadedFrom,
  isAllLoaded,
}: MonthlyTrendInput): MonthlyTrendRow[] {
  const currentMonth = today.slice(0, 7);
  const byMonth = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    const month = tx.date.slice(0, 7);
    if (month > currentMonth) continue; // Entries dated ahead belong to a month not yet here.
    if (!byMonth.has(month)) byMonth.set(month, []);
    byMonth.get(month)!.push(tx);
  }

  const earliestRecorded = [...byMonth.keys()].sort()[0] ?? currentMonth;
  const firstLoaded = isAllLoaded ? earliestRecorded : loadedFrom.slice(0, 7);
  const oldestShown = shiftMonth(currentMonth, -(TREND_MONTHS - 1));
  const first = firstLoaded > oldestShown ? firstLoaded : oldestShown;

  const rows: MonthlyTrendRow[] = [];
  for (let month = first; month <= currentMonth; month = shiftMonth(month, 1)) {
    const summary = calculateSummary(byMonth.get(month) ?? []);
    const [year, value] = month.split('-').map(Number);
    rows.push({
      month,
      label: `${SHORT_MONTHS[value - 1]} ${year}`,
      income: summary.totalIncome,
      expense: summary.totalExpense,
      netCashflow: summary.netCashflow,
      savingsRate: summary.totalIncome > 0 ? summary.savingsRate : null,
      isRunning: month === currentMonth,
    });
  }
  return rows;
}

export interface DashboardMonthOption {
  month: string;
  /** "Desember 2026". */
  label: string;
}

/** Months the dashboard can show, newest first: every loaded month up to the running one. */
export function dashboardMonths(input: MonthlyTrendInput): DashboardMonthOption[] {
  return buildMonthlyTrend(input)
    .map((row) => ({ month: row.month, label: monthLabel(row.month) }))
    .reverse();
}

export interface ComparedFigure {
  current: number;
  previous: number;
  /** Null when the earlier figure is zero, where a percentage would mean nothing. */
  changePercent: number | null;
}

export interface MonthComparison {
  /** What the month is compared with: "November 2026" or "1–19 November 2026". */
  basisLabel: string;
  /** True while the month is running, so only the same days of both months are compared. */
  isPartial: boolean;
  income: ComparedFigure;
  expense: ComparedFigure;
}

function compare(current: number, previous: number): ComparedFigure {
  return {
    current,
    previous,
    changePercent: previous > 0 ? Math.round(((current - previous) / previous) * 100) : null,
  };
}

/** Why a month has no comparison: the month before was not read, or came before any record. */
export type ComparisonGap = 'not-loaded' | 'before-records';

/**
 * The chosen month against the one before it. A running month is compared over the same
 * days only: nineteen days of spending against a full earlier month would always look good.
 * No figures when the earlier month was never loaded or came before the first record, because
 * zero would then be a false figure.
 */
export function buildMonthComparison(
  input: MonthlyTrendInput & { month: string }
): MonthComparison | ComparisonGap {
  const { transactions, month, today, loadedFrom, isAllLoaded } = input;
  const previous = shiftMonth(month, -1);
  if (!isAllLoaded && previous < loadedFrom.slice(0, 7)) return 'not-loaded';
  const firstRecorded = transactions.reduce(
    (first, tx) => (tx.date.slice(0, 7) < first ? tx.date.slice(0, 7) : first),
    month
  );
  if (isAllLoaded && previous < firstRecorded) return 'before-records';

  const isPartial = month === today.slice(0, 7);
  const lastDay = isPartial ? today.slice(8, 10) : '31';
  const totals = (key: string) => {
    const rows = transactions.filter(
      (tx) => tx.date.startsWith(key) && tx.date.slice(8, 10) <= lastDay
    );
    const summary = calculateSummary(rows);
    return { income: summary.totalIncome, expense: summary.totalExpense };
  };
  const now = totals(month);
  const before = totals(previous);

  return {
    basisLabel: isPartial ? `1–${Number(lastDay)} ${monthLabel(previous)}` : monthLabel(previous),
    isPartial,
    income: compare(now.income, before.income),
    expense: compare(now.expense, before.expense),
  };
}
