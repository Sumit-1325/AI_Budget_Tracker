import type { ProactiveRecommendation } from '../api';

const plainLanguage: Array<[RegExp, string]> = [
  [/Monitor Discretionary Shopping/gi, 'Check your shopping spending'],
  [/Review Large Weekly Grocery Outlays/gi, 'Check your grocery spending'],
  [/Optimize Utility Bill Payments/gi, 'Look for lower bills'],
  [/Evaluate Educational Course Spending/gi, 'Check what you spent on courses'],
  [/discretionary tech and apparel purchases/gi, 'optional spending on tech and clothes'],
  [/implementing a 48-hour cooling-off period before non-essential purchases/gi, 'waiting two days before buying things you can do without'],
  [/unnecessary impulse purchases/gi, 'unplanned purchases'],
  [/impulse spending/gi, 'unplanned spending'],
  [/grocery outlays/gi, 'grocery spending'],
  [/bi-weekly shopping trips/gi, 'shopping trips every two weeks'],
  [/professional development expenses/gi, 'course and training costs'],
  [/monthly discretionary limits/gi, 'monthly spending limit'],
  [/cash flow/gi, 'money left over'],
  [/discretionary spending/gi, 'optional spending'],
  [/savings opportunity/gi, 'way to save'],
  [/utilize/gi, 'use'],
];

function simplify(text: string) {
  const result = plainLanguage.reduce((value, [pattern, replacement]) => value.replace(pattern, replacement), text);
  return result.charAt(0).toUpperCase() + result.slice(1);
}

export function RecommendationsCard({ recommendations }: { recommendations: ProactiveRecommendation[] }) {
  if (!recommendations.length) return null;

  return (
    <section className="rounded-xl border border-gray-200 bg-white p-5 sm:p-6" aria-labelledby="spending-tips">
      <h2 id="spending-tips" className="text-lg font-semibold text-gray-900">Spending tips</h2>
      <p className="mt-1 text-sm text-gray-600">AI suggestions based on your imported transactions. Open a tip to read it.</p>
      <ul className="mt-4 divide-y divide-slate-200 rounded-lg border border-slate-200">
        {recommendations.map(recommendation => (
          <li key={recommendation.id}>
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-sm font-semibold text-slate-900 hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
                {simplify(recommendation.title)}
                <svg aria-hidden="true" className="size-4 shrink-0 text-slate-500 group-open:rotate-180" viewBox="0 0 16 16" fill="none" stroke="currentColor">
                  <path d="m4 6 4 4 4-4" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </summary>
              <p className="break-words px-4 pb-4 text-sm leading-relaxed text-slate-700">{simplify(recommendation.message)}</p>
            </details>
          </li>
        ))}
      </ul>
    </section>
  );
}
