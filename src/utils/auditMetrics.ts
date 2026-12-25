/**
 * Everything the audit states as a number is worked out here, from the recorded transactions.
 * The AI only receives these facts and writes the explanation, so the same data always gives
 * the same score and no figure depends on a language model's arithmetic.
 */
import type { BudgetClassification, BudgetSettings, Transaction } from '../types';
import { buildAllocation, estimateEmergencyCoverage } from './dashboardMetrics';
import { monthLabel, shiftMonth } from './finnContext';
import { calculateSummary } from './storage';

export const AUDIT_LIMITS = {
  comparisonMonths: 3,
  categories: 10,
  frequentMerchants: 8,
  /** A merchant counts as a habit from this many purchases in the month. */
  frequentFrom: 3,
  largestExpenses: 10,
  textLength: 60,
} as const;

/** Used when the owner has set no emergency fund target. */
const DEFAULT_EMERGENCY_MONTHS = 6;

export interface ScorePart {
  label: string;
  points: number;
  max: number;
  note: string;
}

export interface AuditScore {
  /** 0-100. */
  value: number;
  status: 'Prima' | 'Sehat' | 'Perlu Waspada' | 'Kritis';
  breakdown: ScorePart[];
}

interface ShareFact {
  amount: number;
  percentage: number;
  target: number;
}

export interface AuditFacts {
  period: {
    month: string;
    label: string;
    /** True while the month is still running, so its totals are not final. */
    isRunningMonth: boolean;
    dayOfMonth: number | null;
    daysInMonth: number;
  };
  totals: {
    income: number;
    expense: number;
    netCashflow: number;
    savingsRate: number;
    incomeTarget: number;
    transactionCount: number;
  };
  allocation: { needs: ShareFact; wants: ShareFact; savings: ShareFact };
  emergencyFund: {
    current: number;
    target: number;
    /** Average monthly needs and wants over the full months before today. */
    monthlyLivingCost: number;
    monthsCovered: number | null;
    targetMonths: number;
    basedOnMonths: number;
  };
  score: AuditScore;
  /** Months the category averages are taken from; empty when there is nothing to compare. */
  comparisonMonths: string[];
  categories: Array<{
    category: string;
    amount: number;
    sharePercent: number;
    count: number;
    previousMonthlyAverage: number | null;
    changePercent: number | null;
  }>;
  frequentMerchants: Array<{
    merchant: string;
    category: string;
    count: number;
    total: number;
    average: number;
  }>;
  largestExpenses: Array<{
    date: string;
    merchant: string;
    category: string;
    amount: number;
    classification: BudgetClassification;
  }>;
}

function round(value: number, digits = 1): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function clamp01(value: number): number {
  return Math.max(0, Math.min(1, value));
}

function clip(text: string): string {
  const value = text.trim();
  return value.length > AUDIT_LIMITS.textLength
    ? `${value.slice(0, AUDIT_LIMITS.textLength - 1)}…`
    : value;
}

function statusOf(score: number): AuditScore['status'] {
  if (score >= 80) return 'Prima';
  if (score >= 60) return 'Sehat';
  if (score >= 40) return 'Perlu Waspada';
  return 'Kritis';
}

interface ScoreInput {
  income: number;
  netCashflow: number;
  savingsRate: number;
  needsPercent: number;
  wantsPercent: number;
  budget: BudgetSettings;
  monthsCovered: number | null;
  targetMonths: number;
}

/**
 * The health score. Each part earns points against the owner's own targets:
 * saving 30, needs 20, wants 15, cash flow 15, emergency fund 20. A part that cannot be
 * measured is left out and the rest is scaled to 100. Income must be above zero.
 */
