import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { AuthForm, PasswordField, authInputClass } from './AuthForm';

export default function Register() {
  const navigate = useNavigate();
  const { register, isLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    if (password !== confirmPassword) {
      setError('Those passwords don’t match. Retype your password in both fields.');
      return;
    }

    try {
      const result = await register({ email: email.trim(), password });
      if (!result.success) {
        setError(result.message || 'Couldn’t create your account. Please try again.');
        return;
      }
      navigate('/login', { replace: true, state: { accountCreated: true } });
    } catch {
      setError('Couldn’t create your account. Please try again.');
    }
  }

  return (
    <AuthForm title="Create your account" description="Start tracking what you earn, save, and spend."
      action="Create account" busyAction="Creating account…" isLoading={isLoading} error={error} onSubmit={handleSubmit}
      alternate={{ prompt: 'Already have an account?', label: 'Sign in', to: '/login' }}>
      <div>
        <label htmlFor="email" className="mb-1.5 block text-sm font-medium text-slate-900">Email address</label>
        <input id="email" name="email" type="email" autoComplete="email" required placeholder="you@example.com"
          value={email} onChange={event => setEmail(event.target.value)} className={authInputClass} />
      </div>
      <div>
        <PasswordField id="password" label="Password" value={password} onChange={setPassword}
          autoComplete="new-password" describedBy="password-rules" />
        <p id="password-rules" className="mt-1.5 text-xs leading-relaxed text-slate-600">
          Use at least 6 characters, including a capital letter, a lowercase letter, a number, and a symbol.
        </p>
      </div>
      <PasswordField id="confirm-password" label="Confirm password" value={confirmPassword}
        onChange={setConfirmPassword} autoComplete="new-password" />
    </AuthForm>
  );
}
