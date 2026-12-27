import { AlertTriangle } from 'lucide-react';

export default function PublicSandboxBanner() {
  return (
    <div
      role="alert"
      className="border-b border-amber-300/70 bg-amber-50 px-4 py-2 text-xs text-amber-950 dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-100"
    >
      <div className="mx-auto flex max-w-7xl items-center justify-center gap-2 text-center">
        <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
        <span>
          <strong>Public Sandbox Notice:</strong> All data resets automatically every{' '}
          <strong>24 hours</strong>. Do <strong>not</strong> enter real financial credentials,
          bank/broker passwords, PAN/Aadhaar, or any sensitive personal/PII data.
        </span>
      </div>
    </div>
  );
}
