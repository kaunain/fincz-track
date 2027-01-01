import { useEffect, useState, type FormEvent } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { History, KeyRound, Lock, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { authAPI, userAPI } from '../utils/api';
import { useAuth } from '../utils/auth';
import type { SecurityAuditLogEntry } from '../types';

export default function ProfileSettings() {
  const { user, refreshUser } = useAuth();
  const isDemo = user?.role === 'ROLE_DEMO' || user?.email === 'demo@fincz.com';
  const roleLabel =
    user?.role === 'ROLE_ADMIN'
      ? 'Platform Admin'
      : isDemo
        ? 'Demo Sandbox (Restricted)'
        : 'Standard User';

  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [lastName, setLastName] = useState(user?.lastName || '');
  const [occupation, setOccupation] = useState(user?.occupation || '');
  const [city, setCity] = useState(user?.city || '');
  const [financialGoals, setFinancialGoals] = useState(user?.financialGoals || '');

  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const [mfaSetup, setMfaSetup] = useState<{ secret: string; qrCodeUri: string } | null>(null);
  const [totpCode, setTotpCode] = useState('');
  const [showDisableMfa, setShowDisableMfa] = useState(false);
  const [disableMfaSecret, setDisableMfaSecret] = useState('');
  const [auditLogs, setAuditLogs] = useState<SecurityAuditLogEntry[]>([]);

  useEffect(() => {
    void userAPI
      .getAuditLogs()
      .then(({ data }) => setAuditLogs(data))
      .catch(() => {});
  }, []);

  const saveProfile = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await userAPI.updateProfile({ firstName, lastName, occupation, city, financialGoals });
      await refreshUser();
      toast.success('Profile updated');
    } catch {
      toast.error('Failed to update profile');
    }
  };

  const handleChangePassword = async (e: FormEvent) => {
    e.preventDefault();
    try {
      await authAPI.changePassword(currentPassword, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      toast.success('Password updated successfully');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || 'Failed to update password');
    }
  };

  const startMfa = async () => {
    try {
      const { data } = await authAPI.setupMfa();
      setMfaSetup({ secret: data.secret, qrCodeUri: data.qrCodeUri });
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || 'Could not initialize 2FA setup');
    }
  };

  const confirmMfa = async () => {
    try {
      await authAPI.enableMfa(totpCode);
      setMfaSetup(null);
      setTotpCode('');
      await refreshUser();
      toast.success('2FA enabled');
    } catch {
      toast.error('Invalid 2FA code');
    }
  };

  const disableMfa = async () => {
    const trimmed = disableMfaSecret.trim();
    if (!trimmed) {
      toast.error('Enter your current password or 6-digit 2FA code to disable 2FA');
      return;
    }
    const payload = /^\d{6}$/.test(trimmed) ? { code: trimmed } : { password: trimmed };
    try {
      await authAPI.disableMfa(payload);
      setShowDisableMfa(false);
      setDisableMfaSecret('');
      await refreshUser();
      toast.success('2FA disabled');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || 'Could not disable 2FA');
    }
  };

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
      <form
        onSubmit={(e) => void saveProfile(e)}
        className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h1 className="text-xl font-bold">Profile Settings</h1>
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              isDemo
                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300'
            }`}
          >
            {roleLabel}
          </span>
        </div>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-first-name" className="mb-1 block text-sm font-medium">
              First Name
            </label>
            <input
              id="profile-first-name"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label htmlFor="profile-last-name" className="mb-1 block text-sm font-medium">
              Last Name
            </label>
            <input
              id="profile-last-name"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label htmlFor="profile-occupation" className="mb-1 block text-sm font-medium">
              Occupation
            </label>
            <input
              id="profile-occupation"
              value={occupation}
              onChange={(e) => setOccupation(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label htmlFor="profile-city" className="mb-1 block text-sm font-medium">
              City
            </label>
            <input
              id="profile-city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>
        <div className="mt-4">
          <label htmlFor="profile-financial-goals" className="mb-1 block text-sm font-medium">
            Financial Goals
          </label>
          <textarea
            id="profile-financial-goals"
            rows={3}
            value={financialGoals}
            onChange={(e) => setFinancialGoals(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
          />
        </div>
        <button
          type="submit"
          className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          Save Profile
        </button>
      </form>

      {isDemo && (
        <div className="flex items-start gap-3 rounded-2xl border border-amber-300/70 bg-amber-50 p-4 text-sm text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/30 dark:text-amber-200">
          <Lock className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Security credential &amp; 2FA changes are locked in <strong>Demo Sandbox</strong> mode
            so other visitors aren&apos;t locked out. Sign up for a personal account to manage
            passwords and TOTP 2FA.
          </span>
        </div>
      )}

      <form
        onSubmit={(e) => void handleChangePassword(e)}
        className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center gap-2">
          <KeyRound className="h-5 w-5 text-indigo-600" />
          <h2 className="text-base font-semibold">Change Password</h2>
        </div>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="profile-current-password" className="mb-1 block text-sm font-medium">
              Current Password
            </label>
            <input
              id="profile-current-password"
              type="password"
              required
              disabled={isDemo}
              value={currentPassword}
              onChange={(e) => setCurrentPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
          <div>
            <label htmlFor="profile-new-password" className="mb-1 block text-sm font-medium">
              New Password
            </label>
            <input
              id="profile-new-password"
              type="password"
              required
              minLength={8}
              disabled={isDemo}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800"
            />
          </div>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Min 8 chars with uppercase, lowercase, number, and special character.
        </p>
        <button
          type="submit"
          disabled={isDemo}
          className="mt-4 rounded-xl bg-slate-900 px-4 py-2 text-sm font-semibold text-white hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-700"
        >
          Update Password
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-semibold">Two-Factor Authentication (TOTP)</h2>
          </div>
          {user?.mfaEnabled ? (
            <button
              onClick={() => setShowDisableMfa((prev) => !prev)}
              disabled={isDemo}
              className="rounded-xl border border-rose-300 px-3 py-1.5 text-xs font-semibold text-rose-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Disable 2FA
            </button>
          ) : (
            <button
              onClick={() => void startMfa()}
              disabled={isDemo}
              className="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white disabled:cursor-not-allowed disabled:opacity-50 dark:bg-slate-700"
            >
              Enable 2FA
            </button>
          )}
        </div>

        {showDisableMfa && user?.mfaEnabled && (
          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-4 dark:border-slate-800">
            <input
              type="password"
              value={disableMfaSecret}
              onChange={(e) => setDisableMfaSecret(e.target.value)}
              placeholder="Current password or 6-digit 2FA code"
              className="min-w-60 flex-1 rounded-xl border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <button
              type="button"
              onClick={() => void disableMfa()}
              className="rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
            >
              Confirm Disable
            </button>
          </div>
        )}

        {mfaSetup && (
          <div className="mt-4 flex flex-col items-start gap-4 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row">
            <div className="rounded-xl bg-white p-3">
              <QRCodeSVG value={mfaSetup.qrCodeUri} size={130} />
            </div>
            <div className="space-y-2">
              <p className="text-xs text-slate-500">
                Scan this QR code in Google Authenticator / Authy, then enter the 6-digit code:
              </p>
              <div className="flex gap-2">
                <input
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="123456"
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
                <button
                  onClick={() => void confirmMfa()}
                  className="rounded-xl bg-indigo-600 px-4 py-1.5 text-sm font-semibold text-white"
                >
                  Verify
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <History className="h-5 w-5 text-indigo-600" />
          <h2 className="text-base font-semibold">Recent Security Activity</h2>
        </div>
        {auditLogs.length === 0 ? (
          <p className="mt-3 text-xs text-slate-500">No security events recorded yet.</p>
        ) : (
          <ul className="mt-4 divide-y divide-slate-100 dark:divide-slate-800">
            {auditLogs.map((entry) => (
              <li key={entry.id} className="flex items-center justify-between gap-4 py-2.5 text-xs">
                <div>
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {entry.eventType}
                  </span>
                  <span className="ml-2 text-slate-500 dark:text-slate-400">{entry.details}</span>
                </div>
                <span className="shrink-0 text-slate-400">
                  {new Date(entry.createdAt).toLocaleString()}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </main>
  );
}
