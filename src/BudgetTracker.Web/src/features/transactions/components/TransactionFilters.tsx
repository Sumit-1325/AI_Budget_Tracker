import { useState, type FormEvent } from 'react';
import { uploadLabel } from '../filters';
import type { TransactionFilter, TransactionFilterOptions, TransactionPeriod } from '../types';

const inputClass = 'min-w-0 rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm text-gray-900';

export function TransactionFilters({ value, options, defaultPeriod, loading, onApply }: {
  value: TransactionFilter;
  options: TransactionFilterOptions;
  defaultPeriod: TransactionPeriod;
  loading?: boolean;
  onApply: (filter: TransactionFilter) => void;
}) {
  const [period, setPeriod] = useState(value.period ?? (value.from ? 'custom' : defaultPeriod));
  const [account, setAccount] = useState(value.account ?? '');
  const [importId, setImportId] = useState(value.importId ?? '');
  const [error, setError] = useState(false);
  const imports = options.imports.filter(upload => !account || !upload.account || upload.account === account);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const from = period === 'custom' ? String(form.get('from') ?? '') : undefined;
    const to = period === 'custom' ? String(form.get('to') ?? '') : undefined;
    const anchorValue = String(form.get('anchor') ?? '');
    const anchor = !anchorValue ? undefined
      : period === 'month' ? anchorValue + '-01'
      : period === 'year' ? anchorValue.padStart(4, '0') + '-01-01' : anchorValue;
    if (from && to) {
      const days = (Date.parse(to) - Date.parse(from)) / 86_400_000;
      if (!Number.isFinite(days) || days < 0 || days >= 366) {
        setError(true);
        return;
      }
    }
    setError(false);
    onApply({ period, account: account || undefined, importId: importId || undefined, anchor, from, to });
  }

  return (
    <form onSubmit={submit} className="rounded-xl border border-gray-200 bg-white p-4">
      <fieldset disabled={loading} className="flex min-w-0 flex-wrap items-end gap-3 disabled:opacity-60">
        <legend className="sr-only">Filter transactions</legend>
        <label className="grid min-w-0 gap-1 text-sm font-medium">Upload
          <select value={importId} onChange={event => setImportId(event.target.value)} className={`${inputClass} max-w-full sm:max-w-68`}>
            <option value="">All uploads combined</option>
            {imports.map(upload => <option key={upload.id} value={upload.id}>{uploadLabel(upload)}</option>)}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-medium">Account
          <select value={account} onChange={event => {
            const next = event.target.value;
            const selected = options.imports.find(upload => upload.id === importId);
            if (next && selected?.account && selected.account !== next) setImportId('');
            setAccount(next);
          }} className={`${inputClass} max-w-full sm:max-w-48`}>
            <option value="">All accounts</option>
            {options.accounts.map(name => <option key={name} value={name}>{name}</option>)}
          </select>
        </label>
        <label className="grid gap-1 text-sm font-medium">Period
          <select value={period} onChange={event => { setPeriod(event.target.value as TransactionPeriod); setError(false); }} className={inputClass}>
            <option value="week">Weekly</option>
            <option value="month">Monthly</option>
            <option value="year">Yearly</option>
            <option value="all">All time</option>
            <option value="custom">Custom dates</option>
          </select>
        </label>
        {period === 'custom' ? (
          <>
            <label className="grid gap-1 text-sm font-medium">From
              <input type="date" name="from" required defaultValue={value.from} className={inputClass} />
            </label>
            <label className="grid gap-1 text-sm font-medium">To
              <input type="date" name="to" required defaultValue={value.to} className={inputClass} />
            </label>
          </>
        ) : period !== 'all' && (
          <label className="grid gap-1 text-sm font-medium">
            {period === 'week' ? 'Week ending' : period === 'month' ? 'Month' : 'Year'}
            {period === 'year'
              ? <input key="year" type="number" name="anchor" min="1" max="9998" step="1"
                  placeholder="Latest year" defaultValue={value.anchor?.slice(0, 4)} className={inputClass} />
              : <input key={period} type={period === 'month' ? 'month' : 'date'} name="anchor"
                  defaultValue={value.anchor?.slice(0, period === 'month' ? 7 : 10)} className={inputClass} />}
          </label>
        )}
        <button type="submit" className="rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800">
          Apply filters
        </button>
      </fieldset>
      {error && <p role="alert" className="mt-2 text-sm text-red-700">Choose a valid range of up to 366 days.</p>}
    </form>
  );
}
