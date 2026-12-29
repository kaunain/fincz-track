import { useState, type FormEvent } from 'react';
import { X } from 'lucide-react';
import { toast } from 'sonner';
import { portfolioAPI } from '../utils/api';
import type { Investment } from '../types';

interface EditInvestmentModalProps {
  investment: Investment;
  onClose: () => void;
  onSaved: () => void;
}

const BROKER_PRESETS = ['Zerodha', 'Groww', 'Coin', 'Kuvera', 'Direct'];

export default function EditInvestmentModal({
  investment,
  onClose,
  onSaved,
}: EditInvestmentModalProps) {
  const [type, setType] = useState(investment.type);
  const [units, setUnits] = useState(String(investment.units));
  const [buyPrice, setBuyPrice] = useState(String(investment.buyPrice));
  const [currentPrice, setCurrentPrice] = useState(String(investment.currentPrice));
  const [purchaseDate, setPurchaseDate] = useState(investment.purchaseDate);
  const [broker, setBroker] = useState(investment.broker ?? '');
  const [notes, setNotes] = useState(investment.notes ?? '');
  const [saving, setSaving] = useState(false);

  const numUnits = Number(units) || 0;
  const numBuy = Number(buyPrice) || 0;
  const numCurrent = Number(currentPrice) || numBuy;
  const totalCost = numUnits * numBuy;
  const estValue = numUnits * numCurrent;
  const estPnl = estValue - totalCost;
  const estPct = totalCost > 0 ? (estPnl / totalCost) * 100 : 0;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await portfolioAPI.updateInvestment(investment.id, {
        type,
        name: investment.name,
        symbol: investment.symbol,
        units: Number(units),
        buyPrice: Number(buyPrice),
        currentPrice: currentPrice.trim() ? Number(currentPrice) : undefined,
        purchaseDate,
        broker: broker.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      toast.success(`Updated ${investment.symbol}`);
      onSaved();
      onClose();
    } catch {
      toast.error('Failed to update investment');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4 backdrop-blur-sm">
      <button
        type="button"
        aria-label="Close edit holding modal"
        onClick={onClose}
        className="fixed inset-0 cursor-default bg-transparent"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="edit-investment-title"
        className="relative z-10 w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-2xl dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2
              id="edit-investment-title"
              className="text-lg font-bold text-slate-900 dark:text-white"
            >
              Edit Holding
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {investment.name} ({investment.symbol})
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={(e) => void handleSubmit(e)} className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-type"
                className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Asset Type
              </label>
              <select
                id="edit-type"
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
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
              <label
                htmlFor="edit-purchase-date"
                className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Purchase Date
              </label>
              <input
                id="edit-purchase-date"
                type="date"
                required
                value={purchaseDate}
                onChange={(e) => setPurchaseDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-3">
            <div>
              <label
                htmlFor="edit-units"
                className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Units
              </label>
              <input
                id="edit-units"
                type="number"
                step="0.0001"
                min="0.0001"
                required
                value={units}
                onChange={(e) => setUnits(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label
                htmlFor="edit-buy-price"
                className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Buy Price (₹)
              </label>
              <input
                id="edit-buy-price"
                type="number"
                step="0.01"
                min="0.01"
                required
                value={buyPrice}
                onChange={(e) => setBuyPrice(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
            <div>
              <label
                htmlFor="edit-current-price"
                className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Current Price (₹)
              </label>
              <input
                id="edit-current-price"
                type="number"
                step="0.01"
                min="0.01"
                value={currentPrice}
                onChange={(e) => setCurrentPrice(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-broker"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Broker / Platform (optional)
            </label>
            <input
              id="edit-broker"
              type="text"
              maxLength={60}
              value={broker}
              onChange={(e) => setBroker(e.target.value)}
              placeholder="Zerodha, Groww, Kuvera..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {BROKER_PRESETS.map((b) => (
                <button
                  key={b}
                  type="button"
                  onClick={() => setBroker(b)}
                  className="rounded-full border border-slate-200 px-2.5 py-0.5 text-xs text-slate-600 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-300"
                >
                  {b}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-notes"
              className="mb-1 block text-xs font-medium text-slate-600 dark:text-slate-300"
            >
              Notes / Tag (optional)
            </label>
            <input
              id="edit-notes"
              type="text"
              maxLength={250}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Monthly SIP, Core long-term..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
            />
          </div>

          <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center dark:bg-slate-800/60">
            <div>
              <div className="text-[11px] text-slate-500">Total Cost</div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                ₹{totalCost.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Current Value</div>
              <div className="text-sm font-semibold text-slate-900 dark:text-white">
                ₹{estValue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Unrealized P&amp;L</div>
              <div
                className={`text-sm font-semibold ${estPnl >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}
              >
                {estPnl >= 0 ? '+' : ''}₹
                {estPnl.toLocaleString('en-IN', { maximumFractionDigits: 0 })} ({estPct.toFixed(1)}
                %)
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
