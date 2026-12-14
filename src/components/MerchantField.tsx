import React, { useId, useMemo, useState } from 'react';
import { History } from 'lucide-react';
import type { TransactionType } from '../types';
import { useTransactionHistory } from '../hooks/useTransactionHistory';
import { buildSuggestions, matchSuggestions, TransactionSuggestion } from '../utils/suggestions';
import { formatDateIndo, formatIDR } from '../utils/constants';

interface MerchantFieldProps {
  type: TransactionType;
  value: string;
  onChange: (merchant: string) => void;
  /** A suggestion was picked: fill the other fields from that earlier transaction. */
  onPick: (suggestion: TransactionSuggestion) => void;
  labelClassName: string;
  inputClassName: string;
}

/**
 * Merchant / source box that suggests names from earlier transactions of the same type while
 * typing. Arrow keys move through the list, Enter picks, Esc closes the list only.
 */
export const MerchantField: React.FC<MerchantFieldProps> = ({
  type,
  value,
  onChange,
  onPick,
  labelClassName,
  inputClassName,
}) => {
  const transactions = useTransactionHistory();
  const listId = useId();
  const [isListOpen, setIsListOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const suggestions = useMemo(() => buildSuggestions(transactions, type), [transactions, type]);
  const matches = isListOpen ? matchSuggestions(suggestions, value) : [];
  const showList = matches.length > 0;
  const isIncome = type === 'income';

  const pick = (suggestion: TransactionSuggestion) => {
    onPick(suggestion);
    setIsListOpen(false);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (!showList) return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActiveIndex((index) => (index + step + matches.length) % matches.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      pick(matches[Math.min(activeIndex, matches.length - 1)]);
    } else if (event.key === 'Escape') {
      event.preventDefault();
      setIsListOpen(false);
    } else if (event.key === 'Tab') {
      setIsListOpen(false);
    }
  };

  return (
    <div className="relative">
      <label htmlFor="tx-merchant" className={labelClassName}>
        Merchant / Sumber
      </label>
      <input
        id="tx-merchant"
        type="text"
        required
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={showList}
        aria-controls={listId}
        aria-activedescendant={showList ? `${listId}-${activeIndex}` : undefined}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setIsListOpen(true);
          setActiveIndex(0);
        }}
        onKeyDown={handleKeyDown}
        onBlur={() => setIsListOpen(false)}
        placeholder={
          isIncome ? 'Contoh: PT ABC, Klien Freelance' : 'Contoh: Superindo, Starbucks, PLN'
        }
        className={`${inputClassName} text-sm`}
      />

      {showList && (
        <ul
          id={listId}
          role="listbox"
          aria-label="Saran dari transaksi sebelumnya"
          className="absolute z-20 left-0 right-0 mt-1 max-h-64 overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg py-1"
        >
          {matches.map((suggestion, index) => (
            <li
              key={suggestion.merchant.toLowerCase()}
              id={`${listId}-${index}`}
              role="option"
              aria-selected={index === activeIndex}
              // Keep focus in the box so the click is not lost to blur.
              onMouseDown={(e) => e.preventDefault()}
              onMouseEnter={() => setActiveIndex(index)}
              onClick={() => pick(suggestion)}
              className={`px-3 py-2 cursor-pointer flex items-start gap-2 ${
                index === activeIndex ? 'bg-emerald-50' : ''
              }`}
            >
              <History className="w-3.5 h-3.5 mt-0.5 shrink-0 text-slate-400" />
              <div className="min-w-0 flex-1">
                <div className="flex items-baseline justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-900 truncate">
                    {suggestion.merchant}
                  </span>
                  <span className="text-[11px] font-semibold text-slate-700 whitespace-nowrap">
                    {formatIDR(suggestion.lastAmount)}
                  </span>
                </div>
                <div className="text-[10px] text-slate-500 truncate">
                  {[suggestion.category, suggestion.subCategory].filter(Boolean).join(' · ')}
                  {' · '}
                  {suggestion.count}x, terakhir {formatDateIndo(suggestion.lastDate)}
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};
