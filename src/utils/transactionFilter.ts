import { Transaction, TransactionType } from '../types';
import { recordedBy } from './members';

export type SortOrder = 'date-desc' | 'date-asc' | 'amount-desc' | 'amount-asc';

/** What the Riwayat page is narrowed to. 'all' means that filter is off. */
export interface TransactionFilters {
  /** Matched against merchant, category, sub-category and notes, ignoring case. */
  search: string;
  type: 'all' | TransactionType;
  category: string;
  /** The member's name as recordedBy() gives it. */
  recorder: string;
  sortBy: SortOrder;
}

export const NO_FILTERS: TransactionFilters = {
  search: '',
  type: 'all',
  category: 'all',
  recorder: 'all',
  sortBy: 'date-desc',
};

/** The transactions that pass every filter, in the chosen order. */
export function filterTransactions(
  transactions: Transaction[],
  filters: TransactionFilters
): Transaction[] {
  const query = filters.search.trim() ? filters.search.toLowerCase() : '';

  return transactions
    .filter((tx) => {
      if (query) {
        const matches =
          tx.merchant.toLowerCase().includes(query) ||
          tx.category.toLowerCase().includes(query) ||
          (tx.notes && tx.notes.toLowerCase().includes(query)) ||
          (tx.subCategory && tx.subCategory.toLowerCase().includes(query));
        if (!matches) return false;
      }
      if (filters.type !== 'all' && tx.type !== filters.type) return false;
      if (filters.category !== 'all' && tx.category !== filters.category) return false;
      if (filters.recorder !== 'all' && recordedBy(tx) !== filters.recorder) return false;
      return true;
    })
    .sort((a, b) => {
      if (filters.sortBy === 'date-desc') return b.date.localeCompare(a.date);
      if (filters.sortBy === 'date-asc') return a.date.localeCompare(b.date);
      if (filters.sortBy === 'amount-desc') return b.amount - a.amount;
      return a.amount - b.amount;
    });
}

/** Income and spending of a list, for the line under the filters. */
export function totalsByType(transactions: Transaction[]): { income: number; expense: number } {
  let income = 0;
  let expense = 0;
  for (const tx of transactions) {
    if (tx.type === 'income') income += tx.amount;
    else if (tx.type === 'expense') expense += tx.amount;
  }
  return { income, expense };
}
