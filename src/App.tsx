import { Suspense, lazy, useState } from 'react';
import { confirmWrite, saveBudgetToFirestore } from './services/firestoreService';
import {
  AppFooter,
  Banner,
  LedgerBlockedScreen,
  LoadingScreen,
  TabFallback,
} from './components/AppShell';
import { DashboardView } from './components/DashboardView';
import { EntryModals } from './components/EntryModals';
import { LoginView } from './components/LoginView';
import { Navbar, ActiveTab } from './components/Navbar';
import { TransactionsView } from './components/TransactionsView';
import { CategoryProvider } from './hooks/useCategories';
import { useEntryModals } from './hooks/useEntryModals';
import { useLedgerSession } from './hooks/useLedgerSession';
import { useTransactionActions } from './hooks/useTransactionActions';
import { categoryColor } from './utils/categories';
import { getLocalMonthKey } from './utils/constants';
import { calculateSummary } from './utils/storage';

// Tabs other than the first screen load when they are first opened.
const FinaBotView = lazy(() =>
  import('./components/FinaBotView').then((module) => ({ default: module.FinaBotView }))
);
const AuditView = lazy(() =>
  import('./components/AuditView').then((module) => ({ default: module.AuditView }))
);
const BudgetSettingsView = lazy(() =>
  import('./components/BudgetSettingsView').then((module) => ({
    default: module.BudgetSettingsView,
  }))
);
const BackupPanel = lazy(() =>
  import('./components/BackupPanel').then((module) => ({ default: module.BackupPanel }))
);
const CategorySettingsPanel = lazy(() =>
  import('./components/CategorySettingsPanel').then((module) => ({
    default: module.CategorySettingsPanel,
  }))
);

/**
 * The frame of the app: decides which screen to show and hands each tab its data.
 * Data comes from useLedgerSession, writes go through useTransactionActions, and the pop ups
 * live in useEntryModals.
 */
