import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi, beforeEach } from 'vitest';
import EditInvestmentModal from './EditInvestmentModal';

const { mockUpdateInvestment } = vi.hoisted(() => ({
  mockUpdateInvestment: vi.fn().mockResolvedValue({ data: {} }),
}));

vi.mock('../utils/api', () => ({
  portfolioAPI: {
    updateInvestment: mockUpdateInvestment,
  },
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe('EditInvestmentModal', () => {
  const sample = {
    id: 42,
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
    purchaseDate: '2026-01-15',
    broker: 'Zerodha',
    notes: 'Core holding',
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders holding details and submits updated values', async () => {
    const onClose = vi.fn();
    const onSaved = vi.fn();

    render(<EditInvestmentModal investment={sample} onClose={onClose} onSaved={onSaved} />);

    expect(screen.getByText('Edit Holding')).toBeInTheDocument();
    expect(screen.getByText('HDFC Bank Ltd (HDFCBANK.NS)')).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText('Units'), { target: { value: '15' } });
    fireEvent.click(screen.getByRole('button', { name: 'Groww' }));
    fireEvent.click(screen.getByRole('button', { name: 'Save Changes' }));

    await waitFor(() => {
      expect(mockUpdateInvestment).toHaveBeenCalledWith(
        42,
        expect.objectContaining({
          units: 15,
          broker: 'Groww',
          symbol: 'HDFCBANK.NS',
        })
      );
      expect(onSaved).toHaveBeenCalled();
      expect(onClose).toHaveBeenCalled();
    });
  });
});
