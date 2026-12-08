import { useEffect, useState } from 'react';
import { formatCurrency } from '../../../shared/utils/formatters';
import { analyticsApi } from '../api';
import type { SpendingCategory, SpendingDetails, SpendingOverview, SpendingScope } from '../types';

const fullDate = new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', year: '2-digit', timeZone: 'UTC' });

function shortDate(value: string) {
  return new Intl.DateTimeFormat(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' }).format(new Date(value));
}

export function SpendingCharts({ overview }: { overview: SpendingOverview }) {
  const [selected, setSelected] = useState<SpendingCategory | null>(null);
  const [showAll, setShowAll] = useState(false);
  const { periods, categories, scope } = overview;

  if (!overview.spending) {
    return <p className="rounded-xl border border-gray-200 bg-white p-5 text-gray-600">No expenses in this period.</p>;
  }

  const spansYears = scope.from.slice(0, 4) !== scope.to.slice(0, 4);
  const maxPeriod = Math.max(...periods.map(period => period.spending));
  const amountScale = Math.pow(10, Math.floor(Math.log10(maxPeriod)));
  const axisMax = Math.ceil(maxPeriod / amountScale) * amountScale;
  const shownCategories = showAll ? categories : categories.slice(0, 8);

  return (
    <div className="grid min-w-0 gap-5">
      <section className="min-w-0 rounded-xl border border-gray-200 bg-white p-5" aria-labelledby="trend-title">
        <h2 id="trend-title" className="text-lg font-semibold text-gray-900">Spending over time</h2>
        <div className="mt-5 flex gap-3">
          <div className="flex h-40 shrink-0 flex-col justify-between text-xs tabular-nums text-gray-600" aria-hidden="true">
            <span>{formatCurrency(axisMax)}</span><span>{formatCurrency(axisMax / 2)}</span><span>{formatCurrency(0)}</span>
          </div>
          <div className="min-w-0 flex-1 overflow-x-auto pb-2" tabIndex={0} aria-label="Spending bars and start dates">
            <div className="relative" style={{ minWidth: periods.length * (spansYears ? 84 : 64) }}>
              <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-40 border-y border-gray-200">
                <div className="absolute inset-x-0 top-1/2 border-t border-dashed border-gray-200" />
              </div>
              <div className="relative grid" style={{ gridTemplateColumns: `repeat(${periods.length}, minmax(0, 1fr))` }}>
                {periods.map(period => (
                  <div key={period.from} className="min-w-0 text-center"
                    title={`${fullDate.format(new Date(period.from))} to ${fullDate.format(new Date(period.to))} · ${formatCurrency(period.spending)}`}>
                    <div className="flex h-40 items-end justify-center px-2" aria-hidden="true">
                      <div className="w-full max-w-9 rounded-t bg-blue-600" style={{
                        height: `${(period.spending / axisMax) * 100}%`, minHeight: period.spending > 0 ? 2 : 0,
                      }} />
                    </div>
                    <time dateTime={period.from} className="mt-2 block whitespace-nowrap text-xs text-gray-600">
                      {spansYears ? fullDate.format(new Date(period.from)) : shortDate(period.from)}
                    </time>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
        <details className="mt-4 text-sm">
          <summary className="cursor-pointer font-medium text-blue-800">View chart data</summary>
          <table className="mt-2 w-full text-left tabular-nums">
            <thead><tr><th scope="col">Period</th><th scope="col" className="text-right">Spending</th></tr></thead>
            <tbody>
              {periods.map(period => (
                <tr key={period.from} className="border-b border-gray-100">
                  <td className="py-1">{fullDate.format(new Date(period.from))}{period.from !== period.to && ` – ${fullDate.format(new Date(period.to))}`}</td>
                  <td className="py-1 text-right">{formatCurrency(period.spending)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>
      <section className="min-w-0 rounded-xl border border-gray-200 bg-white p-5" aria-labelledby="category-title">
        <h2 id="category-title" className="text-lg font-semibold text-gray-900">Spending by category</h2>
        <ul className="mt-3 space-y-1">
          {shownCategories.map(category => (
            <li key={category.name ?? ''}>
              <button type="button" aria-expanded={selected === category}
                onClick={() => setSelected(selected === category ? null : category)}
                className="w-full rounded-lg px-2 py-2 text-left hover:bg-blue-50 aria-expanded:bg-blue-50">
                <span className="flex justify-between gap-2 text-sm">
                  <span className="break-words font-medium text-gray-800">{category.name ?? 'Uncategorized'}</span>
                  <span className="shrink-0 tabular-nums text-gray-700">{formatCurrency(category.amount)}</span>
                </span>
                <span className="mt-1 block h-2 rounded-full bg-gray-100" aria-hidden="true">
                  <span className="block h-full rounded-full bg-blue-600"
                    style={{ width: `${(category.amount / categories[0].amount) * 100}%` }} />
                </span>
              </button>
              {selected === category && <CategoryTransactions scope={scope} category={category.name} />}
            </li>
          ))}
        </ul>
        {categories.length > 8 && (
          <button type="button" className="mt-3 text-sm font-medium text-blue-800" aria-expanded={showAll}
            onClick={() => { setSelected(null); setShowAll(!showAll); }}>
            {showAll ? 'Show fewer categories' : `Show all ${categories.length} categories`}
          </button>
        )}
      </section>
    </div>
  );
}

function CategoryTransactions({ scope, category }: { scope: SpendingScope; category: string | null }) {
  const [details, setDetails] = useState<SpendingDetails | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    analyticsApi.getCategory(scope, category, controller.signal).then(setDetails).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [scope, category]);

  return (
    <div className="px-2 py-3 text-sm text-gray-600" aria-live="polite">
      {error ? <p>Couldn’t load these transactions. Close and reopen the category to retry.</p>
        : !details ? <p>Loading transactions…</p>
          : details.count === 0 ? <p>No matching transactions.</p>
            : <>
                <p>Showing {details.transactions.length} of {details.count} transactions</p>
                <ul className="mt-2 divide-y divide-gray-100">
                  {details.transactions.map(transaction => (
                    <li key={transaction.id} className="flex justify-between gap-3 py-2">
                      <div className="min-w-0">
                        <p className="break-words text-gray-800">{transaction.description}</p>
                        <p className="text-xs">{shortDate(transaction.date)} · {transaction.account}</p>
                      </div>
                      <span className="shrink-0 tabular-nums">{formatCurrency(transaction.cashFlowAmount ?? -Math.abs(transaction.amount))}</span>
                    </li>
                  ))}
                </ul>
              </>}
    </div>
  );
}
