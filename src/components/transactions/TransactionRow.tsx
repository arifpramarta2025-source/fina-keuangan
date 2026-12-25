import React from 'react';
import { Copy, Edit2, Eye, Receipt, Trash2 } from 'lucide-react';
import { Transaction } from '../../types';
import { formatDateIndo, formatIDR } from '../../utils/constants';
import { recordedBy } from '../../utils/members';

interface TransactionRowProps {
  tx: Transaction;
  /** Off when the row sits under a day heading that already gives the date. */
  showDate: boolean;
  onViewDetail: (tx: Transaction) => void;
  onEdit: (tx: Transaction) => void;
  onCopy: (tx: Transaction) => void;
  onDelete: (tx: Transaction) => void;
}

/** One transaction as a table row, on wide screens. Phones use TransactionCard instead. */
export const TransactionRow: React.FC<TransactionRowProps> = ({
  tx,
  showDate,
  onViewDetail,
  onEdit,
  onCopy,
  onDelete,
}) => (
  <tr className="hover:bg-slate-50/70 transition-colors group">
    <td className="py-3.5 pr-4">
      <div className="flex items-center gap-2.5 min-w-0">
        <div
          className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-bold shrink-0 ${
            tx.type === 'income' ? 'bg-teal-50 text-teal-700' : 'bg-slate-100 text-slate-700'
          }`}
        >
          {tx.type === 'income' ? '+' : '-'}
        </div>
        <div className="min-w-0">
          <div className="font-bold text-slate-900 flex flex-wrap items-center gap-x-1.5 break-words">
            <span className="min-w-0 break-words">{tx.merchant}</span>
            {(tx.receiptImage || tx.hasReceiptImage) && (
              <button
                onClick={() => onViewDetail(tx)}
                title="Lihat struk belanja"
                className="text-[11px] text-teal-700 bg-teal-50 px-1.5 py-0.5 rounded border border-teal-200 hover:bg-teal-100 flex items-center gap-1"
              >
                <Receipt className="w-3 h-3" />
                <span>Struk</span>
              </button>
            )}
          </div>
          {tx.notes && (
            <p className="text-xs text-slate-500 line-clamp-2 break-words" title={tx.notes}>
              {tx.notes}
            </p>
          )}
        </div>
      </div>
    </td>

    <td className="py-3.5 pr-4">
      <div className="text-slate-800 font-medium break-words">{tx.category}</div>
      <div className="text-[11px] text-slate-400 break-words">
        {[tx.type === 'expense' ? tx.budgetClassification.toUpperCase() : '', tx.subCategory]
          .filter(Boolean)
          .join(' · ')}
      </div>
    </td>

    <td className="py-3.5 pr-4 text-slate-600">
      {showDate && <div className="whitespace-nowrap">{formatDateIndo(tx.date)}</div>}
      <div className={showDate ? 'text-[11px] text-slate-400 break-words' : 'break-words'}>
        {tx.paymentMethod}
      </div>
    </td>

    <td className="py-3.5 pr-4 text-slate-600 font-medium">{recordedBy(tx)}</td>

    <td className="py-3.5 pr-4 text-right whitespace-nowrap">
      <span className={`font-bold ${tx.type === 'income' ? 'text-teal-600' : 'text-slate-900'}`}>
        {tx.type === 'income' ? '+' : '-'}
        {formatIDR(tx.amount)}
      </span>
    </td>

    <td className="py-3.5 text-right">
      <div className="flex items-center justify-end gap-1">
        {tx.receiptImage || tx.hasReceiptImage || (tx.items && tx.items.length > 0) ? (
          <button
            onClick={() => onViewDetail(tx)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-teal-700 hover:bg-teal-50"
            title="Detail Struk"
          >
            <Eye className="w-3.5 h-3.5" />
          </button>
        ) : null}

        <button
          onClick={() => onCopy(tx)}
          className="p-1.5 rounded-lg text-slate-400 hover:text-emerald-700 hover:bg-emerald-50"
          title="Salin jadi transaksi baru"
          aria-label={`Salin ${tx.merchant}`}
        >
          <Copy className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => onEdit(tx)}
          className="p-1.5 rounded-lg text-slate-400 hover:text-blue-700 hover:bg-blue-50"
          title="Edit Transaksi"
        >
          <Edit2 className="w-3.5 h-3.5" />
        </button>

        <button
          onClick={() => onDelete(tx)}
          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
          title="Hapus Transaksi"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </td>
  </tr>
);
