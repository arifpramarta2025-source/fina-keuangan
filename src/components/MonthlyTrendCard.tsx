import React from 'react';
import { History, Loader2 } from 'lucide-react';
import { Transaction } from '../types';
import { formatIDR, getLocalDateString } from '../utils/constants';
import { TREND_MONTHS, barWidth, buildMonthlyTrend } from '../utils/dashboardMetrics';
import { monthStart } from '../utils/transactionWindow';

interface MonthlyTrendCardProps {
  transactions: Transaction[];
  history: {
    loadedFrom: string;
    isAllLoaded: boolean;
    unloadedCount: number | null;
    isLoading: boolean;
    error: string | null;
    loadSince: (from: string) => Promise<void>;
  };
}

/** True once no older transaction remains unread, so the first record marks where recording began. */
export function hasEveryRecord(history: {
  isAllLoaded: boolean;
  unloadedCount: number | null;
}): boolean {
  return history.isAllLoaded || history.unloadedCount === 0;
}

/** Income against spending month by month, so one month can be read against the others. */
export const MonthlyTrendCard: React.FC<MonthlyTrendCardProps> = ({ transactions, history }) => {
  const today = getLocalDateString();
  const rows = buildMonthlyTrend({
    transactions,
    today,
    loadedFrom: history.loadedFrom,
    isAllLoaded: hasEveryRecord(history),
  });
  // Income and spending share one scale here: within a month they are meant to be compared.
  const max = Math.max(0, ...rows.map((row) => Math.max(row.income, row.expense)));
  const canLoadMore =
    rows.length < TREND_MONTHS && !history.isAllLoaded && history.unloadedCount !== 0;

  return (
    <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-bold text-slate-900">Tren Bulanan</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pemasukan dan pengeluaran {rows.length} bulan terakhir yang sudah dimuat, pada satu
            skala
          </p>
        </div>
        <div className="flex items-center gap-3 text-xs text-slate-600">
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-teal-500" />
            Masuk
          </span>
          <span className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
            Keluar
          </span>
        </div>
      </div>

      <ul className="space-y-3">
        {rows.map((row) => (
          <li key={row.month} className="text-xs" aria-label={`Tren ${row.label}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <span className="font-semibold text-slate-900">
                {row.label}
                {row.isRunning && (
                  <span className="ml-1.5 font-normal text-slate-400">(berjalan)</span>
                )}
              </span>
              <span className="text-slate-600">
                <span className="text-teal-600">+{formatIDR(row.income)}</span>{' '}
                <span className="text-rose-600">-{formatIDR(row.expense)}</span>
                <span className="mx-1.5 text-slate-300">|</span>
                <span
                  className={`font-semibold ${row.netCashflow < 0 ? 'text-rose-600' : 'text-slate-900'}`}
                >
                  Bersih {formatIDR(row.netCashflow)}
                </span>
                {row.savingsRate !== null && (
                  <span className="text-slate-500"> · tabungan {row.savingsRate.toFixed(0)}%</span>
                )}
              </span>
            </div>
            <div className="mt-1.5 space-y-1">
              <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  style={{ width: `${barWidth(row.income, max)}%` }}
                  className="bg-teal-500 h-full rounded-full transition-all"
                />
              </div>
              <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                <div
                  style={{ width: `${barWidth(row.expense, max)}%` }}
                  className="bg-rose-400 h-full rounded-full transition-all"
                />
              </div>
            </div>
          </li>
        ))}
      </ul>

      {canLoadMore && (
        <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
          <span className="flex items-start gap-2">
            <History className="w-4 h-4 shrink-0 text-slate-400" />
            <span>
              Bulan yang lebih lama belum dimuat. Memuatnya membaca riwayat itu sekali untuk
              kunjungan ini.
            </span>
          </span>
          <button
            type="button"
            onClick={() => history.loadSince(monthStart(new Date(), TREND_MONTHS - 1))}
            disabled={history.isLoading}
            className="shrink-0 flex items-center justify-center gap-1.5 px-3 py-2 font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 rounded-xl transition-colors"
          >
            {history.isLoading && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{history.isLoading ? 'Memuat...' : `Muat sampai ${TREND_MONTHS} bulan`}</span>
          </button>
        </div>
      )}

      {history.error && (
        <p role="alert" className="text-xs text-rose-600">
          {history.error}
        </p>
      )}
    </div>
  );
};
