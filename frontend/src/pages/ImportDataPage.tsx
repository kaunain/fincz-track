import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, FileSpreadsheet, Upload } from 'lucide-react';
import { toast } from 'sonner';
import { aiAPI, portfolioAPI } from '../utils/api';
import type { SmartCsvParseResponse } from '../types';

export default function ImportDataPage() {
  const [parsed, setParsed] = useState<SmartCsvParseResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState(false);
  const navigate = useNavigate();

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setLoading(true);
    try {
      const { data } = await aiAPI.parseCsv(file);
      setParsed(data);
      toast.success(`Smart-parsed ${data.rows.length} holdings`);
    } catch {
      toast.error('Failed to parse CSV file');
    } finally {
      setLoading(false);
    }
  };

  const handleImport = async () => {
    if (!parsed || parsed.rows.length === 0) return;
    setImporting(true);
    try {
      await portfolioAPI.bulkAdd(
        parsed.rows.map((r) => ({
          type: r.type,
          name: r.name,
          symbol: r.symbol,
          units: r.units,
          buyPrice: r.buyPrice,
          purchaseDate: r.purchaseDate,
        }))
      );
      toast.success(`Imported ${parsed.rows.length} holdings`);
      void navigate('/dashboard');
    } catch {
      toast.error('Bulk import failed');
    } finally {
      setImporting(false);
    }
  };

  return (
    <main className="mx-auto max-w-4xl space-y-6 px-4 py-8 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2">
          <FileSpreadsheet className="h-5 w-5 text-indigo-600" />
          <h1 className="text-xl font-bold text-slate-900 dark:text-white">Smart AI CSV Import</h1>
        </div>
        <p className="mt-1 text-sm text-slate-500">
          Upload any broker CSV (Zerodha, Groww, Robinhood, or custom). Headers like Ticker/Symbol,
          Qty/Units, and Avg Price are auto-mapped and categorized.
        </p>

        <label className="mt-5 flex cursor-pointer flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 p-8 text-center transition hover:border-indigo-400 dark:border-slate-700 dark:bg-slate-800/40">
          <Upload className="mb-2 h-8 w-8 text-indigo-600" />
          <span className="text-sm font-medium text-slate-700 dark:text-slate-200">
            {loading ? 'Analyzing CSV columns...' : 'Click to choose a .csv file'}
          </span>
          <input
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
        </label>
      </div>

      {parsed && (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">Preview ({parsed.rows.length} rows)</h2>
              <p className="text-xs text-slate-500">
                Detected columns: {parsed.detectedColumns.join(', ')}
              </p>
            </div>
            <button
              onClick={() => void handleImport()}
              disabled={importing || parsed.rows.length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4" />
              {importing ? 'Importing...' : 'Confirm & Import All'}
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
                <tr>
                  <th className="py-2 pr-4">Symbol</th>
                  <th className="py-2 pr-4">Name</th>
                  <th className="py-2 pr-4">Inferred Type</th>
                  <th className="py-2 pr-4 text-right">Units</th>
                  <th className="py-2 pr-4 text-right">Buy Price</th>
                  <th className="py-2 text-right">Confidence</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {parsed.rows.map((r, i) => (
                  <tr key={i}>
                    <td className="py-2 pr-4 font-medium">{r.symbol}</td>
                    <td className="py-2 pr-4">{r.name}</td>
                    <td className="py-2 pr-4">{r.type}</td>
                    <td className="py-2 pr-4 text-right">{r.units}</td>
                    <td className="py-2 pr-4 text-right">₹{r.buyPrice}</td>
                    <td className="py-2 text-right text-emerald-600">
                      {Math.round(r.confidence * 100)}%
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </main>
  );
}
