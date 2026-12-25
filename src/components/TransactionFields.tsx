import React from 'react';
import { BudgetClassification, PaymentMethod } from '../types';
import { useCategories } from '../hooks/useCategories';
import { visibleCategoryNames } from '../utils/categories';
import { PAYMENT_METHODS, withCurrentOption } from '../utils/constants';
import { SubCategoryField } from './SubCategoryField';
import { MerchantField } from './MerchantField';
import { AmountInput } from './AmountInput';
import { useTransactionHistory } from '../hooks/useTransactionHistory';
import { usualClassification } from '../utils/suggestions';

export interface TransactionFieldValues {
  type: 'income' | 'expense';
  amount: number;
  merchant: string;
  category: string;
  subCategory?: string;
  date: string;
  paymentMethod: PaymentMethod | string;
  budgetClassification: BudgetClassification;
  notes?: string;
}

interface TransactionFieldsProps {
  value: TransactionFieldValues;
  onChange: (patch: Partial<TransactionFieldValues>) => void;
  /** A note under the date, e.g. when the date could not be read and today was used. */
  dateHint?: string | null;
}

const LABEL = 'block text-xs font-medium text-slate-700 mb-1';
const INPUT =
  'w-full px-3 py-2 text-xs text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500';

/**
 * The transaction form shared by manual entry, Catat AI and Scan Struk. One component keeps the
 * fields in the same order with the same labels in every mode.
 */
export const TransactionFields: React.FC<TransactionFieldsProps> = ({
  value,
  onChange,
  dateHint,
}) => {
  const categories = useCategories();
  const isIncome = value.type === 'income';
  const history = useTransactionHistory();

  return (
    <div className="space-y-3">
      <div>
        <label htmlFor="tx-amount" className={LABEL}>
          Nominal
        </label>
        <div className="relative">
          <span className="absolute left-3.5 top-2.5 text-sm font-semibold text-slate-400">Rp</span>
          <AmountInput
            id="tx-amount"
            required
            value={value.amount || 0}
            step={1000}
            onChange={(amount) => onChange({ amount })}
            className="w-full pl-10 pr-3.5 py-2.5 text-base font-bold text-slate-900 bg-slate-50 border border-slate-200 rounded-xl focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
          />
        </div>
      </div>

      <MerchantField
        type={value.type}
        value={value.merchant}
        onChange={(merchant) => onChange({ merchant })}
        onPick={(suggestion) => {
          const knownCategory = visibleCategoryNames(categories, value.type).includes(
            suggestion.category
          );
          onChange({
            merchant: suggestion.merchant,
            ...(knownCategory
              ? { category: suggestion.category, subCategory: suggestion.subCategory }
              : {}),
            paymentMethod: suggestion.paymentMethod,
            ...(isIncome ? {} : { budgetClassification: suggestion.budgetClassification }),
            // A typed amount stays; an empty one takes the last amount.
            ...(value.amount > 0 ? {} : { amount: suggestion.lastAmount }),
          });
        }}
        labelClassName={LABEL}
        inputClassName={INPUT}
      />

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="tx-category" className={LABEL}>
            Kategori
          </label>
          <select
            id="tx-category"
            value={value.category}
            onChange={(e) => {
              const category = e.target.value;
              // Each category usually sits in one allocation, so the form follows the history.
              const usual = isIncome ? null : usualClassification(history, category);
              onChange({
                category,
                subCategory: '',
                ...(usual ? { budgetClassification: usual } : {}),
              });
            }}
            className={INPUT}
          >
            {withCurrentOption(visibleCategoryNames(categories, value.type), value.category).map(
              (cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              )
            )}
          </select>
        </div>

        <SubCategoryField
          category={value.category}
          value={value.subCategory || ''}
          onChange={(subCategory) => onChange({ subCategory })}
          labelClassName={LABEL}
          inputClassName={INPUT}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="tx-date" className={LABEL}>
            Tanggal
          </label>
          <input
            id="tx-date"
            type="date"
            required
            value={value.date}
            onChange={(e) => onChange({ date: e.target.value })}
            className={INPUT}
          />
        </div>

        <div>
          <label htmlFor="tx-payment" className={LABEL}>
            Metode Bayar
          </label>
          <select
            id="tx-payment"
            value={value.paymentMethod}
            onChange={(e) => onChange({ paymentMethod: e.target.value })}
            className={INPUT}
          >
            {withCurrentOption(PAYMENT_METHODS, value.paymentMethod).map((method) => (
              <option key={method} value={method}>
                {method}
              </option>
            ))}
          </select>
        </div>
      </div>
      {dateHint && (
        <p role="status" className="-mt-1.5 text-xs text-amber-700">
          {dateHint}
        </p>
      )}

      {!isIncome && (
        <div>
          <label htmlFor="tx-allocation" className={LABEL}>
            Alokasi 50/30/20
          </label>
          <select
            id="tx-allocation"
            value={value.budgetClassification}
            onChange={(e) =>
              onChange({ budgetClassification: e.target.value as BudgetClassification })
            }
            className={INPUT}
          >
            <option value="needs">Needs (Kebutuhan Pokok - 50%)</option>
            <option value="wants">Wants (Keinginan - 30%)</option>
            <option value="savings">Savings (Tabungan / Investasi - 20%)</option>
          </select>
        </div>
      )}

      <div>
        <label htmlFor="tx-notes" className={LABEL}>
          Catatan (Opsional)
        </label>
        <input
          id="tx-notes"
          type="text"
          value={value.notes || ''}
          onChange={(e) => onChange({ notes: e.target.value })}
          placeholder="Contoh: Beli tiket nonton bioskop bareng teman"
          className={INPUT}
        />
      </div>
    </div>
  );
};
