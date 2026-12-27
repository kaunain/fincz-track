import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { ArrowUpRight, Plus, RefreshCw, Search, Trash2, TrendingUp, Wallet } from 'lucide-react';
import { toast } from 'sonner';
import AiCopilotPanel from '../components/AiCopilotPanel';
import { portfolioAPI } from '../utils/api';
import type { Investment, NetWorthResponse } from '../types';

const COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#ec4899', '#06b6d4'];

export default function Dashboard() {
  const [holdings, setHoldings] = useState<Investment[]>([]);
  const [netWorth, setNetWorth] = useState<NetWorthResponse | null>(null);
  const [search, setSearch] = useState('');
  const [syncing, setSyncing] = useState(false);

  const loadData = async () => {
    try {
      const [pRes, nwRes] = await Promise.all([portfolioAPI.getPortfolio(), portfolioAPI.getNetWorth()]);
      setHoldings(pRes.data.content || []);
      setNetWorth(nwRes.data);
    } catch {
      toast.error('Failed to load portfolio data');
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  const handleSync = async () => {
    setSyncing(true);
    try {
      const { data } = await portfolioAPI.syncPrices();
      toast.success(`Synced live market prices for ${data.updated} holdings`);
      await loadData();
    } catch {
      toast.error('Price sync failed');
    } finally {
      setSyncing(false);
    }
  };

  const handleDelete = async (id: number) => {
    try {
      await portfolioAPI.deleteInvestment(id);
      toast.success('Holding removed');
      await loadData();
    } catch {
      toast.error('Could not delete holding');
    }
  };

  const filtered = holdings.filter(
    (h) =>
      h.name.toLowerCase().includes(search.toLowerCase()) ||
      h.symbol.toLowerCase().includes(search.toLowerCase()) ||
      h.type.toLowerCase().includes(search.toLowerCase())
  );

  const chartData = Object.entries(netWorth?.allocationByType || {}).map(([name, value]) => ({
    name,
    value: Number(value),
  }));

  return (
    <main className="mx-auto max-w-7xl space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white">Portfolio Overview</h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time net worth, asset allocation & AI-powered insights
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => void handleSync()}
            disabled={syncing}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RefreshCw className={`h-4 w-4 ${syncing ? 'animate-spin' : ''}`} />
            Sync Prices
          </button>
          <Link
            to="/add-investment"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            <Plus className="h-4 w-4" />
            Add Asset
          </Link>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>CURRENT NET WORTH</span>
            <Wallet className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            ₹{(netWorth?.currentValue ?? 0).toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-xs font-medium text-slate-500">TOTAL INVESTED</div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
            ₹{(netWorth?.totalInvestment ?? 0).toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>UNREALIZED P&amp;L</span>
            <TrendingUp className="h-4 w-4 text-emerald-600" />
          </div>
          <p className={`mt-2 text-2xl font-bold ${(netWorth?.totalProfitLoss ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            ₹{(netWorth?.totalProfitLoss ?? 0).toLocaleString()}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between text-xs font-medium text-slate-500">
            <span>OVERALL RETURN</span>
            <ArrowUpRight className="h-4 w-4 text-indigo-600" />
          </div>
          <p className={`mt-2 text-2xl font-bold ${(netWorth?.returnPercent ?? 0) >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
            {netWorth?.returnPercent ?? 0}%
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <AiCopilotPanel />
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-2 text-base font-semibold text-slate-900 dark:text-white">Asset Allocation</h2>
          {chartData.length > 0 ? (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={chartData} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} paddingAngle={3}>
                    {chartData.map((_, idx) => (
                      <Cell key={idx} fill={COLORS[idx % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="py-16 text-center text-sm text-slate-400">No holdings yet</p>
          )}
        </div>
      </div>

      {/* Holdings Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Holdings ({filtered.length})
          </h2>
          <div className="relative w-full sm:w-64">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search symbol or type..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm outline-none focus:border-indigo-500 dark:border-slate-700 dark:bg-slate-800 dark:text-white"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
              <tr>
                <th className="py-3 pr-4">Asset</th>
                <th className="py-3 pr-4">Type</th>
                <th className="py-3 pr-4 text-right">Units</th>
                <th className="py-3 pr-4 text-right">Buy Price</th>
                <th className="py-3 pr-4 text-right">Live Price</th>
                <th className="py-3 pr-4 text-right">Value</th>
                <th className="py-3 pr-4 text-right">Return</th>
                <th className="py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {filtered.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                  <td className="py-3 pr-4">
                    <div className="font-medium text-slate-900 dark:text-white">{item.name}</div>
                    <div className="text-xs text-slate-500">{item.symbol}</div>
                  </td>
                  <td className="py-3 pr-4">
                    <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                      {item.type}
                    </span>
                  </td>
                  <td className="py-3 pr-4 text-right">{item.units}</td>
                  <td className="py-3 pr-4 text-right">₹{item.buyPrice}</td>
                  <td className="py-3 pr-4 text-right">₹{item.currentPrice}</td>
                  <td className="py-3 pr-4 text-right font-medium">₹{item.currentValue.toLocaleString()}</td>
                  <td className={`py-3 pr-4 text-right font-medium ${item.returnPercent >= 0 ? 'text-emerald-600' : 'text-rose-600'}`}>
                    {item.returnPercent}%
                  </td>
                  <td className="py-3 text-right">
                    <button
                      onClick={() => void handleDelete(item.id)}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950"
                      aria-label="Delete"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </main>
  );
}