export function computeHealthScore(input: ScoreInput): AuditScore {
  const { budget } = input;
  const parts: ScorePart[] = [];

  const savingsGoal = budget.savingsPercentage;
  parts.push({
    label: 'Tingkat tabungan',
    max: 30,
    points:
      30 *
      clamp01(savingsGoal > 0 ? input.savingsRate / savingsGoal : input.savingsRate > 0 ? 1 : 0),
    note: `${round(input.savingsRate)}% dari pemasukan, target ${savingsGoal}%`,
  });

  // Full points at or under the target; none once it is passed by 30 points of income.
  parts.push({
    label: 'Kebutuhan pokok',
    max: 20,
    points: 20 * (1 - clamp01((input.needsPercent - budget.needsPercentage) / 30)),
    note: `${round(input.needsPercent)}% dari pemasukan, batas ${budget.needsPercentage}%`,
  });

  parts.push({
    label: 'Gaya hidup',
    max: 15,
    points: 15 * (1 - clamp01((input.wantsPercent - budget.wantsPercentage) / 20)),
    note: `${round(input.wantsPercent)}% dari pemasukan, batas ${budget.wantsPercentage}%`,
  });

  // A deficit of a fifth of income or more earns nothing.
  const deficitShare = input.netCashflow < 0 ? -input.netCashflow / input.income : 0;
  parts.push({
    label: 'Arus kas',
    max: 15,
    points: 15 * (1 - clamp01(deficitShare / 0.2)),
    note:
      input.netCashflow >= 0
        ? 'Pemasukan menutup seluruh pengeluaran'
        : `Defisit ${round(deficitShare * 100)}% dari pemasukan`,
  });

  if (input.monthsCovered !== null) {
    parts.push({
      label: 'Dana darurat',
      max: 20,
      points: 20 * clamp01(input.monthsCovered / input.targetMonths),
      note: `${round(input.monthsCovered)} bulan biaya hidup, target ${round(input.targetMonths)} bulan`,
    });
  }

  const earned = parts.reduce((total, part) => total + part.points, 0);
  const possible = parts.reduce((total, part) => total + part.max, 0);
  const value = Math.round((earned / possible) * 100);

  return {
    value,
    status: statusOf(value),
    breakdown: parts.map((part) => ({ ...part, points: round(part.points) })),
  };
}

export interface AuditFactsInput {
  /** Every loaded transaction, not only the audited month. */
  transactions: Transaction[];
  budgetSettings: BudgetSettings;
  /** The month to audit, YYYY-MM. */
  month: string;
  /** Today on this device, YYYY-MM-DD. */
  today: string;
}

function inMonth(transactions: Transaction[], month: string): Transaction[] {
  return transactions.filter((tx) => tx.date.startsWith(month));
}

/** Why this month cannot be audited, or null when it can. */
export function auditBlocker(transactions: Transaction[], month: string): string | null {
  const monthly = inMonth(transactions, month);
  if (monthly.length === 0) return `Belum ada transaksi tercatat pada ${monthLabel(month)}.`;
  if (!monthly.some((tx) => tx.type === 'income' && tx.amount > 0)) {
    return `Belum ada pemasukan tercatat pada ${monthLabel(month)}, jadi rasio terhadap pemasukan belum bisa dihitung. Pilih periode lain atau catat pemasukannya dulu.`;
  }
  return null;
}

/** Months worth offering for an audit: the running month and the two before it, if recorded. */
export function auditableMonths(transactions: Transaction[], today: string): string[] {
  const current = today.slice(0, 7);
  return [current, shiftMonth(current, -1), shiftMonth(current, -2)].filter(
    (month) => inMonth(transactions, month).length > 0
  );
}

/** The last full month says more than a month that has only just begun. */
export function defaultAuditMonth(transactions: Transaction[], today: string): string {
  const current = today.slice(0, 7);
  const previous = shiftMonth(current, -1);
  return auditBlocker(transactions, previous) === null ? previous : current;
}

