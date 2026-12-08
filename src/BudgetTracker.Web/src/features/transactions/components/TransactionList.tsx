import { useLoaderData, useNavigate, useNavigation } from 'react-router-dom';
import type { Transaction, TransactionListDto } from '../types';
import EmptyState from '../../../shared/components/EmptyState';
import Pagination from '../../../shared/components/Pagination';
import { SkeletonCardRow } from '../../../shared/components/Skeleton';
import { formatCurrency } from '../../../shared/utils/formatters';

const statementDate = new Intl.DateTimeFormat(undefined, {
  year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC',
});

function TransactionRow({ transaction }: { transaction: Transaction }) {
  const amount = transaction.cashFlowAmount;
  const direction = amount == null ? 'Direction unavailable'
    : amount < 0 ? 'Money out' : amount > 0 ? 'Money in' : 'No change';
  const color = amount == null || amount === 0 ? 'text-slate-700'
    : amount < 0 ? 'text-red-700' : 'text-emerald-700';

  return (
    <li className="flex items-start justify-between gap-4 rounded-lg border border-gray-200 bg-white p-4">
      <div className="min-w-0">
        <p className="break-words text-sm font-medium text-gray-900">{transaction.description}</p>
        <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-600">
          <time dateTime={transaction.date}>{statementDate.format(new Date(transaction.date))}</time>
          {transaction.category && <span className="rounded bg-gray-100 px-2 py-0.5">{transaction.category}</span>}
          {transaction.account && <span className="rounded bg-blue-50 px-2 py-0.5 text-blue-800">{transaction.account}</span>}
        </div>
      </div>
      <div className="shrink-0 text-right">
        <p className={`text-sm font-semibold tabular-nums ${color}`}>
          {amount != null && amount > 0 && '+'}{formatCurrency(amount ?? Math.abs(transaction.amount))}
        </p>
        <p className="mt-1 text-xs text-gray-600">{direction}</p>
      </div>
    </li>
  );
}

export default function TransactionList() {
  const data = useLoaderData() as TransactionListDto;
  const isLoading = useNavigation().state === 'loading';
  const navigate = useNavigate();

  if (isLoading) {
    return (
      <div className="space-y-4">
        {Array.from({ length: 8 }).map((_, index) => <SkeletonCardRow key={index} />)}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {data.items.length > 0 ? (
        <ul className="space-y-2" aria-label="Imported transactions">
          {data.items.map(transaction => <TransactionRow key={transaction.id} transaction={transaction} />)}
        </ul>
      ) : (
        <EmptyState
          title={data.totalCount > 0 ? 'No transactions on this page' : 'No transactions yet'}
          description={data.totalCount > 0 ? 'Choose another page.' : 'Upload a CSV or a picture of your statement.'}
          action={data.totalCount > 0 ? undefined : {
            label: 'Import transactions',
            onClick: () => { void navigate('/import'); },
          }}
        />
      )}
      {data.totalPages > 1 && (
        <Pagination
          currentPage={data.page}
          totalPages={data.totalPages}
          totalCount={data.totalCount}
          pageSize={data.pageSize}
          className="mt-6"
        />
      )}
    </div>
  );
}
