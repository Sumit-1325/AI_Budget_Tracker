import { useEffect, useRef, useState, type FormEvent } from 'react';
import { formatCurrency } from '../../../shared/utils/formatters';
import type { TransactionFilter } from '../../transactions/types';
import { intelligenceApi, type QueryResponse } from '../api';

const defaultSuggestions = ['What is my total spending?', 'Which category did I spend the most on?'];

export default function QueryAssistant({ scope, category }: { scope?: TransactionFilter; category?: string | null }) {
  const [query, setQuery] = useState('');
  const [response, setResponse] = useState<QueryResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const request = useRef<AbortController | null>(null);
  const suggestedQueries = category
    ? [...defaultSuggestions, `How much did I spend on ${category}?`]
    : defaultSuggestions;

  useEffect(() => () => request.current?.abort(), []);

  async function ask(question: string) {
    if (!question.trim()) return;

    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setQuery(question);
    setResponse(null);
    setLoading(true);
    try {
      setResponse(await intelligenceApi.askQuery(question.trim(), scope, controller.signal));
    } catch {
      if (!controller.signal.aborted) {
        setResponse({ status: 'unavailable', answer: 'I couldn’t process your question right now. Please try again.' });
      }
    } finally {
      if (!controller.signal.aborted) setLoading(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void ask(query);
  }

  return (
    <section className="min-w-0 rounded-xl border border-gray-200 bg-white p-5" aria-labelledby="assistant-title">
      <h2 id="assistant-title" className="text-lg font-semibold text-gray-900">Ask about your spending</h2>
      <p className="mt-1 text-sm text-gray-600">
        {scope?.from && scope.to ? `${scope.from} to ${scope.to}` : scope?.period === 'all' ? 'All time' : 'Selected period'}
        {' · '}{scope?.importId ? 'Selected upload' : scope?.account || 'All accounts'}
      </p>
      <form className="mt-4 flex flex-wrap gap-2" onSubmit={submit}>
        <label className="sr-only" htmlFor="assistant-question">Spending question</label>
        <input id="assistant-question" value={query} onChange={event => setQuery(event.target.value)} maxLength={500}
          placeholder="How much did I spend on groceries?"
          className="min-w-0 flex-1 rounded-lg border border-gray-300 px-3 py-2 text-sm" />
        <button type="submit" disabled={loading || !query.trim()}
          className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
          Ask
        </button>
      </form>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" disabled={loading} onClick={() => void ask('Summarize my spending')}
          className="rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-semibold text-blue-900 disabled:opacity-60">
          Ask for a summary
        </button>
        {suggestedQueries.map(question => (
          <button key={question} type="button" disabled={loading} onClick={() => void ask(question)}
            className="rounded-lg bg-blue-50 px-2.5 py-1.5 text-xs font-medium text-blue-900 disabled:opacity-60">
            {question}
          </button>
        ))}
      </div>
      <div className="mt-3 text-sm text-gray-700" aria-live="polite" aria-busy={loading}>
        {loading && <p>Looking up your transactions…</p>}
        {response && (
          <div className="rounded-lg bg-gray-50 p-3">
            <p className="whitespace-pre-line break-words">{response.answer}</p>
            {response.notice && <p className="mt-2 text-amber-800">{response.notice}</p>}
            {response.amount != null && <p className="mt-1 text-lg font-semibold tabular-nums">{formatCurrency(response.amount)}</p>}
            {!!response.categories?.length && response.categories.length > 1 && (
              <ul className="mt-2 max-h-52 divide-y divide-gray-200 overflow-auto">
                {response.categories.map(category => (
                  <li key={category.name ?? ''} className="flex justify-between gap-3 py-1">
                    <span className="break-words">{category.name ?? 'Uncategorized'}</span>
                    <span className="shrink-0 tabular-nums">{formatCurrency(category.amount)}</span>
                  </li>
                ))}
              </ul>
            )}
            {!!response.transactions?.length && (
              <ul className="mt-2 divide-y divide-gray-200">
                {response.transactions.map(transaction => (
                  <li key={transaction.id} className="flex justify-between gap-3 py-2">
                    <div className="min-w-0">
                      <p className="break-words">{transaction.description}</p>
                      <p className="text-xs">{transaction.date.slice(0, 10)} · {transaction.account}</p>
                    </div>
                    <span className="shrink-0 tabular-nums">{formatCurrency(transaction.cashFlowAmount ?? -Math.abs(transaction.amount))}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
