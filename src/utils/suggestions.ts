import type { BudgetClassification, PaymentMethod, Transaction, TransactionType } from '../types';

/** One merchant or source seen before, with the details of its latest transaction. */
export interface TransactionSuggestion {
  merchant: string;
  type: TransactionType;
  category: string;
  subCategory: string;
  paymentMethod: PaymentMethod | string;
  budgetClassification: BudgetClassification;
  /** Amount of the latest transaction with this merchant. */
  lastAmount: number;
  lastDate: string;
  count: number;
}

function normalize(text: string): string {
  return text.toLowerCase().replace(/\s+/g, ' ').trim();
}

/**
 * Groups past transactions of one type by merchant. Each entry carries the details of the latest
 * transaction, and entries used most often come first.
 */
export function buildSuggestions(
  transactions: Transaction[],
  type: TransactionType
): TransactionSuggestion[] {
  const byMerchant = new Map<string, { latest: Transaction; count: number }>();

  for (const tx of transactions) {
    if (tx.type !== type) continue;
    const key = normalize(tx.merchant || '');
    if (!key) continue;

    const current = byMerchant.get(key);
    if (!current) {
      byMerchant.set(key, { latest: tx, count: 1 });
      continue;
    }
    current.count += 1;
    const isNewer =
      tx.date > current.latest.date ||
      (tx.date === current.latest.date && (tx.createdAt || '') > (current.latest.createdAt || ''));
    if (isNewer) current.latest = tx;
  }

  return [...byMerchant.values()]
    .map(({ latest, count }) => ({
      merchant: latest.merchant.trim(),
      type,
      category: latest.category,
      subCategory: latest.subCategory || '',
      paymentMethod: latest.paymentMethod,
      budgetClassification: latest.budgetClassification,
      lastAmount: latest.amount,
      lastDate: latest.date,
      count,
    }))
    .sort((a, b) => b.count - a.count || b.lastDate.localeCompare(a.lastDate));
}

/**
 * Entries whose merchant starts with, or has a word starting with, what was typed; then entries
 * that contain it anywhere. Nothing is suggested for an empty box or an exact match.
 */
export function matchSuggestions(
  suggestions: TransactionSuggestion[],
  query: string,
  limit = 5
): TransactionSuggestion[] {
  const typed = normalize(query);
  if (!typed) return [];

  const rank = (merchant: string): number => {
    const name = normalize(merchant);
    if (name === typed) return -1;
    if (name.startsWith(typed)) return 0;
    if (name.split(' ').some((word) => word.startsWith(typed))) return 1;
    if (name.includes(typed)) return 2;
    return -1;
  };

  return suggestions
    .map((suggestion, order) => ({ suggestion, order, score: rank(suggestion.merchant) }))
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => a.score - b.score || a.order - b.order)
    .slice(0, limit)
    .map((entry) => entry.suggestion);
}

/**
 * The 50/30/20 allocation this expense category was given most often, the latest one winning a
 * tie. Null when the category has no history, so the form keeps what it already shows.
 */
export function usualClassification(
  transactions: Transaction[],
  category: string
): BudgetClassification | null {
  const seen = new Map<BudgetClassification, { count: number; latest: string }>();

  for (const tx of transactions) {
    if (tx.type !== 'expense' || tx.category !== category) continue;
    const current = seen.get(tx.budgetClassification) ?? { count: 0, latest: '' };
    seen.set(tx.budgetClassification, {
      count: current.count + 1,
      latest: tx.date > current.latest ? tx.date : current.latest,
    });
  }

  let best: BudgetClassification | null = null;
  for (const [classification, { count, latest }] of seen) {
    const top = best ? seen.get(best)! : null;
    if (!top || count > top.count || (count === top.count && latest > top.latest)) {
      best = classification;
    }
  }
  return best;
}
