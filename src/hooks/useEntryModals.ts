import { useState } from 'react';
import { Transaction, TransactionType } from '../types';

export interface ManualPreset {
  date: string;
  type: TransactionType;
}

/** Which pop up is open and what it was opened with. EntryModals draws them. */
export function useEntryModals() {
  const [isSmartTextOpen, setIsSmartTextOpen] = useState(false);
  const [smartTextInitial, setSmartTextInitial] = useState('');
  const [isReceiptScannerOpen, setIsReceiptScannerOpen] = useState(false);
  // The day a new AI or receipt transaction belongs to, when started from that day's page.
  const [chosenDay, setChosenDay] = useState<string | null>(null);
  const [isManualOpen, setIsManualOpen] = useState(false);
  const [editingTransaction, setEditingTransaction] = useState<Transaction | null>(null);
  const [copySource, setCopySource] = useState<Transaction | null>(null);
  const [manualPreset, setManualPreset] = useState<ManualPreset | null>(null);
  const [receiptDetail, setReceiptDetail] = useState<Transaction | null>(null);
  const [isInstallGuideOpen, setIsInstallGuideOpen] = useState(false);

  return {
    isSmartTextOpen,
    smartTextInitial,
    isReceiptScannerOpen,
    chosenDay,
    isManualOpen,
    editingTransaction,
    copySource,
    manualPreset,
    receiptDetail,
    isInstallGuideOpen,

    /** Catat AI, optionally with text already typed and a day to save on. */
    openSmartText: (initialText?: string, day?: string) => {
      setSmartTextInitial(initialText || '');
      setChosenDay(day || null);
      setIsSmartTextOpen(true);
    },
    closeSmartText: () => {
      setIsSmartTextOpen(false);
      setSmartTextInitial('');
      setChosenDay(null);
    },

    openReceiptScanner: (day?: string) => {
      setChosenDay(day || null);
      setIsReceiptScannerOpen(true);
    },
    closeReceiptScanner: () => {
      setIsReceiptScannerOpen(false);
      setChosenDay(null);
    },

    /** The manual form: empty, editing a transaction, or new with a date and type set. */
    openManual: (txToEdit?: Transaction, preset?: ManualPreset) => {
      setCopySource(null);
      setEditingTransaction(txToEdit || null);
      setManualPreset(txToEdit ? null : preset || null);
      setIsManualOpen(true);
    },
    /** The manual form filled from an existing transaction, saved as a new one. */
    openCopy: (source: Transaction) => {
      setEditingTransaction(null);
      setManualPreset(null);
      setCopySource(source);
      setIsManualOpen(true);
    },
    closeManual: () => {
      setIsManualOpen(false);
      setEditingTransaction(null);
      setManualPreset(null);
      setCopySource(null);
    },

    openReceiptDetail: (transaction: Transaction) => setReceiptDetail(transaction),
    closeReceiptDetail: () => setReceiptDetail(null),

    openInstallGuide: () => setIsInstallGuideOpen(true),
    closeInstallGuide: () => setIsInstallGuideOpen(false),
  };
}

export type EntryModalsState = ReturnType<typeof useEntryModals>;
