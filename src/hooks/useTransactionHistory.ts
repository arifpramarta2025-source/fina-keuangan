import { createContext, useContext } from 'react';
import type { Transaction } from '../types';

/** Every loaded transaction, so forms can suggest details from earlier entries. */
const TransactionHistoryContext = createContext<Transaction[]>([]);

export const TransactionHistoryProvider = TransactionHistoryContext.Provider;

export function useTransactionHistory(): Transaction[] {
  return useContext(TransactionHistoryContext);
}
