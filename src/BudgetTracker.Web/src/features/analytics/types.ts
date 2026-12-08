import type { Transaction, TransactionFilter, UploadedFile } from '../transactions/types';

export interface SpendingScope extends TransactionFilter {
  from: string;
  to: string;
}

export interface SpendingCategory {
  name: string | null;
  amount: number;
  count: number;
}

export interface SpendingPeriod {
  from: string;
  to: string;
  spending: number;
}

export interface SpendingOverview {
  scope: SpendingScope;
  accounts: string[];
  imports: UploadedFile[];
  transactionCount: number;
  income: number;
  spending: number;
  netCashFlow: number;
  categories: SpendingCategory[];
  periods: SpendingPeriod[];
}

export interface SpendingDetails {
  amount: number;
  count: number;
  transactions: Transaction[];
}

export interface InsightFact {
  id: string;
  title: string;
  category: string | null;
  amount: number;
  count: number | null;
  from: string | null;
  to: string | null;
}

export interface BudgetInsights {
  status: 'generated' | 'no_data' | 'unavailable';
  summary: string;
  notice?: string | null;
  findings: InsightFact[];
}
