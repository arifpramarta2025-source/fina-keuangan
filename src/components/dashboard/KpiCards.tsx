import React from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  PiggyBank,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { BudgetSettings, FinancialSummary, Transaction } from '../../types';
import { formatIDR, getLocalMonthKey } from '../../utils/constants';
import { estimateEmergencyCoverage } from '../../utils/dashboardMetrics';
import { monthLabel } from '../../utils/finnContext';
import { isRunningMonth, periodPhrase as phraseFor } from './period';

interface KpiCardsProps {
  /** Figures of the chosen month. */
  summary: FinancialSummary;
  month: string;
  /** Transactions of the chosen month. */
  monthlyTransactions: Transaction[];
  /** Every loaded transaction; emergency cover looks at the full months before today. */
  transactions: Transaction[];
  budgetSettings: BudgetSettings;
}

/** The four headline figures: net cash flow, income, spending and the emergency fund. */
export const KpiCards: React.FC<KpiCardsProps> = ({
  summary,
  month,
  monthlyTransactions,
  transactions,
  budgetSettings,
}) => {
  const isCurrentMonth = isRunningMonth(month);
  const periodPhrase = phraseFor(month);
  // Emergency cover describes today, whichever month the dashboard shows.
  const coverage = estimateEmergencyCoverage(
    transactions,
    getLocalMonthKey(),
    budgetSettings.currentEmergencyFund
  );

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
      {/* Total Net Balance / Cashflow */}
      <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">
            Arus Kas Bersih ({isCurrentMonth ? 'Bulan Ini' : monthLabel(month)})
          </span>
          <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
            <Wallet className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {formatIDR(summary.netCashflow)}
          </div>
          {summary.totalIncome <= 0 ? (
            <div className="text-xs text-slate-500 mt-1">Belum ada pemasukan {periodPhrase}</div>
          ) : summary.netCashflow < 0 ? (
            <div className="flex items-center gap-1.5 text-xs text-rose-600 mt-1 font-medium">
              <ArrowDownRight className="w-3.5 h-3.5" />
              <span>Pengeluaran melebihi pemasukan</span>
            </div>
          ) : (
            <div
              className="flex items-center gap-1.5 text-xs text-emerald-600 mt-1 font-medium"
              title="Setoran tabungan/investasi ditambah sisa kas, dibagi pemasukan"
            >
              <ArrowUpRight className="w-3.5 h-3.5" />
              <span>Tingkat tabungan {summary.savingsRate.toFixed(1)}%</span>
            </div>
          )}
        </div>
      </div>

      {/* Total Income */}
      <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Total Pemasukan</span>
          <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-600 flex items-center justify-center">
            <TrendingUp className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {formatIDR(summary.totalIncome)}
          </div>
          <div className="text-xs text-slate-500 mt-1">
            Target bulanan: {formatIDR(budgetSettings.monthlyIncomeTarget)}
          </div>
        </div>
      </div>

      {/* Total Expense */}
      <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Total Pengeluaran</span>
          <div className="w-8 h-8 rounded-lg bg-rose-50 text-rose-600 flex items-center justify-center">
            <TrendingDown className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {formatIDR(summary.totalExpense)}
          </div>
          <div className="text-xs text-slate-500 mt-1 flex items-center gap-1">
            <span>
              {monthlyTransactions.filter((t) => t.type === 'expense').length} transaksi{' '}
              {periodPhrase}
            </span>
          </div>
        </div>
      </div>

      {/* Emergency Fund Readiness */}
      <div className="p-5 rounded-2xl bg-white border border-slate-200 shadow-xs flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-xs font-medium text-slate-500">Kesiapan Dana Darurat</span>
          <div className="w-8 h-8 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
            <PiggyBank className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-3">
          <div className="text-xl sm:text-2xl font-bold text-slate-900 tracking-tight">
            {formatIDR(budgetSettings.currentEmergencyFund)}
          </div>
          <div className="text-xs text-indigo-600 mt-1 font-medium">
            {coverage.months === null
              ? 'Ketahanan dihitung setelah ada satu bulan penuh tercatat'
              : `Menutup ~${coverage.months.toFixed(1)} bulan biaya hidup (rata-rata ${coverage.monthsUsed} bulan terakhir)`}
          </div>
        </div>
      </div>
    </div>
  );
};
