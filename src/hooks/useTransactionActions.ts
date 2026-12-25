import {
  addTransactionToFirestore,
  confirmWrite,
  deleteTransactionFromFirestore,
  deleteTransactionsInBatches,
  fetchEveryTransaction,
  recordActivity,
  updateTransactionInFirestore,
} from '../services/firestoreService';
import { Transaction } from '../types';
import { exportTransactionsCSV } from '../utils/storage';
import { touchesOlderHistory } from '../utils/transactionWindow';
import { useDialogs } from './useDialogs';
import { errorMessage } from '../utils/errors';

interface TransactionActionsInput {
  ledgerId: string | null;
  /** Every loaded transaction. */
  transactions: Transaction[];
  windowStart: string;
  /** Re-reads older history after a change the live listener cannot see. */
  refreshHistory: () => Promise<void>;
}

/** Saving, deleting and exporting transactions, with the messages shown when one fails. */
export function useTransactionActions({
  ledgerId,
  transactions,
  windowStart,
  refreshHistory,
}: TransactionActionsInput) {
  const dialogs = useDialogs();

  /** Adds a transaction, or updates the one with editId. Throws so the form can show why. */
  const save = async (txData: Omit<Transaction, 'id' | 'createdAt'>, editId?: string) => {
    if (!ledgerId) return;

    const previous = transactions.find((tx) => tx.id === editId);
    if (editId) {
      if (!previous) throw new Error('Transaksi tidak ditemukan. Muat ulang halaman.');
      await confirmWrite(() => updateTransactionInFirestore(ledgerId, editId, txData, previous));
    } else {
      const newTx: Transaction = {
        ...txData,
        id: `tx-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
        createdAt: new Date().toISOString(),
      };
      await confirmWrite(() => addTransactionToFirestore(ledgerId, newTx));
    }

    if (touchesOlderHistory([previous?.date, txData.date], windowStart)) {
      await refreshHistory();
    }
  };

  const remove = async (id: string) => {
    const transaction = transactions.find((tx) => tx.id === id);
    if (!ledgerId || !transaction) return;
    try {
      await confirmWrite(() => deleteTransactionFromFirestore(ledgerId, transaction));
      if (touchesOlderHistory([transaction.date], windowStart)) {
        await refreshHistory();
      }
    } catch (error) {
      await dialogs.notify(errorMessage(error) || 'Transaksi gagal dihapus. Silakan coba lagi.');
    }
  };

  const exportCsv = async () => {
    if (!ledgerId) return;
    try {
      exportTransactionsCSV(await fetchEveryTransaction(ledgerId));
    } catch (error) {
      console.error('Failed exporting transactions:', error);
      await dialogs.notify(
        'CSV gagal dibuat, tidak ada file yang diunduh. Periksa koneksi lalu coba lagi.'
      );
    }
  };

  /** Deletes every transaction, after the owner types the confirmation word. */
  const removeAll = async () => {
    if (!ledgerId) return;

    let everyTransaction: Transaction[];
    try {
      // Deleting from the loaded list alone would leave older history behind.
      everyTransaction = await fetchEveryTransaction(ledgerId);
    } catch (error) {
      console.error('Failed reading transactions before reset:', error);
      await dialogs.notify(
        'Data gagal dibaca, tidak ada yang dihapus. Periksa koneksi lalu coba lagi.'
      );
      return;
    }

    const confirmed = await dialogs.confirm({
      title: 'Hapus semua transaksi?',
      message: `Tindakan ini menghapus permanen ${everyTransaction.length} transaksi dan tidak bisa dibatalkan. Unduh cadangan dulu di menu Anggaran.`,
      confirmLabel: 'Hapus Semua',
      danger: true,
      typedWord: 'HAPUS',
    });
    if (!confirmed) return;

    try {
      await recordActivity(ledgerId, {
        action: 'delete_all',
        summary: `Menjalankan Hapus Semua untuk ${everyTransaction.length} transaksi`,
      });
      // The line above is the log entry for the whole run, so the rows go in batches.
      await deleteTransactionsInBatches(ledgerId, everyTransaction);
    } catch (error) {
      await dialogs.notify(
        errorMessage(error) || 'Sebagian transaksi gagal dihapus. Silakan cek Riwayat.'
      );
    } finally {
      await refreshHistory();
    }
  };

  return { save, remove, exportCsv, removeAll };
}
