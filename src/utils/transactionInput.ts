/**
 * Cleans values an AI returned before they reach a form. The security rules refuse a
 * transaction with an unknown allocation or a negative amount, so a loose value here would
 * surface later as a save that fails for no visible reason.
 */
import type { BudgetClassification } from '../types';
import { PAYMENT_METHODS } from './constants';

const CLASSIFICATIONS: readonly BudgetClassification[] = ['needs', 'wants', 'savings'];

export function toClassification(
  value: unknown,
  fallback: BudgetClassification = 'needs'
): BudgetClassification {
  const text = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return CLASSIFICATIONS.find((item) => item === text) ?? fallback;
}

/** A whole, non-negative rupiah amount; anything unreadable becomes zero. */
export function toAmount(value: unknown): number {
  const amount = Number(value);
  return Number.isFinite(amount) && amount > 0 ? Math.round(amount) : 0;
}

/** One of the app's payment methods; a receipt's own wording falls back to the default. */
export function toPaymentMethod(value: unknown, fallback: string = 'QRIS / E-Wallet'): string {
  const text = typeof value === 'string' ? value.trim().toLowerCase() : '';
  return PAYMENT_METHODS.find((method) => method.toLowerCase() === text) ?? fallback;
}
