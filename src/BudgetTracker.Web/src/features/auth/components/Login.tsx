import { useEffect, useState, type FormEvent } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { navigationService } from '../../../shared/services/navigationService';
import { useAuth } from '../hooks/useAuth';
import { AuthForm, PasswordField, authInputClass } from './AuthForm';

export default function Login() {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, isLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    navigationService.setNavigate(navigate);
  }, [navigate]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      const result = await login({ email: email.trim(), password });
      if (!result.success) {
        setError(result.message || 'Check your email and password and try again.');
        return;
      }
      navigate('/dashboard', { replace: true });
    } catch {
      setError('Couldn’t sign in. Please try again.');
    }
  }

  return (
    <AuthForm title="Sign in" description={location.state?.accountCreated
      ? 'Your account is ready. Sign in to get started.'
      : 'Open your budget and see where your money goes.'}
      action="Sign in" busyAction="Signing in…" isLoading={isLoading} error={error} onSubmit={handleSubmit}
      alternate={{ prompt: 'New to Budget Tracker?', label: 'Create an account', to: '/register' }}>
      <div>
        <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-900">Email address</label>
        <input id="email" name="email" type="email" autoComplete="email" required placeholder="you@example.com"
          value={email} onChange={event => setEmail(event.target.value)} className={authInputClass} />
      </div>
      <PasswordField id="password" label="Password" value={password} onChange={setPassword} autoComplete="current-password" />
    </AuthForm>
  );
}
