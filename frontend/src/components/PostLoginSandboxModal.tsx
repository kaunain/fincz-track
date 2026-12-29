import { useEffect, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';
import { useAuth } from '../utils/auth';

const STORAGE_KEY = 'fincz_sandbox_modal_seen';

export default function PostLoginSandboxModal() {
  const { isAuthenticated } = useAuth();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (isAuthenticated) {
      const seen = sessionStorage.getItem(STORAGE_KEY);
      if (seen !== '1') {
        setOpen(true);
      }
    } else {
      sessionStorage.removeItem(STORAGE_KEY);
      setOpen(false);
    }
  }, [isAuthenticated]);

  const handleClose = () => {
    sessionStorage.setItem(STORAGE_KEY, '1');
    setOpen(false);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <button
        type="button"
        aria-label="Close public sandbox notice"
        onClick={handleClose}
        className="fixed inset-0 cursor-default bg-transparent"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sandbox-modal-title"
        className="relative z-10 w-full max-w-md rounded-2xl border border-amber-300 bg-white p-6 shadow-2xl dark:border-amber-800 dark:bg-slate-900"
      >
        <button
          type="button"
          onClick={handleClose}
          aria-label="Close notice"
          className="absolute right-4 top-4 rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="mb-4 flex items-center gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-400">
            <AlertTriangle className="h-6 w-6" />
          </div>
          <div>
            <h2
              id="sandbox-modal-title"
              className="text-lg font-bold text-slate-900 dark:text-white"
            >
              Public Sandbox Notice
            </h2>
            <p className="text-xs font-medium text-amber-700 dark:text-amber-400">
              Auto-resets every 24 hours
            </p>
          </div>
        </div>

        <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
          This is a publicly accessible live sandbox. All portfolio entries and user accounts reset
          automatically every <strong>24 hours</strong>. Please do <strong>not</strong> enter real
          financial credentials, bank or broker passwords, PAN/Aadhaar numbers, or any sensitive
          personal/PII data.
        </p>

        <button
          type="button"
          onClick={handleClose}
          className="mt-5 w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-indigo-700"
        >
          Got it, Continue
        </button>
      </div>
    </div>
  );
}
