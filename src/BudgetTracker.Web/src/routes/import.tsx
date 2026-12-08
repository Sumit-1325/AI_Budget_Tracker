import FileUpload from '../features/transactions/components/FileUpload';
import Header from '../shared/components/layout/Header';

const samples = [
  { name: 'Sample CSV', file: 'transactions.csv', description: 'Ready to upload' },
  { name: 'Sample savings CSV', file: 'savings.csv', description: 'Upload to a savings account' },
  { name: 'Excel template', file: 'transactions.xlsx', description: 'Edit in Excel, then save as CSV' },
  { name: 'Sample statement image', file: 'bank-statement.png', description: 'PNG, ready to upload' },
  { name: 'Sample statement photo', file: 'bank-statement.jpg', description: 'JPG, ready to upload' },
  { name: 'Sample JPEG file', file: 'bank-statement.jpeg', description: 'JPEG, ready to upload' },
];

export default function Import() {
  return (
    <div className="space-y-5 px-4 py-6 sm:px-0">
      <Header title="Import transactions" subtitle="Add money coming in and money going out." />

      <section className="rounded-xl border border-gray-200 bg-white p-5 sm:p-6" aria-labelledby="import-help">
        <h2 id="import-help" className="text-lg font-semibold text-gray-900">Get your file ready</h2>
        <div className="mt-4 grid gap-5 lg:grid-cols-2">
          <div className="space-y-3 text-sm leading-relaxed text-gray-700">
            <p>
              <strong>Bank export or spreadsheet:</strong> Upload a CSV. If you’re starting in Excel,
              download the template and choose <strong>Save As → CSV UTF-8 (.csv)</strong> before uploading.
            </p>
            <p>
              <strong>Photo or screenshot:</strong> Upload a clear PNG, JPG, or JPEG showing the dates,
              descriptions, and amounts. Each file can be up to 10 MB. Photos are read with AI, so use a CSV if a photo is hard to read.
            </p>
            <p>
              Choose the account the transactions belong to, such as <strong>Checking</strong> or <strong>Savings</strong>.
              Upload one account per file.
            </p>
          </div>
          <div className="overflow-x-auto rounded-lg border border-gray-200">
            <table className="w-full whitespace-nowrap text-left text-sm">
              <caption className="px-3 py-2 text-left font-semibold text-gray-800">Example CSV rows</caption>
              <thead className="border-y border-gray-200 bg-gray-50 text-gray-700">
                <tr><th className="px-3 py-2">Date</th><th className="px-3 py-2">Description</th>
                  <th className="px-3 py-2 text-right">Amount</th><th className="px-3 py-2">Category</th></tr>
              </thead>
              <tbody className="divide-y divide-gray-100 text-gray-700">
                <tr><td className="px-3 py-2">2026-11-01</td><td className="px-3 py-2">Salary</td>
                  <td className="px-3 py-2 text-right tabular-nums">2500.00</td><td className="px-3 py-2">Income</td></tr>
                <tr><td className="px-3 py-2">2026-11-03</td><td className="px-3 py-2">Groceries</td>
                  <td className="px-3 py-2 text-right tabular-nums">-48.50</td><td className="px-3 py-2">Groceries</td></tr>
                <tr><td className="px-3 py-2">2026-11-05</td><td className="px-3 py-2">Move money to savings</td>
                  <td className="px-3 py-2 text-right tabular-nums">-150.00</td><td className="px-3 py-2">Savings</td></tr>
              </tbody>
            </table>
          </div>
        </div>
        <p className="mt-4 text-sm leading-relaxed text-gray-700">
          Use one row per transaction with <strong>Date</strong>, <strong>Description</strong>, and <strong>Amount</strong>.
          Category is optional. In a mixed statement, positive amounts are money in and negative amounts are money out.
          A move to savings is money out of your checking account. Files containing only positive amounts are treated as expense lists.
        </p>
        <div className="mt-4 flex flex-wrap gap-2">
          {samples.map(sample => (
            <a key={sample.file} href={`${import.meta.env.BASE_URL}samples/${sample.file}`} download
              className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-sm hover:border-blue-300">
              <span className="block font-semibold text-blue-900">{sample.name}</span>
              <span className="text-xs text-blue-800">{sample.description}</span>
            </a>
          ))}
        </div>
      </section>

      <section className="rounded-xl border border-gray-200 bg-white p-5 sm:p-6" aria-label="Upload a transaction file">
        <FileUpload />
      </section>
    </div>
  );
}
