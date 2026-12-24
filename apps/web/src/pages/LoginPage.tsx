import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Activity, ArrowRight, LockKeyhole } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate((location.state as { from?: string } | null)?.from ?? '/', { replace: true });
    } catch (cause) {
      setError(
        cause instanceof Error && cause.message === 'Invalid credentials'
          ? 'The email or password is incorrect.'
          : 'Unable to sign in right now. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }
  return (
    <main className="grid min-h-screen bg-slate-950 lg:grid-cols-[1.1fr_0.9fr]">
      <section className="hidden flex-col justify-between p-10 text-white lg:flex">
        <div className="flex items-center gap-3 text-lg font-semibold">
          <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-500">
            <Activity size={20} />
          </span>
          ServiceDesk
        </div>
        <div className="max-w-lg pb-12">
          <p className="mb-4 text-sm font-medium uppercase tracking-[0.22em] text-blue-300">
            Internal operations
          </p>
          <h1 className="text-5xl font-semibold leading-tight">
            Resolve customer issues with confidence.
          </h1>
          <p className="mt-6 text-lg leading-8 text-slate-300">
            A calm workspace for the teams who keep every service request moving.
          </p>
        </div>
        <p className="text-sm text-slate-500">Secure staff access · ServiceDesk</p>
      </section>
      <section className="flex items-center justify-center bg-slate-50 p-6 sm:p-10">
        <div className="w-full max-w-md">
          <div className="mb-10 lg:hidden">
            <div className="flex items-center gap-3 text-lg font-semibold">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-blue-600 text-white">
                <Activity size={20} />
              </span>
              ServiceDesk
            </div>
          </div>
          <div className="mb-8">
            <div className="mb-4 inline-flex rounded-xl bg-blue-100 p-3 text-blue-700">
              <LockKeyhole size={21} />
            </div>
            <h2 className="text-3xl font-semibold tracking-tight text-slate-950">Welcome back</h2>
            <p className="mt-2 text-slate-500">Sign in to continue to your operations workspace.</p>
          </div>
          <form
            onSubmit={submit}
            className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8"
          >
            <label className="block text-sm font-medium text-slate-700">
              Work email
              <input
                required
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                placeholder="you@company.com"
              />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Password
              <input
                required
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="mt-2 w-full rounded-lg border border-slate-300 px-3 py-2.5 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100"
                placeholder="Enter your password"
              />
            </label>
            {error && (
              <p role="alert" className="rounded-lg bg-red-50 px-3 py-2.5 text-sm text-red-700">
                {error}
              </p>
            )}
            <button
              disabled={submitting}
              className="flex w-full items-center justify-center rounded-lg bg-blue-600 px-4 py-3 font-medium text-white hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {submitting ? 'Signing in…' : 'Sign in'}{' '}
              {!submitting && <ArrowRight size={17} className="ml-2" />}
            </button>
          </form>
          <p className="mt-6 text-center text-xs text-slate-400">
            Authorized ServiceDesk staff only.
          </p>
        </div>
      </section>
    </main>
  );
}
