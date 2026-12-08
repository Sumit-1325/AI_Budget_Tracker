import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { transactionsApi } from '../features/transactions/api';
import FileUpload from '../features/transactions/components/FileUpload';
import { transactionFilterParams, uploadLabel } from '../features/transactions/filters';
import type { UploadedFile } from '../features/transactions/types';
import Header from '../shared/components/layout/Header';

const samples = [
  { name: 'Transactions CSV', file: 'transactions.csv' },
  { name: 'Savings CSV', file: 'savings.csv' },
  { name: 'Excel template', file: 'transactions.xlsx' },
  { name: 'PNG sample', file: 'bank-statement.png' },
  { name: 'JPG sample', file: 'bank-statement.jpg' },
  { name: 'JPEG sample', file: 'bank-statement.jpeg' },
];

export default function Import() {
  const [uploads, setUploads] = useState<UploadedFile[] | null>(null);
  const [refresh, setRefresh] = useState(0);
  const [error, setError] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    transactionsApi.getFilters(controller.signal).then(options => {
      setUploads(options.imports);
      setError(false);
    }).catch(() => {
      if (!controller.signal.aborted) setError(true);
    });
    return () => controller.abort();
  }, [refresh]);

  return (
    <div className="space-y-5 px-4 py-6 sm:px-0">
      <Header title="Import transactions" subtitle="Upload a statement to add transactions to an account." />
      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(16rem,23rem)]">
        <section className="min-w-0 rounded-xl border border-gray-200 bg-white p-4 sm:p-5" aria-label="Upload a transaction file">
          <FileUpload onUploaded={() => setRefresh(value => value + 1)} />
        </section>

        <aside className="min-w-0 space-y-4">
          <details className="rounded-xl border border-gray-200 bg-white p-4">
            <summary className="cursor-pointer text-sm font-semibold text-gray-900">File formats and downloadable samples</summary>
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-gray-700">
              <p>Upload CSV, PNG, JPG, or JPEG up to 10 MB. Save an Excel file as CSV UTF-8 first.</p>
              <p>For CSV, use Date, Description, and Amount. Category is optional. In a mixed file, use positive amounts for money in and negative amounts for money out. All-positive files are treated as expenses.</p>
              <ul className="grid grid-cols-2 gap-2">
                {samples.map(sample => (
                  <li key={sample.file}>
                    <a href={`${import.meta.env.BASE_URL}samples/${sample.file}`} download
                      className="text-sm font-medium text-blue-800 underline underline-offset-2">{sample.name}</a>
                  </li>
                ))}
              </ul>
            </div>
          </details>
          <section className="rounded-xl border border-gray-200 bg-white p-4" aria-labelledby="recent-uploads">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="recent-uploads" className="text-sm font-semibold text-gray-900">Recent uploads</h2>
              <Link className="text-sm font-medium text-blue-800 hover:underline" to="/transactions">View all combined</Link>
            </div>
            {error ? (
              <p className="mt-2 text-sm text-gray-600">Couldn’t load uploads.{' '}
                <button type="button" onClick={() => setRefresh(value => value + 1)} className="font-medium text-blue-800 underline">Retry</button>
              </p>
            ) : uploads == null ? <p className="mt-2 text-sm text-gray-600">Loading uploads…</p>
              : uploads.length === 0 ? <p className="mt-2 text-sm text-gray-600">Your uploaded statements will appear here.</p>
                : <ul className="mt-2 divide-y divide-gray-100">
                    {uploads.slice(0, 5).map(upload => (
                      <li key={upload.id}>
                        <Link to={`/transactions?${transactionFilterParams({ importId: upload.id })}`}
                          className="block break-words py-2 text-sm text-blue-800 hover:underline">
                          {uploadLabel(upload)}
                        </Link>
                      </li>
                    ))}
                  </ul>}
          </section>
        </aside>
      </div>
    </div>
  );
}
