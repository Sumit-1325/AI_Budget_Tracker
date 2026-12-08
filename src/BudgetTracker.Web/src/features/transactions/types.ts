export interface Transaction {
  id: string;
  date: string;
  description: string;
  amount: number;
  cashFlowAmount?: number | null;
  balance?: number;
  category?: string;
  labels?: string;
  importedAt: string;
  sourceFile?: string;
  account: string;
}

export interface TransactionListDto {
  items: Transaction[];
  totalCount: number;
  page: number;
  pageSize: number;
  totalPages: number;
  hasNextPage: boolean;
  hasPreviousPage: boolean;
}

export type TransactionPeriod = 'week' | 'month' | 'year' | 'all' | 'custom';

export interface TransactionFilter {
  from?: string;
  to?: string;
  anchor?: string;
  account?: string | null;
  importId?: string | null;
  period?: TransactionPeriod | null;
}

export interface UploadedFile {
  id: string;
  account: string | null;
  uploadedAt: string;
  firstDate: string;
  lastDate: string;
  count: number;
}

export interface TransactionFilterOptions {
  accounts: string[];
  imports: UploadedFile[];
}

export interface GetTransactionsParams extends TransactionFilter {
  page?: number;
  pageSize?: number;
}

export interface ImportTransactionsParams {
  formData: FormData;
  onUploadProgress?: (progressEvent: any) => void;
}

export interface TransactionEnhancement {
  transactionId: string;
  importSessionHash: string;
  transactionIndex: number;
  originalDescription: string;
  enhancedDescription: string;
  suggestedCategory?: string;
  confidenceScore: number;
}

export interface ImportResult {
  totalRows: number;
  importedCount: number;
  failedCount: number;
  errors: string[];
  sourceFile?: string;
  importedAt: string;
  importSessionHash: string;
  enhancements: TransactionEnhancement[];
  detectionMethod?: string;
  detectionConfidence?: number;
}

export interface EnhanceImportRequest {
  importSessionHash: string;
  enhancements: TransactionEnhancement[];
  minConfidenceScore: number;
  applyEnhancements: boolean;
}

export interface EnhanceImportResult {
  importSessionHash: string;
  totalTransactions: number;
  enhancedCount: number;
  skippedCount: number;
}