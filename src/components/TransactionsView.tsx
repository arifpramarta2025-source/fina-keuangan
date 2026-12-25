import React, { useMemo, useState } from 'react';
import { Download, History, Loader2, Plus, RotateCcw, Search } from 'lucide-react';
import { useCategories } from '../hooks/useCategories';
import { useDialogs } from '../hooks/useDialogs';
import { Transaction, TransactionType } from '../types';
import { allCategoryNames } from '../utils/categories';
import { formatDateIndo, formatIDR } from '../utils/constants';
import { groupByDate } from '../utils/dateGroups';
import {
  NO_FILTERS,
  TransactionFilters,
  filterTransactions,
  totalsByType,
} from '../utils/transactionFilter';
import { ActivityLogView } from './ActivityLogView';
import { DayDetailModal } from './DayDetailModal';
import { DayHeader } from './DayHeader';
import { TransactionCard } from './TransactionCard';
import { HistoryLoader, OlderHistoryNotice } from './transactions/OlderHistoryNotice';
import { TransactionFilterBar } from './transactions/TransactionFilterBar';
import { TransactionRow } from './transactions/TransactionRow';

interface TransactionsViewProps {
  transactions: Transaction[];
  onOpenManualModal: (tx?: Transaction, preset?: { date: string; type: TransactionType }) => void;
  /** With a day, the new transaction starts on that day. */
  onOpenSmartText: (day?: string) => void;
  onOpenReceiptScanner: (day?: string) => void;
  onSelectTransactionForDetail: (tx: Transaction) => void;
  onDeleteTransaction: (id: string) => void;
  /** Opens the form with this transaction's details as a new transaction dated today. */
  onCopyTransaction: (tx: Transaction) => void;
  onResetData: () => void;
  onExportCsv: () => Promise<void>;
  history: HistoryLoader;
  ledgerId: string;
}

