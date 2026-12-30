import { useEffect, useState, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import { toast } from 'sonner';
import { aiAPI, marketAPI, portfolioAPI } from '../utils/api';
import type { AssetSearchResult, ParsedInvestmentRow } from '../types';

const POPULAR_ASSETS: AssetSearchResult[] = [
  { symbol: 'HDFCBANK.NS', name: 'HDFC Bank Ltd', type: 'STOCKS', source: 'popular' },
  {
    symbol: 'NIFTYBEES.NS',
    name: 'Nippon India ETF Nifty 50 BeES',
    type: 'ETF',
    source: 'popular',
  },
  { symbol: 'PPFCF', name: 'Parag Parikh Flexi Cap Fund', type: 'MUTUAL_FUNDS', source: 'popular' },
  { symbol: 'GOLDBEES.NS', name: 'Nippon India ETF Gold BeES', type: 'ETF', source: 'popular' },
  { symbol: 'RELIANCE.NS', name: 'Reliance Industries Ltd', type: 'STOCKS', source: 'popular' },
  {
    symbol: 'MIRAE_ELSS',
    name: 'Mirae Asset ELSS Tax Saver Fund',
    type: 'ELSS',
    source: 'popular',
  },
];

const BROKER_PRESETS = ['Zerodha', 'Groww', 'Coin', 'Kuvera', 'Direct'];

export default function AddInvestment() {
  const [activeTab, setActiveTab] = useState<'manual' | 'csv'>('manual');

  // Search & asset selection
  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<AssetSearchResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [showDropdown, setShowDropdown] = useState(false);
  const [showManualDetails, setShowManualDetails] = useState(false);

  // Asset fields
  const [type, setType] = useState('STOCKS');
  const [name, setName] = useState('');
  const [symbol, setSymbol] = useState('');
  const [units, setUnits] = useState('10');
  const [buyPrice, setBuyPrice] = useState('');
  const [purchaseDate, setPurchaseDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [broker, setBroker] = useState('');
  const [notes, setNotes] = useState('');

  // Live price & submit
  const [livePrice, setLivePrice] = useState<number | null>(null);
  const [liveSource, setLiveSource] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  // CSV Import state
  const [csvRows, setCsvRows] = useState<ParsedInvestmentRow[]>([]);
  const [parsingCsv, setParsingCsv] = useState(false);
  const [importingCsv, setImportingCsv] = useState(false);

  const navigate = useNavigate();

  // Debounced 3-char autocomplete search
  useEffect(() => {
    const trimmed = searchQuery.trim();
    if (trimmed.length < 3) {
      setSuggestions([]);
      setSearching(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setSearching(true);
      marketAPI
        .searchAssets(trimmed)
        .then(({ data }) => {
          setSuggestions(data);
        })
        .catch(() => {
          setSuggestions([]);
        })
        .finally(() => {
          setSearching(false);
        });
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchQuery]);

  const fetchLivePrice = async (sym: string, autoFillBuyPrice: boolean) => {
    if (!sym.trim()) return;
    try {
      const { data } = await marketAPI.getPrice(sym.trim());
      setLivePrice(data.price);
      setLiveSource(data.source);
      if (autoFillBuyPrice) {
        setBuyPrice(String(data.price));
      }
    } catch {
      setLivePrice(null);
      setLiveSource(null);
    }
  };

  const selectAsset = (asset: AssetSearchResult) => {
    setSymbol(asset.symbol);
    setName(asset.name);
    setType(asset.type);
    setSearchQuery(`${asset.name} (${asset.symbol})`);
    setShowDropdown(false);
    setShowManualDetails(false);
    void fetchLivePrice(asset.symbol, !buyPrice);
  };

  const selectCustomAsset = () => {
    const raw = searchQuery.trim();
    if (!raw) return;
    const guessedSymbol = raw.toUpperCase().replace(/\s+/g, '_').slice(0, 20);
    setSymbol(guessedSymbol);
    setName(raw);
    setShowDropdown(false);
    setShowManualDetails(true);
    void fetchLivePrice(guessedSymbol, !buyPrice);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const finalSymbol = (symbol || searchQuery).trim().toUpperCase();
    const finalName = (name || searchQuery).trim();
    if (!finalSymbol || !finalName) {
      toast.error('Please select or enter an asset');
      return;
    }
    setSaving(true);
    try {
      await portfolioAPI.addInvestment({
        type,
        name: finalName,
        symbol: finalSymbol,
        units: Number(units),
        buyPrice: Number(buyPrice),
        purchaseDate,
        broker: broker.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      toast.success('Investment added to portfolio');
      void navigate('/dashboard');
    } catch {
      toast.error('Failed to add investment');
    } finally {
      setSaving(false);
    }
  };

  const handleCsvUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1024 * 1024) {
      toast.error('CSV file must be 1 MB or smaller');
      return;
    }
    setParsingCsv(true);
    try {
      const { data } = await aiAPI.parseCsv(file);
      const parsed = data.rows || [];
      setCsvRows(parsed);
      toast.success(`Parsed ${parsed.length} row(s) from ${file.name}`);
    } catch {
      toast.error('Could not parse CSV file');
    } finally {
      setParsingCsv(false);
    }
  };

  const handleBulkImport = async () => {
    if (csvRows.length === 0) return;
    setImportingCsv(true);
    try {
      const payload = csvRows.map((row) => ({
        type: row.type || 'STOCKS',
        name: row.name || row.symbol,
        symbol: row.symbol.toUpperCase(),
        units: Number(row.units) || 1,
        buyPrice: Number(row.buyPrice) || 100,
        purchaseDate,
      }));
      const { data } = await portfolioAPI.bulkAdd(payload);
      toast.success(`Imported ${data.imported} holdings`);
      void navigate('/dashboard');
    } catch {
      toast.error('Bulk CSV import failed');
    } finally {
      setImportingCsv(false);
    }
  };

  // Live investment preview calculations
  const numUnits = Number(units) || 0;
  const numBuy = Number(buyPrice) || 0;
  const totalCost = numUnits * numBuy;
  const effectiveCurrent = livePrice ?? numBuy;
  const estValue = numUnits * effectiveCurrent;
  const estPnl = estValue - totalCost;
  const estPct = totalCost > 0 ? (estPnl / totalCost) * 100 : 0;

  return (
    <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">Add Investment</h1>
            <p className="mt-1 text-sm text-slate-500">
              Search Indian stocks, mutual funds, ETFs, ELSS, NPS, or import a CSV.
            </p>
          </div>
          <div className="inline-flex rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setActiveTab('manual')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'manual'
                  ? 'bg-white text-indigo-600 shadow-sm dark:bg-slate-900 dark:text-indigo-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              Add Asset
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('csv')}
              className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                activeTab === 'csv'
                  ? 'bg-white text-indigo-600 shadow-sm dark:bg-slate-900 dark:text-indigo-400'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-300'
              }`}
            >
              <FileSpreadsheet className="h-3.5 w-3.5" />
              CSV Import
            </button>
          </div>
        </div>

        {activeTab === 'manual' ? (
          <form onSubmit={(e) => void handleSubmit(e)} className="mt-6 space-y-5">
            {/* Popular quick-pick chips */}
            <div>
              <div className="mb-2 flex items-center gap-1.5 text-xs font-medium text-slate-500">
                <Sparkles className="h-3.5 w-3.5 text-indigo-500" />
                <span>Popular Indian Assets</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {POPULAR_ASSETS.map((item) => (
                  <button
                    key={item.symbol}
                    type="button"
                    onClick={() => selectAsset(item)}
                    className={`rounded-full border px-2.5 py-1 text-xs font-medium transition ${
                      symbol === item.symbol
                        ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300'
                        : 'border-slate-200 bg-slate-50 text-slate-700 hover:border-indigo-300 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300'
                    }`}
                  >
                    {item.symbol}
                  </button>
                ))}
              </div>
            </div>

            {/* Unified Smart Search Box */}
            <div className="relative">
              <label htmlFor="asset-search" className="mb-1 block text-sm font-medium">
                Search Stock, Mutual Fund, ETF or Symbol
              </label>
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  id="asset-search"
                  type="text"
                  required={!symbol}
                  value={searchQuery}
                  onFocus={() => setShowDropdown(true)}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setShowDropdown(true);
                  }}
                  placeholder="Type 3+ chars (e.g. HDFC, Nifty, Parag, TCS)..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800"
                />
              </div>

              {showDropdown && searchQuery.trim().length >= 3 && (
                <div className="absolute z-20 mt-1 max-h-64 w-full overflow-y-auto rounded-xl border border-slate-200 bg-white shadow-lg dark:border-slate-700 dark:bg-slate-900">
                  {searching && (
                    <div className="px-3 py-2 text-xs text-slate-500">
                      Searching Indian markets...
                    </div>
                  )}
                  {!searching &&
                    suggestions.map((item) => (
                      <button
                        key={item.symbol}
                        type="button"
                        onClick={() => selectAsset(item)}
                        className="flex w-full items-center justify-between px-3 py-2 text-left text-sm hover:bg-indigo-50 dark:hover:bg-slate-800"
                      >
                        <div>
                          <div className="font-medium text-slate-900 dark:text-white">
                            {item.name}
                          </div>
                          <div className="text-xs text-slate-500">{item.symbol}</div>
                        </div>
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {item.type}
                        </span>
                      </button>
                    ))}
                  <button
                    type="button"
                    onClick={selectCustomAsset}
                    className="flex w-full items-center justify-between border-t border-slate-100 px-3 py-2 text-left text-xs font-medium text-indigo-600 hover:bg-indigo-50 dark:border-slate-800 dark:text-indigo-400 dark:hover:bg-slate-800"
                  >
                    <span>Use custom asset: &quot;{searchQuery.trim()}&quot;</span>
                    <span>Manual</span>
                  </button>
                </div>
              )}

              {/* Selected asset pill + collapsible manual override */}
              {(symbol || name) && (
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200/70 bg-indigo-50/50 px-3 py-2 text-xs dark:border-indigo-900/60 dark:bg-indigo-950/30">
                  <div className="flex items-center gap-2 text-slate-700 dark:text-slate-200">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span className="font-semibold">{symbol}</span>
                    <span className="text-slate-500">· {name}</span>
                    <span className="rounded bg-white px-1.5 py-0.5 text-[10px] font-semibold text-indigo-600 dark:bg-slate-900 dark:text-indigo-400">
                      {type}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowManualDetails((prev) => !prev)}
                    className="inline-flex items-center gap-1 font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                  >
                    {showManualDetails ? (
                      <>
                        Hide details <ChevronUp className="h-3.5 w-3.5" />
                      </>
                    ) : (
                      <>
                        Edit Symbol / Name <ChevronDown className="h-3.5 w-3.5" />
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {showManualDetails && (
              <div className="grid gap-4 rounded-xl border border-slate-200 bg-slate-50/60 p-3.5 sm:grid-cols-3 dark:border-slate-800 dark:bg-slate-800/40">
                <div>
                  <label htmlFor="investment-type" className="mb-1 block text-xs font-medium">
                    Asset Type
                  </label>
                  <select
                    id="investment-type"
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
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
                  <label htmlFor="investment-symbol" className="mb-1 block text-xs font-medium">
                    Ticker / Symbol
                  </label>
                  <input
                    id="investment-symbol"
                    type="text"
                    required
                    value={symbol}
                    onChange={(e) => setSymbol(e.target.value)}
                    onBlur={() => void fetchLivePrice(symbol, !buyPrice)}
                    placeholder="HDFCBANK.NS"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
                <div>
                  <label htmlFor="investment-name" className="mb-1 block text-xs font-medium">
                    Asset Name
                  </label>
                  <input
                    id="investment-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="HDFC Bank Ltd"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900"
                  />
                </div>
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label htmlFor="investment-units" className="mb-1 block text-sm font-medium">
                  Units
                </label>
                <input
                  id="investment-units"
                  type="number"
                  step="0.0001"
                  min="0.0001"
                  required
                  value={units}
                  onChange={(e) => setUnits(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label htmlFor="investment-buy-price" className="text-sm font-medium">
                    Buy Price (₹)
                  </label>
                  {livePrice !== null && (
                    <button
                      type="button"
                      onClick={() => setBuyPrice(String(livePrice))}
                      className="text-[11px] font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
                    >
                      Use Live: ₹{livePrice}
                    </button>
                  )}
                </div>
                <input
                  id="investment-buy-price"
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={buyPrice}
                  onChange={(e) => setBuyPrice(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
                {livePrice !== null && liveSource && (
                  <p className="mt-1 text-[11px] text-emerald-600">
                    Live ({liveSource}): ₹{livePrice}
                  </p>
                )}
              </div>
              <div>
                <label
                  htmlFor="investment-purchase-date"
                  className="mb-1 block text-sm font-medium"
                >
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

            {/* Optional Broker & Notes */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="investment-broker" className="mb-1 block text-sm font-medium">
                  Broker / Platform <span className="text-xs text-slate-400">(optional)</span>
                </label>
                <input
                  id="investment-broker"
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
                      className="rounded-full border border-slate-200 px-2 py-0.5 text-[11px] text-slate-600 hover:border-indigo-400 hover:text-indigo-600 dark:border-slate-700 dark:text-slate-300"
                    >
                      {b}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="investment-notes" className="mb-1 block text-sm font-medium">
                  Notes / Tag <span className="text-xs text-slate-400">(optional)</span>
                </label>
                <input
                  id="investment-notes"
                  type="text"
                  maxLength={250}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g. Monthly SIP, Core retirement..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800"
                />
              </div>
            </div>

            {/* Live Investment Preview */}
            {totalCost > 0 && (
              <div className="grid grid-cols-3 gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-center dark:border-slate-800 dark:bg-slate-800/50">
                <div>
                  <div className="text-xs text-slate-500">Total Cost</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    ₹{totalCost.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Current Value</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white">
                    ₹{estValue.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
                  </div>
                </div>
                <div>
                  <div className="text-xs text-slate-500">Est. Unrealized P&amp;L</div>
                  <div
                    className={`text-sm font-bold ${estPnl >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}
                  >
                    {estPnl >= 0 ? '+' : ''}₹
                    {estPnl.toLocaleString('en-IN', { maximumFractionDigits: 0 })} (
                    {estPct.toFixed(1)}%)
                  </div>
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {saving ? 'Adding...' : 'Add to Portfolio'}
            </button>
          </form>
        ) : (
          <div className="mt-6 space-y-4">
            <div className="rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-6 text-center dark:border-slate-700 dark:bg-slate-800/40">
              <Upload className="mx-auto h-8 w-8 text-indigo-500" />
              <p className="mt-2 text-sm font-medium text-slate-900 dark:text-white">
                Upload Broker CSV (Zerodha, Groww, CAMS/KFintech)
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Max 1 MB · Columns: symbol, name, type, units, buyPrice
              </p>
              <label
                htmlFor="csv-upload-input"
                className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                {parsingCsv ? 'Parsing CSV...' : 'Choose CSV File'}
              </label>
              <input
                id="csv-upload-input"
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => void handleCsvUpload(e)}
                className="hidden"
              />
            </div>

            {csvRows.length > 0 && (
              <div className="space-y-3">
                <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-200 dark:border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-slate-500 dark:bg-slate-800">
                      <tr>
                        <th className="px-3 py-2">Symbol</th>
                        <th className="px-3 py-2">Name</th>
                        <th className="px-3 py-2">Type</th>
                        <th className="px-3 py-2 text-right">Units</th>
                        <th className="px-3 py-2 text-right">Buy Price</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {csvRows.map((row, idx) => (
                        <tr key={`${row.symbol}-${idx}`}>
                          <td className="px-3 py-2 font-medium">{row.symbol}</td>
                          <td className="px-3 py-2">{row.name}</td>
                          <td className="px-3 py-2">{row.type}</td>
                          <td className="px-3 py-2 text-right">{row.units}</td>
                          <td className="px-3 py-2 text-right">₹{row.buyPrice}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <button
                  type="button"
                  disabled={importingCsv}
                  onClick={() => void handleBulkImport()}
                  className="w-full rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
                >
                  {importingCsv ? 'Importing...' : `Import ${csvRows.length} Holdings`}
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </main>
  );
}
