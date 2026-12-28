import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Activity, ArrowRight, Eye, EyeOff, LockKeyhole, Mail } from 'lucide-react';
import { useAuth } from '@/auth/AuthProvider';
import { ApiError } from '@/lib/api';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email, password);
      navigate((location.state as { from?: string } | null)?.from ?? '/', { replace: true });
    } catch (cause) {
      setError(
        (cause instanceof ApiError && cause.status === 401) ||
          (cause instanceof Error && cause.message === 'Invalid credentials')
          ? 'The email or password is incorrect.'
          : 'Unable to sign in right now. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <main className="grid min-h-screen bg-white lg:grid-cols-[1.12fr_0.88fr]">
      <section className="relative hidden min-h-screen overflow-hidden bg-[#081c33] p-10 text-white lg:flex lg:flex-col lg:justify-between">
        <div
          className="image-enter absolute inset-0 bg-[linear-gradient(90deg,rgb(4_19_36_/_0.92),rgb(11_72_141_/_0.56),rgb(7_27_53_/_0.2)),url('/images/login-technician.png')] bg-cover bg-center"
          aria-hidden="true"
        />
        <div
          className="absolute -bottom-32 -left-32 h-96 w-96 rounded-full border border-blue-300/20"
          aria-hidden="true"
        />
        <div className="relative flex items-center gap-3 text-lg font-semibold">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-blue-500 shadow-lg shadow-blue-500/30">
            <Activity size={20} />
          </span>
          Service<span className="text-blue-300">Desk</span>
        </div>
        <div className="relative max-w-xl pb-12">
          <p className="mb-4 text-sm font-semibold uppercase tracking-[0.22em] text-blue-200">
            Internal operations
          </p>
          <h1 className="text-5xl font-bold leading-[1.05] tracking-[-0.04em]">
            Every service request, under control.
          </h1>
          <p className="mt-6 max-w-lg text-lg leading-8 text-blue-50/80">
            Manage customers, coordinate technicians and track service requests from intake to
            resolution.
          </p>
        </div>
        <p className="relative text-sm text-blue-100/60">Secure staff access · ServiceDesk</p>
      </section>
      <section className="flex items-center justify-center bg-[#f5f9ff] p-5 sm:p-10 lg:px-16 xl:px-24">
        <div className="w-full max-w-[28rem]">
          <div className="mb-10 lg:hidden">
            <div className="flex items-center gap-3 text-lg font-bold text-[#102a43]">
              <span className="grid h-10 w-10 place-items-center rounded-2xl bg-blue-600 text-white">
                <Activity size={20} />
              </span>
              Service<span className="text-blue-600">Desk</span>
            </div>
          </div>
          <div className="mb-8">
            <div className="mb-5 inline-flex rounded-2xl bg-blue-100 p-3.5 text-blue-700 shadow-sm">
              <LockKeyhole size={21} />
            </div>
            <h2 className="text-3xl font-bold tracking-[-0.035em] text-[#102a43]">Welcome back</h2>
            <p className="mt-2 text-sm leading-6 text-[#52667a]">
              Sign in to continue to your operations workspace.
            </p>
          </div>
          <form
            onSubmit={submit}
            className="motion-stagger space-y-5 rounded-3xl border border-[#dfeaf5] bg-white p-6 shadow-[0_24px_70px_rgb(16_42_67_/_0.1)] sm:p-8"
          >
            <div className="block text-sm font-semibold text-[#52667a]">
              <label htmlFor="work-email">Work email</label>
              <span className="relative block">
                <Mail
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="work-email"
                  required
                  type="email"
                  autoComplete="username"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  className="ui-input pl-10"
                  placeholder="you@company.com"
                />
              </span>
            </div>
            <div className="block text-sm font-semibold text-[#52667a]">
              <label htmlFor="work-password">Password</label>
              <span className="relative block">
                <LockKeyhole
                  size={17}
                  className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
                />
                <input
                  id="work-password"
                  required
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="ui-input pl-10 pr-11"
                  placeholder="Enter your password"
                />
                <button
                  type="button"
                  aria-label="Toggle visibility"
                  onClick={() => setShowPassword((visible) => !visible)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded-lg p-2 text-slate-400 hover:bg-blue-50 hover:text-blue-700"
                >
                  {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
            </div>
            {error && (
              <p
                role="alert"
                className="rounded-xl border border-red-100 bg-red-50 px-3 py-2.5 text-sm text-red-700"
              >
                {error}
              </p>
            )}
            <button
              disabled={submitting}
              className="ui-button-primary flex w-full items-center justify-center py-3"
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