export const TransactionsView: React.FC<TransactionsViewProps> = ({
  transactions,
  onOpenManualModal,
  onOpenSmartText,
  onOpenReceiptScanner,
  onSelectTransactionForDetail,
  onDeleteTransaction,
  onCopyTransaction,
  onResetData,
  onExportCsv,
  history,
  ledgerId,
}) => {
  const [isLogOpen, setIsLogOpen] = useState(false);
  const [openDay, setOpenDay] = useState<string | null>(null);
  const categories = useCategories();
  const [isExporting, setIsExporting] = useState(false);

  const [filters, setFilters] = useState<TransactionFilters>(NO_FILTERS);

  const dialogs = useDialogs();
  const confirmDelete = async (tx: Transaction) => {
    const confirmed = await dialogs.confirm({
      title: 'Hapus transaksi?',
      message: `"${tx.merchant}" (${formatIDR(tx.amount)}) akan dihapus permanen.`,
      confirmLabel: 'Hapus',
      danger: true,
    });
    if (confirmed) onDeleteTransaction(tx.id);
  };

  const filteredTransactions = useMemo(
    () => filterTransactions(transactions, filters),
    [transactions, filters]
  );
  const { sortBy } = filters;

  // Sorted by date, the list reads like a cash book: one heading per day. Sorted by amount,
  // days would be scattered, so the list stays flat and each row shows its own date.
  const isGroupedByDate = sortBy === 'date-desc' || sortBy === 'date-asc';
  const dateGroups = useMemo(
    () => (isGroupedByDate ? groupByDate(filteredTransactions) : []),
    [isGroupedByDate, filteredTransactions]
  );

  const filteredTotals = totalsByType(filteredTransactions);

  const renderRow = (tx: Transaction, showDate: boolean) => (
    <TransactionRow
      key={tx.id}
      tx={tx}
      showDate={showDate}
      onViewDetail={onSelectTransactionForDetail}
      onEdit={onOpenManualModal}
      onCopy={onCopyTransaction}
      onDelete={confirmDelete}
    />
  );

  const allCategories = Array.from(
    new Set([...allCategoryNames(categories), ...transactions.map((t) => t.category)])
  );

  return (
    <div className="space-y-6">
      {/* Top Controls Banner */}
      <div className="p-6 rounded-2xl bg-white border border-slate-200 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-base sm:text-lg font-bold text-slate-900">
              Riwayat Transaksi & Buku Kas
            </h2>
            <p className="text-xs text-slate-500">
              Kelola, cari, dan tinjau seluruh rekaman pemasukan dan pengeluaran Anda
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setIsLogOpen(!isLogOpen)}
              aria-pressed={isLogOpen}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
            >
              <History className="w-3.5 h-3.5" />
              <span>{isLogOpen ? 'Tutup Log' : 'Log Aktivitas'}</span>
            </button>

            <button
              onClick={async () => {
                setIsExporting(true);
                await onExportCsv();
                setIsExporting(false);
              }}
              disabled={isExporting}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors"
              title="Download seluruh transaksi format CSV"
            >
              {isExporting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>Ekspor CSV</span>
            </button>

            <button
              onClick={onResetData}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-500 hover:text-slate-700 bg-white border border-slate-200 hover:bg-slate-50 rounded-xl transition-colors"
              title="Hapus semua transaksi secara permanen"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Hapus Semua</span>
            </button>

            <button
              onClick={() => onOpenManualModal()}
              className="flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 rounded-xl transition-colors shadow-xs"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Tambah Baru</span>
            </button>
          </div>
        </div>

        <TransactionFilterBar
          filters={filters}
          onChange={(patch) => setFilters((current) => ({ ...current, ...patch }))}
          categoryNames={allCategories}
        />

        {/* Filter Summary Counter */}
        <div className="flex flex-wrap items-center justify-between text-xs text-slate-500 pt-2 border-t border-slate-100">
          <span>
            Menampilkan <strong className="text-slate-900">{filteredTransactions.length}</strong>{' '}
            dari {transactions.length} transaksi
          </span>
          <div className="flex items-center gap-3">
            {filteredTotals.income > 0 && (
              <span className="text-teal-700 font-medium">
                Pemasukan: +{formatIDR(filteredTotals.income)}
              </span>
            )}
            {filteredTotals.expense > 0 && (
              <span className="text-rose-700 font-medium">
                Pengeluaran: -{formatIDR(filteredTotals.expense)}
              </span>
            )}
          </div>
        </div>
      </div>

      {isLogOpen && <ActivityLogView ledgerId={ledgerId} />}

      <OlderHistoryNotice history={history} />

      {/* Transactions Table */}
      <div className="p-4 md:p-6 rounded-2xl bg-white border border-slate-200 shadow-xs overflow-hidden">
        {filteredTransactions.length === 0 ? (
          <div className="py-12 text-center space-y-3">
            <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center">
              <Search className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-slate-700">
              Tidak ada transaksi yang cocok dengan filter
            </p>
            <p className="text-xs text-slate-400">
              Coba reset filter atau catat transaksi baru lewat tombol di atas
            </p>
          </div>
        ) : (
          <>
            {isGroupedByDate ? (
              <div className="min-[900px]:hidden space-y-5">
                {dateGroups.map((group) => (
                  <section key={group.date} aria-label={`Transaksi ${formatDateIndo(group.date)}`}>
                    <DayHeader group={group} onOpen={setOpenDay} />
                    <ul className="mt-3 px-1 divide-y divide-slate-100">
                      {group.transactions.map((tx) => (
                        <TransactionCard
                          key={tx.id}
                          tx={tx}
                          showDate={false}
                          onViewDetail={onSelectTransactionForDetail}
                          onEdit={onOpenManualModal}
                          onCopy={onCopyTransaction}
                          onDelete={confirmDelete}
                        />
                      ))}
                    </ul>
                  </section>
                ))}
              </div>
            ) : (
              <ul className="min-[900px]:hidden divide-y divide-slate-100">
                {filteredTransactions.map((tx) => (
                  <TransactionCard
                    key={tx.id}
                    tx={tx}
                    onViewDetail={onSelectTransactionForDetail}
                    onEdit={onOpenManualModal}
                    onCopy={onCopyTransaction}
                    onDelete={confirmDelete}
                  />
                ))}
              </ul>
            )}

            <div className="hidden min-[900px]:block overflow-x-auto">
              <table className="w-full table-fixed text-left text-xs">
                <colgroup>
                  <col />
                  <col className="w-[24%]" />
                  <col className="w-32" />
                  <col className="w-20" />
                  <col className="w-32" />
                  <col className="w-24" />
                </colgroup>
                <thead>
                  <tr className="border-b border-slate-200 text-slate-400 font-semibold uppercase tracking-wider text-[11px]">
                    <th className="pb-3 pr-4">Merchant / Sumber</th>
                    <th className="pb-3 pr-4">Kategori & Alokasi</th>
                    <th className="pb-3 pr-4">{isGroupedByDate ? 'Metode' : 'Tanggal & Metode'}</th>
                    <th className="pb-3 pr-4">Dicatat</th>
                    <th className="pb-3 pr-4 text-right">Nominal</th>
                    <th className="pb-3 text-right">Aksi</th>
                  </tr>
                </thead>
                {isGroupedByDate ? (
                  dateGroups.map((group, index) => (
                    <tbody key={group.date} className="divide-y divide-slate-100">
                      <tr>
                        <th
                          colSpan={6}
                          scope="rowgroup"
                          className={`${index === 0 ? 'pt-1' : 'pt-5'} pb-2 font-normal text-left normal-case tracking-normal`}
                        >
                          <DayHeader group={group} onOpen={setOpenDay} />
                        </th>
                      </tr>
                      {group.transactions.map((tx) => renderRow(tx, false))}
                    </tbody>
                  ))
                ) : (
                  <tbody className="divide-y divide-slate-100">
                    {filteredTransactions.map((tx) => renderRow(tx, true))}
                  </tbody>
                )}
              </table>
            </div>
          </>
        )}
      </div>
      {openDay && (
        <DayDetailModal
          date={openDay}
          transactions={transactions}
          onClose={() => setOpenDay(null)}
          onAddManual={(date) => onOpenManualModal(undefined, { date, type: 'expense' })}
          onAddWithAi={(date) => onOpenSmartText(date)}
          onScanReceipt={(date) => onOpenReceiptScanner(date)}
          onEdit={(tx) => onOpenManualModal(tx)}
          onCopy={onCopyTransaction}
          onDelete={confirmDelete}
          onViewDetail={onSelectTransactionForDetail}
        />
      )}
    </div>
  );
};
