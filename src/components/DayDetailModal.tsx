import React from 'react';
import { useModalKeys } from '../hooks/useModalKeys';
import { ArrowLeft, Camera, Plus, Sparkles } from 'lucide-react';
import { Transaction } from '../types';
import { formatIDR } from '../utils/constants';
import { describeDay, formatDayTitle } from '../utils/dateGroups';
import { TransactionCard } from './TransactionCard';

interface DayDetailModalProps {
  date: string;
  /** Every loaded transaction; this page picks the ones on its date. */
  transactions: Transaction[];
  onClose: () => void;
  /** The three ways to record, each starting on this date. */
  onAddWithAi: (date: string) => void;
  onScanReceipt: (date: string) => void;
  onAddManual: (date: string) => void;
  onEdit: (tx: Transaction) => void;
  onCopy: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
  onViewDetail: (tx: Transaction) => void;
}

/** One day's own page: its totals, its transactions, and adding more on that date. */
export const DayDetailModal: React.FC<DayDetailModalProps> = ({
  date,
  transactions,
  onClose,
  onAddWithAi,
  onScanReceipt,
  onAddManual,
  onEdit,
  onCopy,
  onDelete,
  onViewDetail,
}) => {
  useModalKeys(true, { onClose });
  const dayTransactions = transactions.filter((tx) => tx.date === date);
  const income = dayTransactions
    .filter((tx) => tx.type === 'income')
    .reduce((sum, tx) => sum + tx.amount, 0);
  const expense = dayTransactions
    .filter((tx) => tx.type === 'expense')
    .reduce((sum, tx) => sum + tx.amount, 0);
  const balance = income - expense;
  const { relative } = describeDay(date);
  const title = formatDayTitle(date);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs"
      onClick={(event) => event.target === event.currentTarget && onClose()}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="day-detail-title"
        className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]"
      >
        <div className="px-4 py-3 border-b border-slate-100 flex items-center gap-2">
          <button
            type="button"
            onClick={onClose}
            aria-label="Kembali ke riwayat"
            className="w-10 h-10 flex items-center justify-center rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="min-w-0">
            <h3 id="day-detail-title" className="font-semibold text-slate-900 text-sm truncate">
              {title}
            </h3>
            {relative && <p className="text-xs text-slate-500">{relative}</p>}
          </div>
        </div>

        <dl className="grid grid-cols-3 gap-2 px-4 py-3 border-b border-slate-100 text-center">
          <div>
            <dt className="text-[11px] text-slate-500">Pemasukan</dt>
            <dd className="text-sm font-bold text-teal-600 break-words">{formatIDR(income)}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-slate-500">Pengeluaran</dt>
            <dd className="text-sm font-bold text-rose-700 break-words">{formatIDR(expense)}</dd>
          </div>
          <div>
            <dt className="text-[11px] text-slate-500">Saldo</dt>
            <dd
              className={`text-sm font-bold break-words ${balance < 0 ? 'text-rose-700' : 'text-slate-900'}`}
            >
              {balance < 0 ? '-' : ''}
              {formatIDR(Math.abs(balance))}
            </dd>
          </div>
        </dl>

        <div className="flex-1 overflow-y-auto px-4 py-3">
          {dayTransactions.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500">
              Belum ada transaksi di tanggal ini.
            </p>
          ) : (
            <ul className="divide-y divide-slate-100">
              {dayTransactions.map((tx) => (
                <TransactionCard
                  key={tx.id}
                  tx={tx}
                  showDate={false}
                  onViewDetail={onViewDetail}
                  onEdit={onEdit}
                  onCopy={onCopy}
                  onDelete={onDelete}
                />
              ))}
            </ul>
          )}
        </div>

        <div className="px-4 py-3 border-t border-slate-100 space-y-2">
          <p className="text-[11px] text-slate-500">Catat transaksi di tanggal ini</p>
          <div className="grid grid-cols-3 gap-2">
            <button
              type="button"
              onClick={() => onAddWithAi(date)}
              className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 rounded-xl transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              <span>Catat AI</span>
            </button>
            <button
              type="button"
              onClick={() => onScanReceipt(date)}
              className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold text-teal-700 bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-xl transition-colors"
            >
              <Camera className="w-3.5 h-3.5 shrink-0" />
              <span>Scan Struk</span>
            </button>
            <button
              type="button"
              onClick={() => onAddManual(date)}
              className="flex items-center justify-center gap-1.5 py-2.5 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors"
            >
              <Plus className="w-3.5 h-3.5 shrink-0" />
              <span>Manual</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
