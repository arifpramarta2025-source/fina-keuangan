import React from 'react';
import { ChevronRight, Layers, Receipt, ShoppingBag } from 'lucide-react';
import { Transaction } from '../../types';
import { CategoryDetail } from '../../utils/chartDetail';
import { formatDateIndo, formatIDR } from '../../utils/constants';
import { recordedBy } from '../../utils/members';

interface CategoryDetailBodyProps {
  detail: CategoryDetail;
  onClose: () => void;
  onSelectTransactionForDetail: (tx: Transaction) => void;
}

/** One category opened from the category chart: its total, sub-categories and transactions. */
export const CategoryDetailBody: React.FC<CategoryDetailBodyProps> = ({
  detail,
  onClose,
  onSelectTransactionForDetail,
}) => (
  <>
    {/* Category KPI Metric Cards */}
    <div className="grid grid-cols-3 gap-2.5 sm:gap-3">
      <div className="p-3 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200">
        <div className="text-slate-500 text-xs font-medium">Total Pengeluaran</div>
        <div className="mt-1 font-bold text-xs sm:text-sm text-slate-900 truncate">
          {formatIDR(detail.total)}
        </div>
      </div>

      <div className="p-3 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200">
        <div className="text-slate-500 text-xs font-medium">Porsi dari Total Belanja</div>
        <div className="mt-1 font-bold text-xs sm:text-sm text-slate-900">
          {detail.shareOfTotalExpense.toFixed(1)}%
        </div>
      </div>

      <div className="p-3 sm:p-3.5 rounded-xl bg-slate-50 border border-slate-200">
        <div className="text-slate-500 text-xs font-medium">Rata-rata / Transaksi</div>
        <div className="mt-1 font-bold text-xs sm:text-sm text-slate-900 truncate">
          {formatIDR(detail.avgPerTx)}
        </div>
      </div>
    </div>

    {/* Pos Pengeluaran / Subkategori Breakdown */}
    <div className="p-4 rounded-xl bg-slate-50/80 border border-slate-200/80 space-y-3">
      <div className="flex items-center justify-between text-xs">
        <span className="font-bold text-slate-800 flex items-center gap-1.5">
          <Layers className="w-3.5 h-3.5 text-slate-500" />
          <span>Rincian Pos Subkategori</span>
        </span>
        <span className="text-slate-500 text-xs">
          {detail.subcategoryBreakdown.length} pos terdata
        </span>
      </div>

      {detail.subcategoryBreakdown.length === 0 ? (
        <div className="text-xs text-slate-400 py-1">Belum ada subkategori tersimpan.</div>
      ) : (
        <div className="space-y-2.5 pt-1">
          {detail.subcategoryBreakdown.map((sub) => (
            <div key={sub.subCategory} className="space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-medium text-slate-800 flex items-center gap-1.5 truncate">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: detail.color }}
                  />
                  <span className="truncate">{sub.subCategory}</span>
                  <span className="text-[11px] text-slate-400 shrink-0">
                    ({sub.count} transaksi)
                  </span>
                </span>
                <span className="font-semibold text-slate-900 shrink-0">
                  {formatIDR(sub.amount)}{' '}
                  <span className="font-normal text-slate-400">({sub.percentage.toFixed(0)}%)</span>
                </span>
              </div>
              <div className="h-2 w-full bg-slate-200/80 rounded-full overflow-hidden">
                <div
                  style={{
                    width: `${Math.min(100, Math.max(sub.percentage, 3))}%`,
                    backgroundColor: detail.color,
                  }}
                  className="h-full rounded-full transition-all"
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>

    {/* Transaction List for this Category */}
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-bold text-slate-900 uppercase tracking-wider">
          Semua Transaksi Kategori ({detail.transactions.length})
        </h4>
        <span className="text-xs text-slate-400">Urut dari terbaru</span>
      </div>

      {detail.transactions.length === 0 ? (
        <div className="p-8 text-center text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-200">
          Tidak ada transaksi untuk kategori ini.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
          {detail.transactions.map((tx) => (
            <div
              key={tx.id}
              onClick={() => {
                onClose();
                onSelectTransactionForDetail(tx);
              }}
              className="p-3 sm:p-3.5 hover:bg-slate-50 transition-colors flex items-center justify-between gap-3 cursor-pointer group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-8 h-8 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-600 text-xs font-bold shrink-0">
                  <ShoppingBag className="w-4 h-4 text-slate-500" />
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
                    <span className="text-slate-600">{formatDateIndo(tx.date)}</span>
                    {tx.subCategory && (
                      <>
                        <span>·</span>
                        <span className="font-medium text-slate-700">{tx.subCategory}</span>
                      </>
                    )}
                    <span>·</span>
                    <span>{tx.paymentMethod}</span>
                    {tx.notes && (
                      <>
                        <span>·</span>
                        <span className="italic text-slate-400 truncate max-w-[140px]">
                          "{tx.notes}"
                        </span>
                      </>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <div className="text-right">
                  <div className="text-xs sm:text-sm font-bold text-slate-900">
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
