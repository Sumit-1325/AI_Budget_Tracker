import { useLoaderData, useNavigation, useSearchParams, type LoaderFunctionArgs } from 'react-router-dom';
import { transactionsApi } from '../features/transactions/api';
import { TransactionFilters } from '../features/transactions/components/TransactionFilters';
import TransactionList from '../features/transactions/components/TransactionList';
import { readTransactionFilter, transactionFilterParams } from '../features/transactions/filters';
import Header from '../shared/components/layout/Header';

export async function loader({ request }: LoaderFunctionArgs) {
  const params = new URL(request.url).searchParams;
  const filter = readTransactionFilter(params);
  const page = Number(params.get('page')) || 1;
  const pageSize = Number(params.get('pageSize')) || 20;
  const [transactions, options] = await Promise.all([
    transactionsApi.getTransactions({ ...filter, page, pageSize }),
    transactionsApi.getFilters(request.signal),
  ]);
  return { transactions, options, filter };
}

export default function Transactions() {
  const { transactions, options, filter } = useLoaderData() as Awaited<ReturnType<typeof loader>>;
  const [, setSearchParams] = useSearchParams();
  const isLoading = useNavigation().state === 'loading';

  return (
    <div className="space-y-5 px-4 py-6 sm:px-0">
      <Header title="Transactions" subtitle="See one upload or put all your transactions together." />
      <TransactionFilters key={JSON.stringify(filter)} value={filter} options={options}
        defaultPeriod="all" loading={isLoading} onApply={next => setSearchParams(transactionFilterParams(next))} />
      <TransactionList data={transactions} />
    </div>
  );
}
