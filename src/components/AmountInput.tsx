import React, { useLayoutEffect, useRef } from 'react';
import {
  MAX_AMOUNT,
  caretAfterDigits,
  formatAmountInput,
  parseAmountInput,
} from '../utils/amountInput';

interface AmountInputProps {
  value: number;
  onChange: (amount: number) => void;
  /** How much the up and down arrow keys add or take away. */
  step: number;
  id?: string;
  ariaLabel?: string;
  required?: boolean;
  className?: string;
}

/** A rupiah field that shows thousand separators while the user types. */
export const AmountInput: React.FC<AmountInputProps> = ({
  value,
  onChange,
  step,
  id,
  ariaLabel,
  required,
  className,
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const pendingCaret = useRef<number | null>(null);
  const formatted = formatAmountInput(value);

  // Reformatting moves the caret to the end; put it back after the digit it was at.
  useLayoutEffect(() => {
    if (pendingCaret.current === null) return;
    const position = caretAfterDigits(formatted, pendingCaret.current);
    pendingCaret.current = null;
    inputRef.current?.setSelectionRange(position, position);
  }, [formatted]);

  return (
    <input
      ref={inputRef}
      id={id}
      aria-label={ariaLabel}
      type="text"
      inputMode="numeric"
      autoComplete="off"
      required={required}
      value={formatted}
      placeholder="0"
      onChange={(event) => {
        const caret = event.target.selectionStart ?? event.target.value.length;
        pendingCaret.current = event.target.value.slice(0, caret).replace(/\D/g, '').length;
        onChange(parseAmountInput(event.target.value));
      }}
      onKeyDown={(event) => {
        if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
        event.preventDefault();
        const next = value + (event.key === 'ArrowUp' ? step : -step);
        onChange(Math.min(MAX_AMOUNT, Math.max(0, next)));
      }}
      className={className}
    />
  );
};
