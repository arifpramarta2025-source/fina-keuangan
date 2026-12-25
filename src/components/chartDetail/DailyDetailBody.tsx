import React, { useState } from 'react';
import { ChevronRight, Receipt, Tag, TrendingDown, TrendingUp } from 'lucide-react';
import { Transaction } from '../../types';
import { DailyDetail } from '../../utils/chartDetail';
import { formatIDR } from '../../utils/constants';
import { recordedBy } from '../../utils/members';

interface DailyDetailBodyProps {
  detail: DailyDetail;
  onClose: () => void;
  onSelectTransactionForDetail: (tx: Transaction) => void;
}

/** One day opened from the daily chart: its totals, categories and transactions. */
export const DailyDetailBody: React.FC<DailyDetailBodyProps> = ({
  detail,
  onClose,
  onSelectTransactionForDetail,
}) => {
  const [filterType, setFilterType] = useState<'all' | 'expense' | 'income'>('all');

  return (
    <>
      {/* Daily KPI Metric Cards */}
      <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
        <div className="p-3 sm:p-3.5 rounded-xl bg-teal-50/70 border border-teal-200/60">
          <div className="flex items-center gap-1.5 text-teal-800 text-xs font-semibold">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Pemasukan</span>
          </div>
          <div className="mt-1 font-bold text-xs sm:text-sm text-teal-700 truncate">
            +{formatIDR(detail.income)}
          </div>
        </div>

        <div className="p-3 sm:p-3.5 rounded-xl bg-rose-50/70 border border-rose-200/60">
          <div className="flex items-center gap-1.5 text-rose-800 text-xs font-semibold">
            <TrendingDown className="w-3.5 h-3.5" />
            <span>Pengeluaran</span>
          </div>
          <div className="mt-1 font-bold text-xs sm:text-sm text-rose-700 truncate">
            -{formatIDR(detail.expense)}
          </div>
        </div>

        <div className="p-3 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200">
          <div className="text-slate-600 text-xs font-medium">Kas Bersih</div>
          <div
            className={`mt-1 font-bold text-xs sm:text-sm truncate ${
              detail.net >= 0 ? 'text-teal-700' : 'text-rose-700'
            }`}
          >
            {detail.net >= 0 ? '+' : ''}
            {formatIDR(detail.net)}
          </div>
        </div>
      </div>

      {/* Pos Pengeluaran Hari Ini (Breakdown by Category if any expense exists) */}
      {detail.categoryBreakdown.length > 0 && (
        <div className="p-4 rounded-xl bg-slate-50/70 border border-slate-200/80 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="font-bold text-slate-800 flex items-center gap-1.5">
              <Tag className="w-3.5 h-3.5 text-slate-500" />
              <span>Pos Pengeluaran Hari Ini</span>
            </span>
            <span className="text-slate-500 text-xs">
              {detail.categoryBreakdown.length} pos kategori
            </span>
          </div>

          <div className="space-y-2 pt-1">
            {detail.categoryBreakdown.map((cat) => (
              <div key={cat.category} className="space-y-1">
                <div className="flex items-center justify-between text-xs">
                  <span className="flex items-center gap-2 min-w-0 font-medium text-slate-800">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span className="truncate">{cat.category}</span>
                    <span className="text-[11px] text-slate-400">({cat.count}x)</span>
                  </span>
                  <span className="font-semibold text-slate-900 shrink-0">
                    {formatIDR(cat.amount)}{' '}
                    <span className="font-normal text-slate-400">
                      ({cat.percentage.toFixed(0)}%)
                    </span>
                  </span>
                </div>
                <div className="h-1.5 w-full bg-slate-200/80 rounded-full overflow-hidden">
                  <div
                    style={{ width: `${cat.percentage}%`, backgroundColor: cat.color }}
                    className="h-full rounded-full transition-all"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Transaction List Section */}
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
            Daftar Transaksi ({detail.transactions.length})
          </h4>

          {/* Filter Pills if day has both income & expense */}
          {detail.income > 0 && detail.expense > 0 && (
            <div className="flex items-center gap-1 bg-slate-100 p-0.5 rounded-lg text-xs">
              <button
                type="button"
                onClick={() => setFilterType('all')}
                className={`px-2 py-0.5 rounded-md font-medium transition-all ${
                  filterType === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua
              </button>
              <button
                type="button"
                onClick={() => setFilterType('expense')}
                className={`px-2 py-0.5 rounded-md font-medium transition-all ${
                  filterType === 'expense'
                    ? 'bg-white text-rose-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Keluar
              </button>
              <button
                type="button"
                onClick={() => setFilterType('income')}
                className={`px-2 py-0.5 rounded-md font-medium transition-all ${
                  filterType === 'income'
                    ? 'bg-white text-teal-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Masuk
              </button>
            </div>
          )}
        </div>

        {detail.transactions.length === 0 ? (
          <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
            Tidak ada transaksi tercatat pada tanggal ini.
          </div>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
            {detail.transactions
              .filter((tx) => filterType === 'all' || tx.type === filterType)
              .map((tx) => (
                <div
                  key={tx.id}
                  onClick={() => {
                    onClose();
                    onSelectTransactionForDetail(tx);
                  }}
                  className="p-3 sm:p-3.5 hover:bg-slate-50 transition-colors flex items-center justify-between gap-3 cursor-pointer group"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 ${
                        tx.type === 'income'
                          ? 'bg-teal-50 text-teal-700 border border-teal-200/70'
                          : 'bg-rose-50 text-rose-600 border border-rose-200/70'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="font-bold text-xs sm:text-sm text-slate-900 truncate">
                          {tx.merchant}
                        </span>
                        {(tx.receiptImage || tx.hasReceiptImage) && (
                          <span
                            title="Memiliki bukti struk"
                            className="inline-flex items-center gap-0.5 text-[11px] text-teal-700 bg-teal-50 px-1.5 py-0.2 rounded border border-teal-200/60"
                          >
                            <Receipt className="w-2.5 h-2.5" />
                            <span>Struk</span>
                          </span>
                        )}
                      </div>

                      <div className="text-xs text-slate-500 flex items-center gap-1.5 flex-wrap mt-0.5">
                        <span className="font-medium text-slate-700">{tx.category}</span>
                        {tx.subCategory && (
                          <>
                            <span>·</span>
                            <span className="text-slate-500">{tx.subCategory}</span>
                          </>
                        )}
                        <span>·</span>
                        <span>{tx.paymentMethod}</span>
                        {tx.notes && (
                          <>
                            <span>·</span>
                            <span className="italic text-slate-400 truncate max-w-[150px]">
                              "{tx.notes}"
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <div className="text-right">
                      <div
                        className={`text-xs sm:text-sm font-bold ${
                          tx.type === 'income' ? 'text-teal-600' : 'text-slate-900'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'}
                        {formatIDR(tx.amount)}
                      </div>
                      <div className="text-[11px] text-slate-400">{recordedBy(tx)}</div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-slate-300 group-hover:text-slate-600 group-hover:translate-x-0.5 transition-all" />
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>
    </>
  );
};
