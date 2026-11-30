/**
 * Groups the history list by day, the way a cash book is read: one header per date with the
 * day's totals, then that day's transactions.
 */

import type { Transaction } from '../types';
import { formatDateIndo, getLocalDateString } from './constants';

export interface DateGroup {
  date: string;
  income: number;
  expense: number;
  transactions: Transaction[];
}

/** Keeps the order it is given, so the list's own sort decides which day comes first. */
export function groupByDate(transactions: Transaction[]): DateGroup[] {
  const groups: DateGroup[] = [];
  const byDate = new Map<string, DateGroup>();

  for (const tx of transactions) {
    let group = byDate.get(tx.date);
    if (!group) {
      group = { date: tx.date, income: 0, expense: 0, transactions: [] };
      byDate.set(tx.date, group);
      groups.push(group);
    }
    group.transactions.push(tx);
    if (tx.type === 'income') group.income += tx.amount;
    else group.expense += tx.amount;
  }

  return groups;
}

export interface DayHeading {
  day: string;
  weekday: string;
  monthYear: string;
  /** "Hari ini" or "Kemarin", otherwise empty. */
  relative: string;
}

export function describeDay(date: string, today: Date = new Date()): DayHeading {
  const [year, month, day] = date.split('-').map(Number);
  const value = new Date(year, month - 1, day);
  if (!year || !month || !day || Number.isNaN(value.getTime())) {
    return { day: '', weekday: '', monthYear: date, relative: '' };
  }

  const yesterday = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
  const relative =
    date === getLocalDateString(today)
      ? 'Hari ini'
      : date === getLocalDateString(yesterday)
        ? 'Kemarin'
        : '';

  return {
    day: String(day).padStart(2, '0'),
    weekday: new Intl.DateTimeFormat('id-ID', { weekday: 'long' }).format(value),
    monthYear: new Intl.DateTimeFormat('id-ID', { month: 'short', year: 'numeric' }).format(value),
    relative,
  };
}

/** "Senin, 30 Nov 2026": the title of a day's own page. */
export function formatDayTitle(date: string): string {
  const { weekday } = describeDay(date);
  const dated = formatDateIndo(date);
  return weekday ? `${weekday}, ${dated}` : dated;
}
