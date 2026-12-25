import React, { useMemo, useCallback } from 'react';
import { Calendar, Layers, X } from 'lucide-react';
import { useCategories } from '../hooks/useCategories';
import { useModalKeys } from '../hooks/useModalKeys';
import { Transaction } from '../types';
import { categoryColor } from '../utils/categories';
import { buildCategoryDetail, buildDailyDetail } from '../utils/chartDetail';
import { CATEGORY_COLORS } from '../utils/constants';
import { CategoryDetailBody } from './chartDetail/CategoryDetailBody';
import { DailyDetailBody } from './chartDetail/DailyDetailBody';

export type ChartDetailTarget =
  { type: 'daily'; date: string } | { type: 'category'; category: string };

interface ChartDetailModalProps {
  target: ChartDetailTarget | null;
  onClose: () => void;
  monthlyTransactions: Transaction[];
  allTransactions?: Transaction[];
  totalMonthlyExpense: number;
  onSelectTransactionForDetail: (tx: Transaction) => void;
}

export const ChartDetailModal: React.FC<ChartDetailModalProps> = ({
  target,
  onClose,
  monthlyTransactions,
  allTransactions = [],
  totalMonthlyExpense,
  onSelectTransactionForDetail,
}) => {
  const categories = useCategories();
  const getCatColor = useCallback(
    (catName: string) =>
      categoryColor(categories, catName) || CATEGORY_COLORS[catName] || '#94A3B8',
    [categories]
  );
  useModalKeys(Boolean(target), { onClose });

  const dailyData = useMemo(
    () =>
      target?.type === 'daily'
        ? buildDailyDetail(target.date, monthlyTransactions, allTransactions, getCatColor)
        : null,
    [target, monthlyTransactions, allTransactions, getCatColor]
  );

  const categoryData = useMemo(
    () =>
      target?.type === 'category'
        ? buildCategoryDetail(
            target.category,
            monthlyTransactions,
            totalMonthlyExpense,
            getCatColor(target.category)
          )
        : null,
    [target, monthlyTransactions, totalMonthlyExpense, getCatColor]
  );

  if (!target) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-200"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] animate-in zoom-in-95 duration-150">
        {/* Modal Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between bg-gradient-to-r from-slate-50 via-white to-slate-50 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            {target.type === 'daily' ? (
              <div className="w-10 h-10 rounded-xl bg-teal-50 border border-teal-200/60 flex items-center justify-center text-teal-700 shrink-0 shadow-xs">
                <Calendar className="w-5 h-5" />
              </div>
            ) : (
              <div
                className="w-10 h-10 rounded-xl flex items-center justify-center text-white shrink-0 shadow-xs"
                style={{ backgroundColor: categoryData?.color || '#0ea5e9' }}
              >
                <Layers className="w-5 h-5" />
              </div>
            )}
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  {target.type === 'daily' ? 'Rincian Arus Kas Harian' : 'Rincian Pos Kategori'}
                </span>
                <span className="text-[11px] px-2 py-0.5 rounded-full font-medium bg-slate-100 text-slate-600">
                  Interaktif
                </span>
              </div>
              <h3 className="font-bold text-slate-900 text-base truncate">
                {target.type === 'daily' ? dailyData?.fullDateLabel : target.category}
              </h3>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-2 rounded-xl text-slate-400 hover:text-slate-600 hover:bg-slate-100 transition-colors"
            aria-label="Tutup rincian"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body (Scrollable) */}
        <div className="p-5 overflow-y-auto space-y-5">
          {target.type === 'daily' && dailyData && (
            // Keyed by day so the type filter starts at "Semua" for each day opened.
            <DailyDetailBody
              key={dailyData.date}
              detail={dailyData}
              onClose={onClose}
              onSelectTransactionForDetail={onSelectTransactionForDetail}
            />
          )}

          {target.type === 'category' && categoryData && (
            <CategoryDetailBody
              detail={categoryData}
              onClose={onClose}
              onSelectTransactionForDetail={onSelectTransactionForDetail}
            />
          )}
        </div>

        {/* Modal Footer */}
        <div className="px-5 py-3.5 border-t border-slate-100 bg-slate-50 flex items-center justify-between text-xs text-slate-500 shrink-0">
          <span>Klik salah satu baris transaksi untuk melihat struk atau detail lengkap</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 font-semibold text-slate-700 hover:text-slate-900 bg-white border border-slate-200 rounded-xl hover:bg-slate-50 transition-colors shadow-2xs"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
