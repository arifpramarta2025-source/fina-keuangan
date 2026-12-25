import { useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { auth } from '../services/firebase';
import {
  DEFAULT_CLEAN_BUDGET,
  LedgerLookup,
  migrateLocalInsights,
  resolveLedger,
  setActivityActor,
  subscribeToCategoryConfig,
  subscribeToRecentTransactions,
  subscribeToUserBudget,
} from '../services/firestoreService';
import { BudgetSettings, Transaction } from '../types';
import { CategoryConfig, buildDefaultCategories } from '../utils/categories';
import { chatDocumentId, findMember } from '../utils/members';
import { RECENT_MONTHS, mergeTransactions, monthStart } from '../utils/transactionWindow';
import { useOlderTransactions } from './useOlderTransactions';

/**
 * Who is signed in, which ledger they write to, and that ledger's live data: transactions,
 * budget and categories. Everything the screens show starts here.
 */
export function useLedgerSession() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [isAuthLoading, setIsAuthLoading] = useState(true);
  const [ledger, setLedger] = useState<LedgerLookup | null>(null);
  const [ledgerError, setLedgerError] = useState(false);

  const [recentTransactions, setRecentTransactions] = useState<Transaction[]>([]);
  const [budgetSettings, setBudgetSettings] = useState<BudgetSettings>(DEFAULT_CLEAN_BUDGET);
  const [isTransactionsLoaded, setIsTransactionsLoaded] = useState(false);
  const [isBudgetLoaded, setIsBudgetLoaded] = useState(false);
  const [categoryConfig, setCategoryConfig] = useState<CategoryConfig>(buildDefaultCategories);
  const [categoryStatus, setCategoryStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [hasDataError, setHasDataError] = useState(false);

  const ledgerId = ledger?.status === 'ready' ? ledger.ledgerId : null;
  const windowStart = useMemo(() => monthStart(new Date(), RECENT_MONTHS - 1), []);
  const history = useOlderTransactions(ledgerId, windowStart);
  const transactions = useMemo(
    () => mergeTransactions(recentTransactions, history.older),
    [recentTransactions, history.older]
  );

  // 1. Sign-in, restricted to Fina's members.
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, async (user) => {
      if (user && findMember(user.email)) {
        setCurrentUser(user);
      } else {
        if (user) {
          console.warn('Unauthorized user blocked:', user.email);
          await signOut(auth);
        }
        setCurrentUser(null);
        setLedger(null);
        setLedgerError(false);
        setActivityActor(null, false);
        setRecentTransactions([]);
        setBudgetSettings(DEFAULT_CLEAN_BUDGET);
        setCategoryConfig(buildDefaultCategories());
        setCategoryStatus('loading');
        setIsTransactionsLoaded(false);
        setIsBudgetLoaded(false);
        setHasDataError(false);
      }
      setIsAuthLoading(false);
    });

    return () => unsubscribeAuth();
  }, []);

  // 2. Find the shared ledger and who is writing to it.
  useEffect(() => {
    const member = findMember(currentUser?.email);
    if (!currentUser || !member) return;

    let isCurrent = true;
    setLedgerError(false);
    resolveLedger(currentUser.uid, member.isLedgerOwner)
      .then((result) => {
        if (!isCurrent) return;
        setActivityActor(
          {
            uid: currentUser.uid,
            name: member.name,
            chatDocumentId: chatDocumentId(member, currentUser.uid),
          },
          result.status === 'ready' && result.logEnabled
        );
        setLedger(result);
      })
      .catch((error) => {
        console.error('Failed finding the ledger:', error);
        if (isCurrent) setLedgerError(true);
      });

    return () => {
      isCurrent = false;
    };
  }, [currentUser]);

  // 3. Live data of the ledger.
  useEffect(() => {
    if (!ledgerId) return;

    migrateLocalInsights(ledgerId).catch((error) => {
      console.error('Failed moving local chat and audit data to Firestore:', error);
    });

    const handleDataError = () => setHasDataError(true);

    const unsubTx = subscribeToRecentTransactions(
      ledgerId,
      windowStart,
      (txs) => {
        setRecentTransactions(txs);
        setIsTransactionsLoaded(true);
        setHasDataError(false);
      },
      handleDataError
    );

    const unsubBudget = subscribeToUserBudget(
      ledgerId,
      (budget) => {
        setBudgetSettings(budget);
        setIsBudgetLoaded(true);
      },
      handleDataError
    );

    const unsubCategories = subscribeToCategoryConfig(
      ledgerId,
      (config) => {
        setCategoryConfig(config);
        setCategoryStatus('ready');
      },
      () => {
        setCategoryStatus('failed'); // Editing stays off so the built-in list cannot overwrite the real one.
        handleDataError();
      }
    );

    return () => {
      unsubTx();
      unsubBudget();
      unsubCategories();
    };
  }, [ledgerId, windowStart]);

  return {
    currentUser,
    isAuthLoading,
    ledger,
    ledgerError,
    ledgerId,
    /** The live window merged with any older history that was loaded. */
    transactions,
    history,
    windowStart,
    budgetSettings,
    categoryConfig,
    categoryStatus,
    hasDataError,
    /** False while the first read is still on its way, so no screen shows empty figures. */
    isDataLoaded: isTransactionsLoaded && isBudgetLoaded && categoryStatus !== 'loading',
    signOut: () => signOut(auth),
  };
}
