import React from 'react';
import { ChevronRight, Eye } from 'lucide-react';
import { Transaction } from '../../types';
import { formatDateIndo, formatIDR } from '../../utils/constants';
import { recordedBy } from '../../utils/members';
import { TransactionCard } from '../TransactionCard';

/** How many of the newest transactions the dashboard lists. */
const RECENT_COUNT = 6;

interface RecentTransactionsCardProps {
  /** Every loaded transaction, newest first. */
  transactions: Transaction[];
  /** All transactions including history not loaded yet, when that count is known. */
  totalCount?: number;
  onViewAll: () => void;
  onViewDetail: (tx: Transaction) => void;
}

/** The newest transactions: cards on a phone, a table on a wide screen. */
export const RecentTransactionsCard: React.FC<RecentTransactionsCardProps> = ({
  transactions,
  totalCount,
  onViewAll,
  onViewDetail,
}) => {
  const recentTransactions = transactions.slice(0, RECENT_COUNT);

  return (
    <div className="p-4 md:p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-slate-900">Transaksi Terbaru</h3>
          <p className="text-xs text-slate-500">Catatan mutasi keuangan terkini</p>
        </div>
        <button
          onClick={onViewAll}
          className="shrink-0 text-right text-xs font-semibold text-slate-700 hover:text-slate-900 flex items-center gap-1"
        >
          <span>Lihat Semua Transaksi ({totalCount ?? transactions.length})</span>
          <ChevronRight className="w-4 h-4" />
        </button>
      </div>

      <ul className="min-[900px]:hidden divide-y divide-slate-100">
        {recentTransactions.map((tx) => (
          <TransactionCard key={tx.id} tx={tx} onViewDetail={onViewDetail} />
        ))}
      </ul>

      <div className="hidden min-[900px]:block overflow-x-auto">
        <table className="w-full table-fixed text-left text-xs">
          <colgroup>
            <col />
            <col className="w-[24%]" />
            <col className="w-32" />
            <col className="w-20" />
            <col className="w-32" />
            <col className="w-14" />
          </colgroup>
          <thead>
            <tr className="border-b border-slate-200 text-slate-400 font-medium">
              <th className="pb-2 pr-4">Merchant / Sumber</th>
              <th className="pb-2 pr-4">Kategori</th>
              <th className="pb-2 pr-4">Tanggal & Metode</th>
              <th className="pb-2 pr-4">Pencatat</th>
              <th className="pb-2 pr-4 text-right">Nominal</th>
              <th className="pb-2 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {recentTransactions.map((tx) => (
              <tr key={tx.id} className="hover:bg-slate-50/80 transition-colors group">
                <td className="py-3 pr-4">
                  <div className="flex items-center gap-2 min-w-0">
                    <div
                      className={`w-7 h-7 rounded-lg flex items-center justify-center text-xs shrink-0 ${
                        tx.type === 'income'
                          ? 'bg-teal-50 text-teal-700 font-bold'
                          : 'bg-slate-100 text-slate-700 font-bold'
                      }`}
                    >
                      {tx.type === 'income' ? '+' : '-'}
                    </div>
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-900 flex flex-wrap items-center gap-x-1.5">
                        <span className="min-w-0 break-words">{tx.merchant}</span>
                        {(tx.receiptImage || tx.hasReceiptImage) && (
                          <span
                            title="Struk tersimpan"
                            className="text-[11px] text-teal-700 bg-teal-50 px-1.5 py-0.2 rounded border border-teal-200/60"
                          >
                            Struk
                          </span>
                        )}
                      </div>
                      {tx.notes && (
                        <div className="text-xs text-slate-400 truncate" title={tx.notes}>
                          {tx.notes}
                        </div>
                      )}
                    </div>
                  </div>
                </td>
                <td className="py-3 pr-4 text-slate-700">
                  <div className="break-words">{tx.category}</div>
                  <span className="text-[11px] text-slate-400">
                    {tx.type === 'expense' ? tx.budgetClassification.toUpperCase() : ''}
                  </span>
                </td>
                <td className="py-3 pr-4 text-slate-600">
                  <div className="whitespace-nowrap">{formatDateIndo(tx.date)}</div>
                  <div className="text-[11px] text-slate-400 break-words">{tx.paymentMethod}</div>
                </td>
                <td className="py-3 pr-4 text-slate-600">{recordedBy(tx)}</td>
                <td className="py-3 pr-4 text-right whitespace-nowrap">
                  <span
                    className={`font-bold ${
                      tx.type === 'income' ? 'text-teal-600' : 'text-slate-900'
                    }`}
                  >
                    {tx.type === 'income' ? '+' : '-'}
                    {formatIDR(tx.amount)}
                  </span>
                </td>
                <td className="py-3 text-right">
                  {tx.receiptImage || tx.hasReceiptImage || (tx.items && tx.items.length > 0) ? (
                    <button
                      onClick={() => onViewDetail(tx)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-teal-50 transition-colors"
                      title="Lihat Detail Struk & Item"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <span className="text-slate-300 text-xs">-</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
