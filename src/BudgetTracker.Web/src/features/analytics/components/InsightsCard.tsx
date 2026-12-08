import { useEffect, useRef, useState } from 'react';
import { formatCurrency } from '../../../shared/utils/formatters';
import { analyticsApi } from '../api';
import type { TransactionFilter } from '../../transactions/types';
import type { BudgetInsights } from '../types';

export function InsightsCard({ scope }: { scope?: TransactionFilter }) {
  const request = useRef<AbortController | null>(null);
  const [insights, setInsights] = useState<BudgetInsights | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => () => request.current?.abort(), []);

  async function generate() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setError(false);
    try {
      setInsights(await analyticsApi.getInsights(scope, controller.signal));
    } catch {
      if (!controller.signal.aborted) setError(true);
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5" aria-labelledby="insights-title">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 id="insights-title" className="text-lg font-semibold text-gray-900">AI Spending Summary</h2>
        <button type="button" onClick={generate} disabled={loading}
          className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-800 hover:bg-gray-50 disabled:opacity-60">
          {loading ? 'Analyzing…' : error || insights?.status === 'unavailable' ? 'Retry' : insights ? 'Regenerate summary' : 'Generate summary'}
        </button>
      </div>
      <div className="mt-3 text-sm text-gray-600" aria-live="polite">
        {error && <p>I couldn’t load insights for this period. Try again.</p>}
        {!error && insights?.notice && <p className="mb-2 text-amber-800">{insights.notice}</p>}
        {!error && insights?.summary && <p className="whitespace-pre-line break-words">{insights.summary}</p>}
        {!insights && !error && !loading && <p>Summarize spending for the selected period and see the figures behind it.</p>}
      </div>
      {!!insights?.findings?.length && (
        <ul className="mt-3 divide-y divide-gray-100">
          {insights.findings.map(fact => (
            <li key={fact.id} className="flex justify-between gap-3 py-3 text-sm">
              <div className="min-w-0">
                <p className="font-medium text-gray-900">{fact.title}</p>
                <p className="break-words text-gray-600">
                  {[fact.category, fact.count === null ? null : `${fact.count} transactions`,
                    fact.from && (fact.from === fact.to ? fact.from : `${fact.from} to ${fact.to}`)].filter(Boolean).join(' · ')}
                </p>
              </div>
              <strong className="shrink-0 tabular-nums text-gray-900">{formatCurrency(fact.amount)}</strong>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
