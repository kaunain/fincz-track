import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import Dashboard from './Dashboard';

const { mockGetPortfolio, mockGetNetWorth, mockSyncPrices, mockDeleteInvestment } = vi.hoisted(
  () => ({
    mockGetPortfolio: vi.fn(),
    mockGetNetWorth: vi.fn(),
    mockSyncPrices: vi.fn(),
    mockDeleteInvestment: vi.fn(),
  })
);

vi.mock('../utils/api', () => ({
  portfolioAPI: {
    getPortfolio: mockGetPortfolio,
    getNetWorth: mockGetNetWorth,
    syncPrices: mockSyncPrices,
    deleteInvestment: mockDeleteInvestment,
    updateInvestment: vi.fn().mockResolvedValue({ data: {} }),
  },
}));

vi.mock('../components/AiCopilotPanel', () => ({
  default: () => <div data-testid="ai-copilot">AI Copilot</div>,
}));

vi.mock('recharts', () => ({
  ResponsiveContainer: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  PieChart: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Pie: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
  Cell: () => <div />,
  Tooltip: () => <div />,
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe('Dashboard', () => {
  const holdings = [
    {
      id: 1,
      type: 'STOCKS',
      name: 'HDFC Bank Ltd',
      symbol: 'HDFCBANK.NS',
      units: 10,
      buyPrice: 1500,
      currentPrice: 1750,
      totalInvestment: 15000,
      currentValue: 17500,
      profitLoss: 2500,
      returnPercent: 16.67,
      purchaseDate: '2026-01-10',
      broker: 'Zerodha',
      notes: 'Core banking',
    },
    {
      id: 2,
      type: 'ETF',
      name: 'Nifty 50 BeES',
      symbol: 'NIFTYBEES.NS',
      units: 20,
      buyPrice: 250,
      currentPrice: 270,
      totalInvestment: 5000,
      currentValue: 5400,
      profitLoss: 400,
      returnPercent: 8.0,
      purchaseDate: '2026-02-01',
      broker: 'Groww',
      notes: '',
    },
  ];

  const netWorth = {
    totalInvestment: 20000,
    currentValue: 22900,
    totalProfitLoss: 2900,
    returnPercent: 14.5,
    allocationByType: { STOCKS: 17500, ETF: 5400 },
  };

  beforeEach(() => {
    vi.clearAllMocks();
    mockGetPortfolio.mockResolvedValue({ data: { content: holdings } });
    mockGetNetWorth.mockResolvedValue({ data: netWorth });
    mockSyncPrices.mockResolvedValue({ data: { updated: 2 } });
    mockDeleteInvestment.mockResolvedValue({ data: {} });
  });

  it('loads holdings, filters by search and type, sorts, and opens edit modal', async () => {
    render(
      <MemoryRouter>
        <Dashboard />
      </MemoryRouter>
    );

    expect(await screen.findByText('HDFC Bank Ltd')).toBeInTheDocument();
    expect(screen.getByText('Nifty 50 BeES')).toBeInTheDocument();
    expect(screen.getByText('Zerodha')).toBeInTheDocument();

    // Filter by ETF chip
    fireEvent.click(screen.getByRole('button', { name: 'ETF' }));
    expect(screen.queryByText('HDFC Bank Ltd')).not.toBeInTheDocument();
    expect(screen.getByText('Nifty 50 BeES')).toBeInTheDocument();

    // Reset filter and search by broker
    fireEvent.click(screen.getByRole('button', { name: 'ALL' }));
    fireEvent.change(screen.getByPlaceholderText(/Search/i), { target: { value: 'Zerodha' } });
    expect(screen.getByText('HDFC Bank Ltd')).toBeInTheDocument();
    expect(screen.queryByText('Nifty 50 BeES')).not.toBeInTheDocument();

    // Clear search and test sort + sync + delete + edit modal
    fireEvent.change(screen.getByPlaceholderText(/Search/i), { target: { value: '' } });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'pnl-desc' } });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'return-desc' } });
    fireEvent.change(screen.getByRole('combobox'), { target: { value: 'name-asc' } });

    fireEvent.click(screen.getByRole('button', { name: /Sync Prices/i }));
    await waitFor(() => {
      expect(mockSyncPrices).toHaveBeenCalled();
    });

    const editButton = screen.getByRole('button', { name: 'Edit HDFCBANK.NS' });
    fireEvent.click(editButton);
    expect(screen.getByText('Edit Holding')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    const deleteButtons = screen.getAllByRole('button', { name: /Delete/i });
    if (deleteButtons[0]) {
      fireEvent.click(deleteButtons[0]);
      await waitFor(() => {
        expect(mockDeleteInvestment).toHaveBeenCalled();
      });
    }
  });
});
