import type { TransactionFilter, TransactionPeriod, UploadedFile } from './types';

const periods: TransactionPeriod[] = ['week', 'month', 'year', 'all', 'custom'];
const uploadDate = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

export function readTransactionFilter(params: URLSearchParams): TransactionFilter {
  const period = periods.find(option => option === params.get('period'));
  return {
    period,
    anchor: params.get('anchor') || undefined,
    account: params.get('account') || undefined,
    importId: params.get('importId') || undefined,
    from: params.get('from') || undefined,
    to: params.get('to') || undefined,
  };
}

export function transactionFilterParams(filter: TransactionFilter) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filter)) {
    if (value) params.set(key, value);
  }
  return params;
}

export function uploadLabel(upload: UploadedFile) {
  if (!upload.account) return 'Earlier imports';
  return `${upload.account} · ${uploadDate.format(new Date(upload.uploadedAt))} · ${upload.count} rows`;
}