export default function App() {
  const session = useLedgerSession();
  const { ledger, ledgerId, transactions, history, budgetSettings, categoryConfig } = session;
  const actions = useTransactionActions({
    ledgerId,
    transactions,
    windowStart: session.windowStart,
    refreshHistory: history.refresh,
  });
  const modals = useEntryModals();

  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [dashboardMonth, setDashboardMonth] = useState<string>(() => getLocalMonthKey());

  if (session.isAuthLoading) {
    return <LoadingScreen message="Memeriksa autentikasi Firebase..." />;
  }

  const { currentUser } = session;
  if (!currentUser) {
    return <LoginView onLoginSuccess={() => {}} />;
  }

  if (
    session.ledgerError ||
    ledger?.status === 'waiting_for_owner' ||
    ledger?.status === 'rules_not_updated'
  ) {
    return (
      <LedgerBlockedScreen
        onSignOut={session.signOut}
        message={
          session.ledgerError
            ? 'Buku kas gagal dibuka. Periksa koneksi lalu muat ulang halaman.'
            : ledger?.status === 'waiting_for_owner'
              ? 'Buku kas bersama belum siap. Minta Andi membuka Fina sekali, lalu muat ulang halaman ini.'
              : 'Akses belum aktif karena rules Firestore belum diperbarui. Minta Andi menerapkannya.'
        }
      />
    );
  }

  // Never show zero balances or empty forms while the real data is still loading.
  if (!ledgerId || (!session.hasDataError && !session.isDataLoaded)) {
    return <LoadingScreen message="Memuat data keuangan..." />;
  }

  const colorOf = (category: string) => categoryColor(categoryConfig, category);
  const inMonth = (month: string) => transactions.filter((tx) => tx.date.startsWith(month));

  // The balance in the navbar is always the running month's.
  const currentMonth = getLocalMonthKey();
  const currentSummary = calculateSummary(inMonth(currentMonth), colorOf);
  // The dashboard can look back at an earlier month.
  const dashboardTransactions = inMonth(dashboardMonth);
  const dashboardSummary =
    dashboardMonth === currentMonth
      ? currentSummary
      : calculateSummary(dashboardTransactions, colorOf);

  return (
    <CategoryProvider value={categoryConfig}>
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans antialiased selection:bg-emerald-500 selection:text-white">
        <Navbar
          activeTab={activeTab}
          setActiveTab={setActiveTab}
          onOpenSmartText={() => modals.openSmartText()}
          onOpenReceiptScanner={() => modals.openReceiptScanner()}
          onOpenManualModal={() => modals.openManual()}
          onOpenInstallGuide={modals.openInstallGuide}
          totalBalance={currentSummary.totalBalance}
          isCloudSynced={true}
          userEmail={currentUser.email || undefined}
          userName={currentUser.displayName || undefined}
          userPhoto={currentUser.photoURL || undefined}
          onSignOut={session.signOut}
        />

        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 pb-28 lg:pb-8">
          {ledger?.status === 'ready' && !ledger.logEnabled && (
            <Banner tone="warning">
              Rules Firestore belum diperbarui. Fina tetap berjalan untuk Anda, tetapi Sari belum
              bisa masuk dan Log Aktivitas belum mencatat.
            </Banner>
          )}

          {session.hasDataError && (
            <Banner tone="error">
              Data gagal dimuat, jadi angka di layar belum tentu benar. Periksa koneksi lalu muat
              ulang halaman. Data Anda tidak terhapus.
            </Banner>
          )}

          {activeTab === 'dashboard' && (
            <DashboardView
              summary={dashboardSummary}
              month={dashboardMonth}
              onMonthChange={setDashboardMonth}
              transactions={transactions}
              totalTransactionCount={
                history.unloadedCount === null
                  ? undefined
                  : transactions.length + history.unloadedCount
              }
              monthlyTransactions={dashboardTransactions}
              budgetSettings={budgetSettings}
              onOpenSmartText={(text) => modals.openSmartText(text)}
              onOpenReceiptScanner={() => modals.openReceiptScanner()}
              onSelectTransactionForDetail={modals.openReceiptDetail}
              onNavigateToTab={setActiveTab}
              history={history}
            />
          )}

          {activeTab === 'transactions' && (
            <TransactionsView
              transactions={transactions}
              onOpenManualModal={modals.openManual}
              onOpenSmartText={(day) => modals.openSmartText('', day)}
              onOpenReceiptScanner={(day) => modals.openReceiptScanner(day)}
              onSelectTransactionForDetail={modals.openReceiptDetail}
              onDeleteTransaction={actions.remove}
              onCopyTransaction={modals.openCopy}
              onResetData={actions.removeAll}
              onExportCsv={actions.exportCsv}
              history={history}
              ledgerId={ledgerId}
            />
          )}

          <Suspense fallback={<TabFallback />}>
            {activeTab === 'chat' && (
              <FinaBotView
                userId={ledgerId}
                budgetSettings={budgetSettings}
                transactions={transactions}
                history={history}
              />
            )}

            {activeTab === 'audit' && (
              <AuditView
                userId={ledgerId}
                budgetSettings={budgetSettings}
                transactions={transactions}
                onNavigateToTab={setActiveTab}
              />
            )}

            {activeTab === 'budget' && (
              <div className="space-y-6">
                <BudgetSettingsView
                  settings={budgetSettings}
                  onSave={async (newSettings) => {
                    await confirmWrite(() =>
                      saveBudgetToFirestore(ledgerId, newSettings, budgetSettings)
                    );
                  }}
                />
                <CategorySettingsPanel
                  userId={ledgerId}
                  canEdit={session.categoryStatus === 'ready'}
                  onDataChanged={history.refresh}
                />
                <BackupPanel userId={ledgerId} onDataChanged={history.refresh} />
              </div>
            )}
          </Suspense>
        </main>

        <EntryModals
          modals={modals}
          ledgerId={ledgerId}
          transactions={transactions}
          onSave={actions.save}
        />

        <AppFooter />
      </div>
    </CategoryProvider>
  );
}
