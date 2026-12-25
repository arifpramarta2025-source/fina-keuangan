import React from 'react';
import { ArrowRight } from 'lucide-react';
import { BudgetSettings, FinancialSummary } from '../../types';
import { formatIDR } from '../../utils/constants';
import { AllocationShare, buildAllocation } from '../../utils/dashboardMetrics';
import { periodPhrase as phraseFor } from './period';

interface AllocationCardProps {
  /** Figures of the chosen month. */
  summary: FinancialSummary;
  month: string;
  budgetSettings: BudgetSettings;
  onOpenAudit: () => void;
}

/** Needs, wants and savings against the owner's targets. */
export const AllocationCard: React.FC<AllocationCardProps> = ({
  summary,
  month,
  budgetSettings,
  onOpenAudit,
}) => {
  const allocation = buildAllocation(summary, budgetSettings);
  const periodPhrase = phraseFor(month);

  const shareLabel = (share: AllocationShare) =>
    share.percentage === null ? '–' : `${share.percentage}%`;
  const allocationBasis =
    allocation.baseSource === 'income'
      ? `Dihitung dari pemasukan ${periodPhrase}`
      : allocation.baseSource === 'target'
        ? `Belum ada pemasukan ${periodPhrase}, jadi dihitung dari target pemasukan bulanan`
        : `Belum ada pemasukan ${periodPhrase} dan target pemasukan belum diisi, jadi persentase belum bisa dihitung`;

  return (
    <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-bold text-slate-900">
              Alokasi Aturan Keuangan 50 / 30 / 20
            </h2>
            <span className="text-xs text-slate-500">(Needs · Wants · Savings)</span>
          </div>
          <p className="text-xs text-slate-500 mt-0.5">{allocationBasis}</p>
        </div>
        <button
          onClick={onOpenAudit}
          className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 self-start sm:self-auto"
        >
          <span>Buka Audit Lengkap AI</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Stacked Progress Bar */}
      <div className="space-y-2">
        <div className="h-3 w-full bg-slate-100 rounded-full overflow-hidden flex">
          <div
            style={{ width: `${allocation.needs.barWidth}%` }}
            className="bg-blue-500 transition-all duration-500"
            title={`Needs: ${shareLabel(allocation.needs)}`}
          />
          <div
            style={{ width: `${allocation.wants.barWidth}%` }}
            className="bg-pink-500 transition-all duration-500"
            title={`Wants: ${shareLabel(allocation.wants)}`}
          />
          <div
            style={{ width: `${allocation.savings.barWidth}%` }}
            className="bg-emerald-500 transition-all duration-500"
            title={`Savings: ${shareLabel(allocation.savings)}`}
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 text-xs">
          <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-100">
            <div className="flex items-center justify-between font-semibold text-blue-900">
              <span>Needs (Pokok)</span>
              <span>
                {shareLabel(allocation.needs)}{' '}
                <span className="font-normal text-blue-600">
                  (Target {allocation.needs.target}%)
                </span>
              </span>
            </div>
            <div className="text-slate-600 text-xs mt-1">
              {formatIDR(summary.needsTotal)} terpakai untuk sewa, makanan, tagihan, transportasi
            </div>
          </div>

          <div className="p-3 rounded-xl bg-pink-50/60 border border-pink-100">
            <div className="flex items-center justify-between font-semibold text-pink-900">
              <span>Wants (Gaya Hidup)</span>
              <span>
                {shareLabel(allocation.wants)}{' '}
                <span className="font-normal text-pink-600">
                  (Target {allocation.wants.target}%)
                </span>
              </span>
            </div>
            <div className="text-slate-600 text-xs mt-1">
              {formatIDR(summary.wantsTotal)} untuk jajan kopi, nongkrong, hiburan
            </div>
          </div>

          <div className="p-3 rounded-xl bg-emerald-50/60 border border-emerald-100">
            <div className="flex items-center justify-between font-semibold text-emerald-900">
              <span>Savings (Investasi)</span>
              <span>
                {shareLabel(allocation.savings)}{' '}
                <span className="font-normal text-emerald-600">
                  (Target {allocation.savings.target}%)
                </span>
              </span>
            </div>
            <div className="text-slate-600 text-xs mt-1">
              {formatIDR(summary.savingsTotal)} dialokasikan ke reksadana, emas, tabungan
              {allocation.baseSource === 'income' && allocation.unallocated > 0
                ? `. ${formatIDR(allocation.unallocated)} lagi belum terpakai.`
                : ''}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
