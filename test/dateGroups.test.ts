import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Transaction } from '../src/types/index.ts';
import { describeDay, formatDayTitle, groupByDate } from '../src/utils/dateGroups.ts';

const tx = (id: string, date: string, amount: number, type = 'expense') =>
  ({ id, date, amount, type }) as Transaction;

test('transactions are grouped per day with that day’s totals', () => {
  const groups = groupByDate([
    tx('a', '2026-09-04', 2000),
    tx('b', '2026-09-04', 60000),
    tx('c', '2026-09-03', 1800000),
    tx('d', '2026-09-03', 500000, 'income'),
  ]);

  assert.deepEqual(
    groups.map((g) => [g.date, g.income, g.expense, g.transactions.map((t) => t.id)]),
    [
      ['2026-09-04', 0, 62000, ['a', 'b']],
      ['2026-09-03', 500000, 1800000, ['c', 'd']],
    ]
  );
});

test('the order of days follows the order of the list', () => {
  const groups = groupByDate([tx('a', '2026-09-01', 1), tx('b', '2026-09-05', 1)]);

  assert.deepEqual(
    groups.map((g) => g.date),
    ['2026-09-01', '2026-09-05']
  );
  assert.deepEqual(groupByDate([]), []);
});

test('a day heading names the weekday and marks today and yesterday', () => {
  const today = new Date(2026, 8, 4, 13, 35);

  assert.deepEqual(describeDay('2026-09-04', today), {
    day: '04',
    weekday: 'Jumat',
    monthYear: 'Sep 2026',
    relative: 'Hari ini',
  });
  assert.equal(describeDay('2026-09-03', today).relative, 'Kemarin');
  assert.equal(describeDay('2026-08-31', today).relative, '');
  assert.equal(describeDay('2026-08-31', new Date(2026, 8, 1)).relative, 'Kemarin');
});

test('an unreadable date still shows, without a broken heading', () => {
  assert.deepEqual(describeDay('rusak'), {
    day: '',
    weekday: '',
    monthYear: 'rusak',
    relative: '',
  });
});

test('a day page is titled with the weekday and the full date', () => {
  assert.equal(formatDayTitle('2026-09-04'), 'Jumat, 4 Sep 2026');
  assert.equal(formatDayTitle('rusak'), 'rusak');
});
