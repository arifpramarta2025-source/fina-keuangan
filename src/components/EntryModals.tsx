import React from 'react';
import { TransactionHistoryProvider } from '../hooks/useTransactionHistory';
import { EntryModalsState } from '../hooks/useEntryModals';
import { Transaction } from '../types';
import { InstallGuideModal } from './InstallGuideModal';
import { ManualTransactionModal } from './ManualTransactionModal';
import { ReceiptDetailModal } from './ReceiptDetailModal';
import { ReceiptScannerModal } from './ReceiptScannerModal';
import { SmartTextModal } from './SmartTextModal';

interface EntryModalsProps {
  modals: EntryModalsState;
  ledgerId: string;
  /** Every loaded transaction; the forms suggest merchants from them. */
  transactions: Transaction[];
  onSave: (transaction: Omit<Transaction, 'id' | 'createdAt'>, editId?: string) => Promise<void>;
}

/** Every pop up the app can open, drawn from the state in useEntryModals. */
export const EntryModals: React.FC<EntryModalsProps> = ({
  modals,
  ledgerId,
  transactions,
  onSave,
}) => (
  <>
    <TransactionHistoryProvider value={transactions}>
      <SmartTextModal
        isOpen={modals.isSmartTextOpen}
        onClose={modals.closeSmartText}
        onSave={onSave}
        initialText={modals.smartTextInitial}
        defaultDate={modals.chosenDay}
      />

      <ReceiptScannerModal
        isOpen={modals.isReceiptScannerOpen}
        onClose={modals.closeReceiptScanner}
        onSave={onSave}
        defaultDate={modals.chosenDay}
      />

      <ManualTransactionModal
        isOpen={modals.isManualOpen}
        onClose={modals.closeManual}
        onSave={onSave}
        initialTransaction={modals.editingTransaction}
        preset={modals.manualPreset}
        copyFrom={modals.copySource}
      />
    </TransactionHistoryProvider>

    <ReceiptDetailModal
      userId={ledgerId}
      transaction={modals.receiptDetail}
      onClose={modals.closeReceiptDetail}
    />

    <InstallGuideModal isOpen={modals.isInstallGuideOpen} onClose={modals.closeInstallGuide} />
  </>
);
