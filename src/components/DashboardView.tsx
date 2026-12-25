import React, { useState } from 'react';
import { BudgetSettings, FinancialSummary, Transaction } from '../types';
import { ChartDetailModal, ChartDetailTarget } from './ChartDetailModal';
import { MonthlyTrendCard } from './MonthlyTrendCard';
import { AllocationCard } from './dashboard/AllocationCard';
import { CategoryBreakdownCard } from './dashboard/CategoryBreakdownCard';
import { DailyTrendCard } from './dashboard/DailyTrendCard';
import { DashboardHero } from './dashboard/DashboardHero';
import { KpiCards } from './dashboard/KpiCards';
import { RecentTransactionsCard } from './dashboard/RecentTransactionsCard';

interface DashboardViewProps {
  /** Figures of the chosen month. */
  summary: FinancialSummary;
  /** The chosen month, YYYY-MM. */
  month: string;
  onMonthChange: (month: string) => void;
  /** Every loaded transaction. */
  transactions: Transaction[];
  totalTransactionCount?: number;
  /** Transactions of the chosen month. */
  monthlyTransactions: Transaction[];
  budgetSettings: BudgetSettings;
  onOpenSmartText: (initialText?: string) => void;
  onOpenReceiptScanner: () => void;
  onSelectTransactionForDetail: (tx: Transaction) => void;
  onNavigateToTab: (tab: 'chat' | 'audit' | 'transactions' | 'budget') => void;
  /** Older history, loaded on request for the monthly trend. */
  history: React.ComponentProps<typeof MonthlyTrendCard>['history'];
}

/** The dashboard page: lays out its cards, top to bottom. Each card lives in ./dashboard. */
export const DashboardView: React.FC<DashboardViewProps> = ({
  summary,
  month,
  onMonthChange,
  transactions,
  totalTransactionCount,
  monthlyTransactions,
  budgetSettings,
  onOpenSmartText,
  onOpenReceiptScanner,
  onSelectTransactionForDetail,
  onNavigateToTab,
  history,
}) => {
  // The day or category whose transactions are open in the detail pop up.
  const [chartDetailTarget, setChartDetailTarget] = useState<ChartDetailTarget | null>(null);

  return (
    <div className="space-y-6">
      <DashboardHero
        month={month}
        onMonthChange={onMonthChange}
        transactions={transactions}
        history={history}
        onOpenSmartText={onOpenSmartText}
        onOpenReceiptScanner={onOpenReceiptScanner}
      />

      <KpiCards
        summary={summary}
        month={month}
        monthlyTransactions={monthlyTransactions}
        transactions={transactions}
        budgetSettings={budgetSettings}
      />

      <AllocationCard
        summary={summary}
        month={month}
        budgetSettings={budgetSettings}
        onOpenAudit={() => onNavigateToTab('audit')}
      />

      <MonthlyTrendCard transactions={transactions} history={history} />

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <DailyTrendCard
          summary={summary}
          onSelectDay={(date) => setChartDetailTarget({ type: 'daily', date })}
        />
        <CategoryBreakdownCard
          categories={summary.topCategories}
          onSelectCategory={(category) => setChartDetailTarget({ type: 'category', category })}
          onAskFinn={() => onNavigateToTab('chat')}
        />
      </div>

      <RecentTransactionsCard
        transactions={transactions}
        totalCount={totalTransactionCount}
        onViewAll={() => onNavigateToTab('transactions')}
        onViewDetail={onSelectTransactionForDetail}
      />

      <ChartDetailModal
        target={chartDetailTarget}
        onClose={() => setChartDetailTarget(null)}
        monthlyTransactions={monthlyTransactions}
        allTransactions={transactions}
        totalMonthlyExpense={summary.totalExpense}
        onSelectTransactionForDetail={onSelectTransactionForDetail}
      />
    </div>
  );
};
