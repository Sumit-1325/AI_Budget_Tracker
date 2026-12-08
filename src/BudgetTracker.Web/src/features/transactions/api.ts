import { apiClient } from '../../api';
import type {
  TransactionListDto,
  TransactionFilterOptions,
  GetTransactionsParams,
  ImportTransactionsParams,
  ImportResult,
  EnhanceImportRequest,
  EnhanceImportResult
} from './types';

function handleError(message: string, error: any): void {
  console.error(message, error);
  throw new Error(message);
}

export const transactionsApi = {
  async getTransactions(params: GetTransactionsParams = {}): Promise<TransactionListDto> {
    const { page = 1, pageSize = 20, ...filter } = params;
    const response = await apiClient.get<TransactionListDto>('/transactions', {
      params: { ...filter, page, pageSize }
    });
    return response.data;
  },

  async getFilters(signal?: AbortSignal): Promise<TransactionFilterOptions> {
    const response = await apiClient.get<TransactionFilterOptions>('/transactions/filters', { signal });
    return response.data;
  },

  async importTransactions(params: ImportTransactionsParams): Promise<ImportResult> {
    try {
      const response = await apiClient.post<ImportResult>('/transactions/import', params.formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
        onUploadProgress: params.onUploadProgress
      });
      return response.data;
    } catch (error) {
      handleError('Failed to import transactions', error);
      throw error;
    }
  },

  async enhanceImport(request: EnhanceImportRequest): Promise<EnhanceImportResult> {
    const response = await apiClient.post<EnhanceImportResult>(
      '/transactions/import/enhance',
      request
    );
    return response.data;
  }
};