export function buildAuditFacts({
  transactions,
  budgetSettings,
  month,
  today,
}: AuditFactsInput): AuditFacts {
  const monthly = inMonth(transactions, month);
  const expenses = monthly.filter((tx) => tx.type === 'expense');
  const summary = calculateSummary(monthly);
  const allocation = buildAllocation(summary, budgetSettings);
  const income = summary.totalIncome;
  const percentOfIncome = (amount: number) => (income > 0 ? (amount / income) * 100 : 0);

  const currentMonth = today.slice(0, 7);
  const coverage = estimateEmergencyCoverage(
    transactions,
    currentMonth,
    budgetSettings.currentEmergencyFund
  );
  const targetMonths =
    budgetSettings.emergencyFundTarget > 0 && coverage.monthlyCost > 0
      ? budgetSettings.emergencyFundTarget / coverage.monthlyCost
      : DEFAULT_EMERGENCY_MONTHS;

  const [year, monthNumber] = month.split('-').map(Number);
  const isRunningMonth = month === currentMonth;

  const earlier: string[] = [];
  for (let back = 1; back <= AUDIT_LIMITS.comparisonMonths; back += 1) {
    const candidate = shiftMonth(month, -back);
    if (inMonth(transactions, candidate).length > 0) earlier.push(candidate);
  }
  const earlierByCategory = new Map<string, number>();
  for (const tx of transactions) {
    if (tx.type !== 'expense' || !earlier.includes(tx.date.slice(0, 7))) continue;
    earlierByCategory.set(tx.category, (earlierByCategory.get(tx.category) ?? 0) + tx.amount);
  }

  const byMerchant = new Map<
    string,
    { merchant: string; category: string; count: number; total: number }
  >();
  for (const tx of expenses) {
    if (tx.budgetClassification === 'savings') continue; // Setting money aside is not a leak.
    const key = tx.merchant.trim().toLowerCase();
    if (!key) continue;
    const current = byMerchant.get(key) ?? {
      merchant: clip(tx.merchant),
      category: tx.category,
      count: 0,
      total: 0,
    };
    current.count += 1;
    current.total += tx.amount;
    byMerchant.set(key, current);
  }

  return {
    period: {
      month,
      label: monthLabel(month),
      isRunningMonth,
      dayOfMonth: isRunningMonth ? Number(today.slice(8, 10)) : null,
      daysInMonth: new Date(year, monthNumber, 0).getDate(),
    },
    totals: {
      income,
      expense: summary.totalExpense,
      netCashflow: summary.netCashflow,
      savingsRate: round(summary.savingsRate),
      incomeTarget: budgetSettings.monthlyIncomeTarget,
      transactionCount: monthly.length,
    },
    allocation: {
      needs: {
        amount: summary.needsTotal,
        percentage: round(percentOfIncome(summary.needsTotal)),
        target: allocation.needs.target,
      },
      wants: {
        amount: summary.wantsTotal,
        percentage: round(percentOfIncome(summary.wantsTotal)),
        target: allocation.wants.target,
      },
      savings: {
        amount: summary.savingsTotal,
        percentage: round(percentOfIncome(summary.savingsTotal)),
        target: allocation.savings.target,
      },
    },
    emergencyFund: {
      current: budgetSettings.currentEmergencyFund,
      target: budgetSettings.emergencyFundTarget,
      monthlyLivingCost: Math.round(coverage.monthlyCost),
      monthsCovered: coverage.months === null ? null : round(coverage.months),
      targetMonths: round(targetMonths),
      basedOnMonths: coverage.monthsUsed,
    },
    score: computeHealthScore({
      income,
      netCashflow: summary.netCashflow,
      savingsRate: summary.savingsRate,
      needsPercent: percentOfIncome(summary.needsTotal),
      wantsPercent: percentOfIncome(summary.wantsTotal),
      budget: budgetSettings,
      monthsCovered: coverage.months,
      targetMonths,
    }),
    comparisonMonths: earlier.map(monthLabel),
    categories: summary.topCategories.slice(0, AUDIT_LIMITS.categories).map((stat) => {
      const before = earlier.length
        ? (earlierByCategory.get(stat.category) ?? 0) / earlier.length
        : null;
      return {
        category: stat.category,
        amount: stat.amount,
        sharePercent: round(stat.percentage),
        count: stat.count,
        previousMonthlyAverage: before === null ? null : Math.round(before),
        changePercent: before ? round(((stat.amount - before) / before) * 100) : null,
      };
    }),
    frequentMerchants: [...byMerchant.values()]
      .filter((entry) => entry.count >= AUDIT_LIMITS.frequentFrom)
      .sort((a, b) => b.total - a.total)
      .slice(0, AUDIT_LIMITS.frequentMerchants)
      .map((entry) => ({ ...entry, average: Math.round(entry.total / entry.count) })),
    largestExpenses: [...expenses]
      .sort((a, b) => b.amount - a.amount)
      .slice(0, AUDIT_LIMITS.largestExpenses)
      .map((tx) => ({
        date: tx.date,
        merchant: clip(tx.merchant),
        category: tx.category,
        amount: tx.amount,
        classification: tx.budgetClassification,
      })),
  };
}

/** "19 Des 2026, 10.32". Audits saved before the date was kept show what they stored. */
export function formatAuditTime(value: string | undefined): string {
  if (!value) return 'Baru saja';
  const time = value.includes('T') ? Date.parse(value) : NaN;
  if (Number.isNaN(time)) return value;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(time));
}
