import React, { useState } from 'react';
import { Camera, Sparkles } from 'lucide-react';
import { Transaction } from '../../types';
import { formatDateIndo, getLocalDateString } from '../../utils/constants';
import { buildMonthComparison, dashboardMonths } from '../../utils/dashboardMetrics';
import { monthLabel } from '../../utils/finnContext';
import { MonthComparisonRow } from '../MonthComparisonRow';
import { MonthlyTrendCard, hasEveryRecord } from '../MonthlyTrendCard';

interface DashboardHeroProps {
  /** The chosen month, YYYY-MM. */
  month: string;
  onMonthChange: (month: string) => void;
  /** Every loaded transaction. */
  transactions: Transaction[];
  history: React.ComponentProps<typeof MonthlyTrendCard>['history'];
  onOpenSmartText: (initialText?: string) => void;
  onOpenReceiptScanner: () => void;
}

/** The top of the dashboard: which month is shown, how it compares, and the quick entry bar. */
export const DashboardHero: React.FC<DashboardHeroProps> = ({
  month,
  onMonthChange,
  transactions,
  history,
  onOpenSmartText,
  onOpenReceiptScanner,
}) => {
  const [quickInput, setQuickInput] = useState('');

  const today = getLocalDateString();
  const isCurrentMonth = month === today.slice(0, 7);
  const loaded = {
    transactions,
    today,
    loadedFrom: history.loadedFrom,
    isAllLoaded: hasEveryRecord(history),
  };
  const monthOptions = dashboardMonths(loaded);
  const comparison = buildMonthComparison({ ...loaded, month });

  const handleQuickSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickInput.trim()) return;
    onOpenSmartText(quickInput.trim());
    setQuickInput('');
  };

  return (
    <div className="bg-gradient-to-br from-slate-900 via-slate-800 to-emerald-950 rounded-2xl p-6 text-white shadow-lg relative overflow-hidden">
      <div className="relative z-10 max-w-3xl space-y-4">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium text-emerald-400">
              {isCurrentMonth ? `Bulan berjalan, sampai ${formatDateIndo(today)}` : 'Bulan penuh'}
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {monthLabel(month)}
            </h1>
          </div>
          <select
            aria-label="Bulan dashboard"
            value={month}
            onChange={(event) => onMonthChange(event.target.value)}
            className="px-3 py-2 text-sm font-medium rounded-xl bg-white/10 border border-white/20 text-white focus:outline-none focus:ring-2 focus:ring-emerald-400"
          >
            {monthOptions.map((option) => (
              <option key={option.month} value={option.month} className="text-slate-900">
                {option.label}
              </option>
            ))}
          </select>
        </div>

        {typeof comparison !== 'string' ? (
          <div className="space-y-1.5">
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <MonthComparisonRow label="Pemasukan" figure={comparison.income} goodWhen="up" />
              <MonthComparisonRow label="Pengeluaran" figure={comparison.expense} goodWhen="down" />
            </dl>
            <p className="text-xs text-slate-400">
              Dibandingkan dengan {comparison.basisLabel}
              {comparison.isPartial ? ', rentang hari yang sama' : ''}.
            </p>
          </div>
        ) : (
          <p className="text-xs text-slate-400">
            {comparison === 'not-loaded'
              ? 'Bulan sebelumnya belum dimuat, jadi belum ada pembanding.'
              : 'Ini bulan pertama pencatatan, jadi belum ada pembanding.'}
          </p>
        )}

        {/* Quick NLP Command Bar */}
        <form onSubmit={handleQuickSubmit} className="pt-1">
          <div className="flex flex-col sm:flex-row gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                value={quickInput}
                onChange={(e) => setQuickInput(e.target.value)}
                placeholder="Ketik cepat: 'Makan siang soto ayam 25rb bayar qris' atau 'Gaji masuk 15jt'..."
                className="w-full px-4 py-2.5 text-xs sm:text-sm text-slate-900 bg-white rounded-xl placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-400 shadow-sm"
              />
            </div>
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={!quickInput.trim()}
                className="px-4 py-2.5 text-xs font-semibold rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 transition-colors disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-sm"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Proses AI</span>
              </button>
              <button
                type="button"
                onClick={onOpenReceiptScanner}
                className="px-3.5 py-2.5 text-xs font-medium rounded-xl bg-white/10 hover:bg-white/20 text-white border border-white/20 transition-colors flex items-center justify-center gap-1.5"
                title="Scan Struk Belanja"
              >
                <Camera className="w-3.5 h-3.5 text-teal-300" />
                <span>Scan Struk</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Subtle decorative background gradient */}
      <div className="absolute -right-20 -bottom-20 w-80 h-80 rounded-full bg-emerald-500/10 blur-3xl pointer-events-none" />
    </div>
  );
};
