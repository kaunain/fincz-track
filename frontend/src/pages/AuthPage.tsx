import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ShieldCheck, Sparkles } from 'lucide-react';
import { toast } from 'sonner';
import { authAPI } from '../utils/api';
import { useAuth } from '../utils/auth';

export default function AuthPage() {
  const [isSignup, setIsSignup] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [mfaTempToken, setMfaTempToken] = useState<string | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [loading, setLoading] = useState(false);

  const { loginWithToken, demoLogin } = useAuth();
  const navigate = useNavigate();

  const handleDemoLogin = async () => {
    setLoading(true);
    try {
      await demoLogin();
      toast.success('Signed in to Live Demo portfolio');
      void navigate('/dashboard');
    } catch {
      toast.error('Demo login failed. Ensure backend is running.');
    } finally {
      setLoading(false);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (mfaTempToken) {
        const { data } = await authAPI.verifyMfa(mfaTempToken, mfaCode);
        await loginWithToken(data.token);
        toast.success('2FA verified');
        void navigate('/dashboard');
        return;
      }

      if (isSignup) {
        await authAPI.signup(name, email, password);
        toast.success('Account created! Signing you in...');
      }
      const { data } = await authAPI.login(email, password);
      if (data.mfaRequired && data.tempToken) {
        setMfaTempToken(data.tempToken);
        toast.info('Enter your 6-digit 2FA code');
      } else if (data.token) {
        await loginWithToken(data.token);
        void navigate('/dashboard');
      }
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
        'Authentication failed';
      toast.error(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-1 items-center justify-center bg-gradient-to-br from-slate-50 via-indigo-50/40 to-slate-100 px-4 py-8 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-6 text-center">
          <div className="mb-3 flex items-center justify-center">
            <img
              src="/images/fincz-logo-black.png"
              alt="Fincz-Track"
              className="h-10 w-auto dark:hidden"
            />
            <img
              src="/images/fincz-logo-white.png"
              alt="Fincz-Track"
              className="hidden h-10 w-auto dark:block"
            />
          </div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Fincz-Track</h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            AI-Native Portfolio & Market Intelligence
          </p>
        </div>

        <button
          type="button"
          onClick={() => void handleDemoLogin()}
          disabled={loading}
          className="mb-6 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-600 to-violet-600 px-4 py-3 text-sm font-semibold text-white shadow-md transition hover:from-indigo-700 hover:to-violet-700 disabled:opacity-60"
        >
          <Sparkles className="h-4 w-4" />
          Try Live Demo (1-Click Pre-Seeded Portfolio)
        </button>

        <div className="relative mb-6">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-slate-200 dark:border-slate-800" />
          </div>
          <div className="relative flex justify-center text-xs uppercase">
            <span className="bg-white px-2 text-slate-400 dark:bg-slate-900">
              or sign in with email
            </span>
          </div>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
          {mfaTempToken ? (
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-sm font-medium text-slate-700 dark:text-slate-300">
                <ShieldCheck className="h-4 w-4 text-indigo-600" />
                2FA Verification Code
              </label>
              <input
                type="text"
                required
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                placeholder="123456 or recovery code"
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
            </div>
          ) : (
            <>
              {isSignup && (
                <div>
                  <label
                    htmlFor="auth-name"
                    className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
                  >
                    Full Name
                  </label>
                  <input
                    id="auth-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Kaunain Ahmad"
                    className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                  />
                </div>
              )}
              <div>
                <label
                  htmlFor="auth-email"
                  className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Email
                </label>
                <input
                  id="auth-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="auth-password"
                  className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300"
                >
                  Password
                </label>
                <input
                  id="auth-password"
                  type="password"
                  required
                  minLength={isSignup ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
                />
                {isSignup && (
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Min 8 chars with uppercase, lowercase, number, and special character.
                  </p>
                )}
              </div>
            </>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-xl border border-slate-300 bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-slate-800 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:hover:bg-slate-700"
          >
            {loading
              ? 'Please wait...'
              : mfaTempToken
                ? 'Verify 2FA'
                : isSignup
                  ? 'Create Account'
                  : 'Sign In'}
          </button>
        </form>

        {!mfaTempToken && (
          <p className="mt-5 text-center text-sm text-slate-500 dark:text-slate-400">
            {isSignup ? 'Already have an account?' : "Don't have an account?"}{' '}
            <button
              type="button"
              onClick={() => setIsSignup((s) => !s)}
              className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              {isSignup ? 'Sign In' : 'Sign Up'}
            </button>
          </p>
        )}
      </div>
    </div>
  );
}
