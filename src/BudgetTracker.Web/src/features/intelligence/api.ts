import api from '../../api/client';
import type { Transaction, TransactionFilter } from '../transactions/types';
import type { SpendingCategory } from '../analytics/types';

export interface QueryRequest extends TransactionFilter {
  query: string;
}

export type TransactionDto = Transaction;

export interface QueryResponse {
  status: 'answered' | 'no_data' | 'clarification' | 'unsupported' | 'unavailable';
  categories?: SpendingCategory[] | null;
  answer: string;
  notice?: string | null;
  amount?: number | null;
  transactions?: TransactionDto[] | null;
}

export interface ProactiveRecommendation {
  id: string;
  title: string;
  message: string;
  type: 'SpendingAlert' | 'SavingsOpportunity' | 'BehavioralInsight' | 'BudgetWarning';
  priority: 'Low' | 'Medium' | 'High' | 'Critical';
  generatedAt: string;
  expiresAt: string;
}

export const intelligenceApi = {
  askQuery: async (query: string, scope: TransactionFilter | undefined, signal: AbortSignal): Promise<QueryResponse> => {
    const response = await api.post<QueryResponse>('/query/ask', { query, ...scope } satisfies QueryRequest, { signal });
    return response.data;
  },

  async getRecommendations(): Promise<ProactiveRecommendation[]> {
    const response = await api.get<ProactiveRecommendation[]>('/recommendations');
    return response.data;
  }
};
