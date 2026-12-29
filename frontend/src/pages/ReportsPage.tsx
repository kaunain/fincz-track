import { useEffect, useState } from 'react';
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { Calculator, Download } from 'lucide-react';
import { toast } from 'sonner';
import { portfolioAPI } from '../utils/api';
import type { AnalyticsResponse, ProjectionResponse } from '../types';

export default function ReportsPage() {
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [years, setYears] = useState(10);
  const [monthly, setMonthly] = useState(15000);
  const [projection, setProjection] = useState<ProjectionResponse | null>(null);

  useEffect(() => {
    void portfolioAPI
      .getAnalyticsSummary()
      .then((r) => setAnalytics(r.data))
      .catch(() => toast.error('Failed to load analytics'));
  }, []);

  useEffect(() => {
    void portfolioAPI
      .getProjection(years, monthly)
      .then((r) => setProjection(r.data))
      .catch(() => {});
  }, [years, monthly]);

  const cagrData = Object.entries(analytics?.cagrPerAsset || {}).map(([symbol, cagr]) => ({
    symbol,
    cagr: Number(cagr),
  }));

  const handleExport = async () => {
    try {
      const { data } = await portfolioAPI.exportMarketRegistry();
      const url = URL.createObjectURL(data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'fincz-track-market-registry.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      toast.error('Export failed');
    }
  };

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
            Analytics &amp; Tax Intelligence
          </h1>
          <p className="text-sm text-slate-500">
            Asset CAGR, concentration risk, Section 80C/80CCD, and wealth projection
          </p>
        </div>
        <button
          onClick={() => void handleExport()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900"
        >
          <Download className="h-4 w-4" />
          Export Registry CSV
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-base font-semibold">CAGR by Asset (%)</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={cagrData}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.2} />
                <XAxis dataKey="symbol" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="cagr" fill="#4f46e5" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center gap-2">
            <Calculator className="h-5 w-5 text-indigo-600" />
            <h2 className="text-base font-semibold">Wealth Projection Calculator</h2>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-500">
                Horizon (Years): {years}
              </label>
              <input
                type="range"
                min={1}
                max={30}
                value={years}
                onChange={(e) => setYears(Number(e.target.value))}
                className="w-full"
              />
            </div>
            <div>
              <label
                htmlFor="reports-monthly-sip"
                className="mb-1 block text-xs font-medium text-slate-500"
              >
                Monthly SIP (₹)
              </label>
              <input
                id="reports-monthly-sip"
                type="number"
                value={monthly}
                onChange={(e) => setMonthly(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          {projection && (
            <div className="mt-6 rounded-xl bg-indigo-50 p-4 dark:bg-indigo-950/40">
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Projected Portfolio Value in {projection.years} years (at{' '}
                {projection.assumedCagrPercent}% weighted CAGR)
              </p>
              <p className="mt-1 text-3xl font-bold text-indigo-700 dark:text-indigo-300">
                ₹{projection.projectedValue.toLocaleString()}
              </p>
            </div>
          )}

          <div className="mt-4 grid grid-cols-2 gap-3 text-sm">
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="text-xs text-slate-500">Section 80C (ELSS)</div>
              <div className="mt-1 font-semibold">
                ₹{(analytics?.section80cInvested ?? 0).toLocaleString()} / ₹1,50,000
              </div>
            </div>
            <div className="rounded-xl border border-slate-200 p-3 dark:border-slate-800">
              <div className="text-xs text-slate-500">Section 80CCD (NPS)</div>
              <div className="mt-1 font-semibold">
                ₹{(analytics?.section80ccdInvested ?? 0).toLocaleString()} / ₹50,000
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
