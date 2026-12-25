/** The largest amount a field accepts; it keeps typos from overflowing the layout. */
export const MAX_AMOUNT = 999_999_999_999;

/** Digits typed or pasted into an amount field, as a whole rupiah amount. */
export function parseAmountInput(text: string): number {
  const digits = text.replace(/\D/g, '');
  if (!digits) return 0;
  return Math.min(MAX_AMOUNT, Number(digits));
}

/** 1250000 becomes "1.250.000". Zero shows as an empty field. */
export function formatAmountInput(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) return '';
  return Math.floor(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/**
 * Where the caret belongs in the formatted text, so that it stays after the same digit the
 * user was at before the separators moved.
 */
export function caretAfterDigits(formatted: string, digitsBeforeCaret: number): number {
  if (digitsBeforeCaret <= 0) return 0;
  let seen = 0;
  for (let index = 0; index < formatted.length; index += 1) {
    if (/\d/.test(formatted[index])) seen += 1;
    if (seen === digitsBeforeCaret) return index + 1;
  }
  return formatted.length;
}
