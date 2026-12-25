import { Transaction } from '../types';

/** A date written out for a heading, such as "Senin, 30 November 2026". */
function formatFullDateIndo(dateStr: string): string {
  try {
    const [year, month, day] = dateStr.split('-');
    if (!year || !month || !day) return dateStr;
    const date = new Date(Number(year), Number(month) - 1, Number(day));
    return new Intl.DateTimeFormat('id-ID', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric',
    }).format(date);
  } catch {
    return dateStr;
  }
}

/**
 * Everything recorded on one day: the transactions, the day's totals, and its spending
 * per category. A day outside the chosen month is still found through allTransactions.
 */
export function buildDailyDetail(
  targetDate: string,
  monthlyTransactions: Transaction[],
  allTransactions: Transaction[],
  getCatColor: (category: string) => string
) {
  // Deduplicate from monthlyTransactions and allTransactions
  const map = new Map<string, Transaction>();
  for (const tx of monthlyTransactions) {
    if (tx.date === targetDate) map.set(tx.id, tx);
  }
  for (const tx of allTransactions) {
    if (tx.date === targetDate) map.set(tx.id, tx);
  }

  const txs = Array.from(map.values()).sort((a, b) => {
    const aTime = a.createdAt || '';
    const bTime = b.createdAt || '';
    return bTime.localeCompare(aTime);
  });

  let income = 0;
  let expense = 0;
  const categoryTotals: Record<string, { amount: number; count: number }> = {};

  for (const tx of txs) {
    if (tx.type === 'income') {
      income += tx.amount;
    } else {
      expense += tx.amount;
      if (!categoryTotals[tx.category]) {
        categoryTotals[tx.category] = { amount: 0, count: 0 };
      }
      categoryTotals[tx.category].amount += tx.amount;
      categoryTotals[tx.category].count += 1;
    }
  }

  const categoryBreakdown = Object.entries(categoryTotals)
    .map(([cat, val]) => ({
      category: cat,
      amount: val.amount,
      count: val.count,
      color: getCatColor(cat),
      percentage: expense > 0 ? (val.amount / expense) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    date: targetDate,
    fullDateLabel: formatFullDateIndo(targetDate),
    transactions: txs,
    income,
    expense,
    net: income - expense,
    categoryBreakdown,
  };
}

export type DailyDetail = ReturnType<typeof buildDailyDetail>;

/** One spending category within a month: its total, its share, and its sub-categories. */
export function buildCategoryDetail(
  catName: string,
  monthlyTransactions: Transaction[],
  totalMonthlyExpense: number,
  catColor: string
) {
  const txs = monthlyTransactions
    .filter((tx) => tx.type === 'expense' && tx.category === catName)
    .sort((a, b) => b.date.localeCompare(a.date));

  let total = 0;
  const subcategoryTotals: Record<string, { amount: number; count: number }> = {};

  for (const tx of txs) {
    total += tx.amount;
    const sub = tx.subCategory?.trim() || 'Umum / Lainnya';
    if (!subcategoryTotals[sub]) {
      subcategoryTotals[sub] = { amount: 0, count: 0 };
    }
    subcategoryTotals[sub].amount += tx.amount;
    subcategoryTotals[sub].count += 1;
  }

  const subcategoryBreakdown = Object.entries(subcategoryTotals)
    .map(([sub, val]) => ({
      subCategory: sub,
      amount: val.amount,
      count: val.count,
      percentage: total > 0 ? (val.amount / total) * 100 : 0,
    }))
    .sort((a, b) => b.amount - a.amount);

  const shareOfTotalExpense = totalMonthlyExpense > 0 ? (total / totalMonthlyExpense) * 100 : 0;

  return {
    category: catName,
    color: catColor,
    total,
    count: txs.length,
    shareOfTotalExpense,
    avgPerTx: txs.length > 0 ? total / txs.length : 0,
    subcategoryBreakdown,
    transactions: txs,
  };
}

export type CategoryDetail = ReturnType<typeof buildCategoryDetail>;
