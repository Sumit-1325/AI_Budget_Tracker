import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { isAxiosError } from 'axios';
import { InsightsCard, SpendingCharts, analyticsApi } from '../features/analytics';
import Header from '../shared/components/layout/Header';
import { QueryAssistant, RecommendationsCard, intelligenceApi } from '../features/intelligence';
import { formatCurrency } from '../shared/utils/formatters';
import type { SpendingOverview } from '../features/analytics';
import { TransactionFilters } from '../features/transactions/components/TransactionFilters';
import type { TransactionFilter } from '../features/transactions/types';
import type { ProactiveRecommendation } from '../features/intelligence';

export default function Dashboard() {
  const [requestedScope, setRequestedScope] = useState<TransactionFilter>();
  const [overview, setOverview] = useState<SpendingOverview | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [retry, setRetry] = useState(0);
  const [recommendations, setRecommendations] = useState<ProactiveRecommendation[]>([]);

  useEffect(() => {
    const controller = new AbortController();
    analyticsApi.getOverview(requestedScope, controller.signal).then(setOverview).catch((error: unknown) => {
      if (controller.signal.aborted) return;
      const endpointMissing = isAxiosError(error) && error.response?.status === 404;
      setLoadError(endpointMissing && import.meta.env.DEV
        ? 'The running API does not have the budget overview route. Restart the local .NET API and retry.'
        : 'Couldn’t load the budget overview.');
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [requestedScope, retry]);

  useEffect(() => {
    let active = true;
    intelligenceApi.getRecommendations().then(items => { if (active) setRecommendations(items); }).catch(() => {});
    return () => { active = false; };
  }, []);

  function applyScope(scope: TransactionFilter) {
    setLoading(true);
    setLoadError(null);
    setRequestedScope(scope);
  }

  const scopeKey = overview && JSON.stringify(overview.scope);
  const assistantScope = !loading && !loadError ? overview?.scope : requestedScope;
  return (
    <div className="space-y-5 px-4 py-6 sm:px-0">
      <Header title="Budget overview" subtitle="Track your cash flow and explore your transactions." />
      {overview && <TransactionFilters value={requestedScope ?? {}} options={{ accounts: overview.accounts, imports: overview.imports ?? [] }}
        defaultPeriod="month" loading={loading} onApply={applyScope} />}
      {!loading && !loadError && overview && (
        <p className="text-sm text-gray-600">
          {overview.scope.from} to {overview.scope.to} · {overview.scope.importId ? 'Selected upload' : 'All uploads combined'}
        </p>
      )}
      {loading && <p role="status" className="text-sm text-gray-600">Loading your budget overview…</p>}
      {loadError && (
        <div className="flex flex-wrap items-center gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-900" role="alert">
          <p>{loadError}</p>
          <button type="button" className="font-semibold underline" onClick={() => {
            setLoading(true);
            setLoadError(null);
            setRetry(value => value + 1);
          }}>Retry</button>
        </div>
      )}
      {!loading && !loadError && overview && (
        <div key={'charts-' + scopeKey} className="space-y-5">
          {overview.transactionCount === 0 ? (
            <section className="rounded-xl border border-gray-200 bg-white p-6 text-gray-700">
              <p>No transactions in this period. Change the dates or account, or <Link to="/import" className="font-medium text-blue-800 underline">import a statement</Link>.</p>
            </section>
          ) : (
            <>
              <dl className="grid gap-3 sm:grid-cols-3">
                {[
                  { label: 'Money in', value: overview.income },
                  { label: 'Spending', value: overview.spending },
                  { label: 'Money in minus spending', value: overview.netCashFlow },
                ].map(item => (
                  <div key={item.label} className="rounded-xl border border-gray-200 bg-white p-5">
                    <dt className="text-sm font-medium text-gray-600">{item.label}</dt>
                    <dd className="mt-1 break-words text-2xl font-semibold tabular-nums text-gray-900">{formatCurrency(item.value)}</dd>
                  </div>
                ))}
              </dl>
              <SpendingCharts overview={overview} />
            </>
          )}
        </div>
      )}
      <div key={'assistant-' + JSON.stringify(assistantScope)} className="grid items-start gap-5 lg:grid-cols-2">
        <InsightsCard scope={assistantScope} />
        <QueryAssistant scope={assistantScope}
          category={loading || loadError ? undefined : overview?.categories.find(category => category.name)?.name} />
      </div>
      {recommendations.length > 0 && <RecommendationsCard recommendations={recommendations} />}
    </div>
  );
}
