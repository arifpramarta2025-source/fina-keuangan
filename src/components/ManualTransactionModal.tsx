import React, { useState, useEffect, useRef } from 'react';
import { X, PlusCircle, Check, Copy } from 'lucide-react';
import { Transaction, TransactionType } from '../types';
import { formatDateIndo, getLocalDateString } from '../utils/constants';
import { formatDayTitle } from '../utils/dateGroups';
import { useCategories } from '../hooks/useCategories';
import { defaultCategory } from '../utils/categories';
import { TransactionFields, TransactionFieldValues } from './TransactionFields';
import { useModalKeys } from '../hooks/useModalKeys';
import { errorMessage } from '../utils/errors';

interface ManualTransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSave: (transaction: Omit<Transaction, 'id' | 'createdAt'>, editId?: string) => Promise<void>;
  initialTransaction?: Transaction | null;
  /** A new transaction started from a day's page: its date and type are already known. */
  preset?: { date: string; type: TransactionType } | null;
  /** A new transaction copied from an earlier one: same details, dated today. */
  copyFrom?: Transaction | null;
}

export const ManualTransactionModal: React.FC<ManualTransactionModalProps> = ({
  isOpen,
  onClose,
  onSave,
  initialTransaction,
  preset,
  copyFrom,
}) => {
  const categories = useCategories();
  const emptyFields = (): TransactionFieldValues => {
    const type = preset?.type ?? 'expense';
    return {
      type,
      amount: 0,
      merchant: '',
      category: defaultCategory(categories, type),
      subCategory: '',
      date: preset?.date ?? getLocalDateString(),
      paymentMethod: 'QRIS / E-Wallet',
      budgetClassification: type === 'income' ? 'savings' : 'needs',
      notes: '',
    };
  };

  const [fields, setFields] = useState<TransactionFieldValues>(emptyFields);
  const [isSaving, setIsSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  useModalKeys(isOpen, {
    onClose,
    onEnter: () => formRef.current?.requestSubmit(),
  });
  const { type, amount, merchant } = fields;
  const updateFields = (patch: Partial<TransactionFieldValues>) =>
    setFields((current) => ({ ...current, ...patch }));

  useEffect(() => {
    setSaveError(null);
    const source = initialTransaction || copyFrom;
    setFields(
      source
        ? {
            type: source.type,
            amount: source.amount,
            merchant: source.merchant,
            category: source.category,
            subCategory: source.subCategory || '',
            date: initialTransaction ? source.date : getLocalDateString(),
            paymentMethod: source.paymentMethod,
            budgetClassification: source.budgetClassification,
            notes: source.notes || '',
          }
        : emptyFields()
    );
    // Refills the form when it opens or its source changes. emptyFields is new on every
    // render, so listing it would wipe what the owner is typing.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialTransaction, copyFrom, preset, isOpen, categories]);

  const isCopy = !initialTransaction && Boolean(copyFrom);

  // Adjust default category on type toggle
  const handleTypeChange = (newType: 'income' | 'expense') => {
    updateFields({
      type: newType,
      subCategory: '',
      category: defaultCategory(categories, newType),
      budgetClassification: newType === 'income' ? 'savings' : 'needs',
    });
  };

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (amount <= 0 || !merchant.trim() || isSaving) return;

    setIsSaving(true);
    setSaveError(null);

    try {
      await onSave(
        {
          ...fields,
          merchant: merchant.trim(),
          subCategory: (fields.subCategory || '').trim(),
          budgetClassification: type === 'income' ? 'savings' : fields.budgetClassification,
          notes: (fields.notes || '').trim(),
        },
        initialTransaction?.id
      );
      onClose();
    } catch (error) {
      console.error('Failed saving transaction:', error);
      setSaveError(errorMessage(error) || 'Transaksi gagal disimpan. Silakan coba lagi.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-lg overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-slate-900 flex items-center justify-center text-white">
              {isCopy ? <Copy className="w-4 h-4" /> : <PlusCircle className="w-4 h-4" />}
            </div>
            <div>
              <h3 className="font-semibold text-slate-900 text-sm">
                {initialTransaction
                  ? 'Edit Transaksi'
                  : isCopy
                    ? 'Salin Transaksi'
                    : 'Tambah Transaksi Manual'}
              </h3>
              <p className="text-xs text-slate-500">
                {isCopy && copyFrom
                  ? `Dari ${copyFrom.merchant}, ${formatDateIndo(copyFrom.date)}. Ubah yang perlu lalu simpan.`
                  : !initialTransaction && preset
                    ? `Untuk ${formatDayTitle(preset.date)}`
                    : 'Isi rincian transaksi buku kas pribadi Anda'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup"
            className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form ref={formRef} onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4">
          {/* Income vs Expense Segmented Switcher */}
          <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
            <button
              type="button"
              onClick={() => handleTypeChange('expense')}
              className={`py-2 text-xs font-semibold rounded-lg transition-all ${
                type === 'expense'
                  ? 'bg-white text-rose-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pengeluaran
            </button>
            <button
              type="button"
              onClick={() => handleTypeChange('income')}
              className={`py-2 text-xs font-semibold rounded-lg transition-all ${
                type === 'income'
                  ? 'bg-white text-emerald-700 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Pemasukan
            </button>
          </div>

          <TransactionFields value={fields} onChange={updateFields} />

          {saveError && (
            <p role="alert" className="text-xs text-rose-600">
              {saveError}
            </p>
          )}

          {/* Action Button */}
          <button
            type="submit"
            disabled={amount <= 0 || !merchant.trim() || isSaving}
            className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 transition-colors shadow-xs"
          >
            <Check className="w-4 h-4" />
            <span>
              {isSaving
                ? 'Menyimpan...'
                : initialTransaction
                  ? 'Perbarui Transaksi'
                  : 'Simpan Transaksi'}
            </span>
          </button>
        </form>
      </div>
    </div>
  );
};
