import { useState, type FormEventHandler, type ReactNode } from 'react';
import { Link } from 'react-router-dom';

export const authInputClass = 'w-full rounded-xl border border-slate-300 bg-white px-3.5 py-3 text-sm text-slate-950 placeholder:text-slate-400 focus:border-blue-700 focus:outline-2 focus:outline-offset-2 focus:outline-blue-700';

export function AuthForm({
  title, description, action, busyAction, isLoading, error, onSubmit, children, alternate,
}: {
  title: string;
  description: string;
  action: string;
  busyAction: string;
  isLoading: boolean;
  error: string | null;
  onSubmit: FormEventHandler<HTMLFormElement>;
  children: ReactNode;
  alternate: { prompt: string; label: string; to: string };
}) {
  return (
    <main className="relative flex min-h-dvh items-center justify-center bg-slate-100 px-4 py-8 sm:px-6 sm:py-12">
      <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 h-72 bg-linear-to-b from-blue-100 to-slate-100" />
      <div className="relative w-full min-w-0 max-w-md">
        <div className="mb-6 flex items-center justify-center gap-2.5 text-sm font-semibold text-slate-900">
          <span className="grid size-9 place-items-center rounded-xl bg-blue-700 text-white">
            <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7">
              <rect x="3" y="5" width="18" height="14" rx="3" />
              <path d="M3 10h18M7 15h4" />
            </svg>
          </span>
          Budget Tracker
        </div>
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8" aria-labelledby="auth-title">
          <h1 id="auth-title" className="text-2xl font-semibold text-slate-950">{title}</h1>
          <p className="mt-2 text-sm text-slate-600">{description}</p>
          <form className="mt-6" onSubmit={onSubmit} aria-busy={isLoading}>
            <fieldset disabled={isLoading} className="min-w-0 space-y-4 disabled:opacity-70">
              <legend className="sr-only">Account details</legend>
              {children}
              {error && (
                <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-800">{error}</p>
              )}
              <button type="submit"
                className="w-full rounded-xl bg-blue-700 px-4 py-3 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700">
                {isLoading ? busyAction : action}
              </button>
            </fieldset>
          </form>
          <p className="mt-6 border-t border-slate-200 pt-5 text-center text-sm text-slate-600">
            {alternate.prompt}{' '}
            <Link to={alternate.to} className="font-semibold text-blue-800 underline-offset-2 hover:underline">
              {alternate.label}
            </Link>
          </p>
        </section>
      </div>
    </main>
  );
}

export function PasswordField({ id, label, value, onChange, autoComplete, describedBy }: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  autoComplete: 'current-password' | 'new-password';
  describedBy?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block text-sm font-medium text-slate-900">{label}</label>
      <div className="relative">
        <input id={id} name={id} type={visible ? 'text' : 'password'} autoComplete={autoComplete}
          required value={value} onChange={event => onChange(event.target.value)}
          aria-describedby={describedBy} className={`${authInputClass} pr-16`} />
        <button type="button" aria-controls={id} aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`}
          onClick={() => setVisible(value => !value)}
          className="absolute inset-y-0 right-2 px-2 text-sm font-medium text-blue-800">
          {visible ? 'Hide' : 'Show'}
        </button>
      </div>
    </div>
  );
}
