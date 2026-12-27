import { useState, type FormEvent } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import { ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { authAPI, userAPI } from '../utils/api';
import { useAuth } from '../utils/auth';

export default function ProfileSettings() {
  const { user, refreshUser } = useAuth();
  const [firstName, setFirstName] = useState(user?.firstName || '');
  const [lastName, setLastName] = useState(user?.lastName || '');
  const [occupation, setOccupation] = useState(user?.occupation || '');
  const [city, setCity] = useState(user?.city || '');
  const [financialGoals, setFinancialGoals] = useState(user?.financialGoals || '');
  const [mfaSetup, setMfaSetup] = useState<{ secret: string; qrCodeUri: string } | null>(null);
  const [totpCode, setTotpCode] = useState('');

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

  const startMfa = async () => {
    try {
      const { data } = await authAPI.setupMfa();
      setMfaSetup({ secret: data.secret, qrCodeUri: data.qrCodeUri });
    } catch {
      toast.error('Could not initialize 2FA setup');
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
    try {
      await authAPI.disableMfa();
      await refreshUser();
      toast.success('2FA disabled');
    } catch {
      toast.error('Could not disable 2FA');
    }
  };

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-8 sm:px-6">
      <form onSubmit={(e) => void saveProfile(e)} className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-xl font-bold">Profile Settings</h1>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-sm font-medium">First Name</label>
            <input value={firstName} onChange={(e) => setFirstName(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Last Name</label>
            <input value={lastName} onChange={(e) => setLastName(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">Occupation</label>
            <input value={occupation} onChange={(e) => setOccupation(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium">City</label>
            <input value={city} onChange={(e) => setCity(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
          </div>
        </div>
        <div className="mt-4">
          <label className="mb-1 block text-sm font-medium">Financial Goals</label>
          <textarea rows={3} value={financialGoals} onChange={(e) => setFinancialGoals(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800" />
        </div>
        <button type="submit" className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700">
          Save Profile
        </button>
      </form>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-semibold">Two-Factor Authentication (TOTP)</h2>
          </div>
          {user?.mfaEnabled ? (
            <button onClick={() => void disableMfa()} className="rounded-xl border border-rose-300 px-3 py-1.5 text-xs font-semibold text-rose-600">
              Disable 2FA
            </button>
          ) : (
            <button onClick={() => void startMfa()} className="rounded-xl bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white dark:bg-slate-700">
              Enable 2FA
            </button>
          )}
        </div>

        {mfaSetup && (
          <div className="mt-4 flex flex-col items-start gap-4 border-t border-slate-100 pt-4 dark:border-slate-800 sm:flex-row">
            <div className="rounded-xl bg-white p-3">
              <QRCodeSVG value={mfaSetup.qrCodeUri} size={130} />
            </div>
            <div className="space-y-2">
              <p className="text-xs text-slate-500">Scan this QR code in Google Authenticator / Authy, then enter the 6-digit code:</p>
              <div className="flex gap-2">
                <input
                  value={totpCode}
                  onChange={(e) => setTotpCode(e.target.value)}
                  placeholder="123456"
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
                <button onClick={() => void confirmMfa()} className="rounded-xl bg-indigo-600 px-4 py-1.5 text-sm font-semibold text-white">
                  Verify
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
