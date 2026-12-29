import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { marketAPI, portfolioAPI } from '../utils/api';

export default function AddInvestment() {
  const [type, setType] = useState('STOCKS');
  const [name, setName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [units, setUnits] = useState('10');
  const [buyPrice, setBuyPrice] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(new Date().toISOString().slice(0, 10));
  const [liveHint, setLiveHint] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const navigate = useNavigate();

  const lookupPrice = async () => {
    if (!symbol.trim()) return;
    try {
      const { data } = await marketAPI.getPrice(symbol.trim());
      setLiveHint(`Live price (${data.source}): ₹${data.price}`);
      if (!buyPrice) setBuyPrice(String(data.price));
    } catch {
      setLiveHint(null);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await portfolioAPI.addInvestment({
        type,
        name,
        symbol: symbol.toUpperCase(),
        units: Number(units),
        buyPrice: Number(buyPrice),
        purchaseDate,
      });
      toast.success('Investment added to portfolio');
      navigate('/dashboard');
    } catch {
      toast.error('Failed to add investment');
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-xl font-bold text-slate-900 dark:text-white">Add New Investment</h1>
        <p className="mt-1 text-sm text-slate-500">
          Track Indian stocks, mutual funds, ETFs, ELSS, NPS, or bonds.
        </p>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="investment-type" className="mb-1 block text-sm font-medium">
                Asset Type
              </label>
              <select
                id="investment-type"
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              >
                <option value="STOCKS">Indian Stocks (NSE/BSE)</option>
                <option value="MUTUAL_FUNDS">Mutual Funds</option>
                <option value="ETF">ETF (Nifty/Gold/Bank BeES)</option>
                <option value="ELSS">ELSS (80C Tax Saver)</option>
                <option value="NPS">NPS (80CCD)</option>
                <option value="BONDS">Bonds / SGB</option>
              </select>
            </div>
            <div>
              <label htmlFor="investment-symbol" className="mb-1 block text-sm font-medium">
                Ticker / Symbol
              </label>
              <div className="flex gap-2">
                <input
                  id="investment-symbol"
                  type="text"
                  required
                  value={symbol}
                  onChange={(e) => setSymbol(e.target.value)}
                  onBlur={() => void lookupPrice()}
                  placeholder="HDFCBANK.NS"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              {liveHint && <p className="mt-1 text-xs text-emerald-600">{liveHint}</p>}
            </div>
          </div>

          <div>
            <label htmlFor="investment-name" className="mb-1 block text-sm font-medium">
              Asset Name
            </label>
            <input
              id="investment-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="HDFC Bank Ltd"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label htmlFor="investment-units" className="mb-1 block text-sm font-medium">
                Units
              </label>
              <input
                id="investment-units"
                type="number"
                step="0.0001"
                required
                value={units}
                onChange={(e) => setUnits(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label htmlFor="investment-buy-price" className="mb-1 block text-sm font-medium">
                Buy Price (₹)
              </label>
              <input
                id="investment-buy-price"
                type="number"
                step="0.01"
                required
                value={buyPrice}
                onChange={(e) => setBuyPrice(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label htmlFor="investment-purchase-date" className="mb-1 block text-sm font-medium">
                Purchase Date
              </label>
              <input
                id="investment-purchase-date"
                type="date"
                required
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Add Investment'}
          </button>
        </form>
      </div>
    </main>
  );
}
