import { useEffect, useState } from 'react';
import { Database, RefreshCw, ShieldAlert, Users, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import { adminAPI } from '../utils/api';
import { useAuth } from '../utils/auth';
import type { AdminStatsResponse } from '../types';

export default function AdminPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState<AdminStatsResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [resetting, setResetting] = useState(false);

  const isAdmin = user?.role === 'ROLE_ADMIN';

  const loadStats = async () => {
    setLoading(true);
    try {
      const { data } = await adminAPI.getStats();
      setStats(data);
    } catch {
      toast.error('Failed to load admin metrics');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isAdmin) {
      void loadStats();
    } else {
      setLoading(false);
    }
  }, [isAdmin]);

  const handleReset = async () => {
    setResetting(true);
    try {
      await adminAPI.resetSandbox();
      toast.success('Public sandbox reset and reseeded');
      await loadStats();
    } catch {
      toast.error('Sandbox reset failed');
    } finally {
      setResetting(false);
    }
  };

  if (!isAdmin) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-12">
        <div className="flex items-center gap-3 rounded-2xl border border-rose-300 bg-rose-50 p-6 text-rose-900 dark:border-rose-900 dark:bg-rose-950/30 dark:text-rose-200">
          <ShieldAlert className="h-6 w-6 shrink-0" />
          <div>
            <h1 className="font-bold">403 — Admin Access Required</h1>
            <p className="text-sm opacity-90">This SaaS operations console is restricted to accounts with ROLE_ADMIN.</p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">SaaS Admin Console</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Platform telemetry and public sandbox controls
          </p>
        </div>
        <button
          onClick={() => void handleReset()}
          disabled={resetting}
          className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
        >
          <RefreshCw className={`h-4 w-4 ${resetting ? 'animate-spin' : ''}`} />
          {resetting ? 'Resetting...' : 'Reset Public Sandbox'}
        </button>
      </div>

      {loading ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
          Loading platform metrics...
        </div>
      ) : stats ? (
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-medium uppercase text-slate-500">
              <Users className="h-4 w-4 text-indigo-600" />
              Registered Users
            </div>
            <p className="mt-2 text-3xl font-bold">{stats.usersCount}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-medium uppercase text-slate-500">
              <Wallet className="h-4 w-4 text-emerald-600" />
              Total Holdings
            </div>
            <p className="mt-2 text-3xl font-bold">{stats.holdingsCount}</p>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex items-center gap-2 text-xs font-medium uppercase text-slate-500">
              <Database className="h-4 w-4 text-violet-600" />
              Cached Symbols
            </div>
            <p className="mt-2 text-3xl font-bold">{stats.cachedSymbolsCount}</p>
          </div>
        </div>
      ) : null}
    </main>
  );
}
