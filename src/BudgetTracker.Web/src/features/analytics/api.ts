import apiClient from '../../api/client';
import type { TransactionFilter } from '../transactions/types';
import type { BudgetInsights, SpendingDetails, SpendingOverview, SpendingScope } from './types';

export const analyticsApi = {
  async getOverview(scope: TransactionFilter | undefined, signal: AbortSignal) {
    const response = await apiClient.get<SpendingOverview>('/analytics/overview', { params: scope, signal });
    return response.data;
  },

  async getCategory(scope: SpendingScope, category: string | null, signal: AbortSignal) {
    const response = await apiClient.get<SpendingDetails>('/analytics/category', {
      params: { ...scope, category }, signal,
    });
    return response.data;
  },

  async getInsights(scope: TransactionFilter | undefined, signal: AbortSignal) {
    const response = await apiClient.get<BudgetInsights>('/insights', { params: scope, signal });
    return response.data;
  },
};
