import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import AddInvestment from './AddInvestment';

const {
  mockNavigate,
  mockSearchAssets,
  mockGetPrice,
  mockAddInvestment,
  mockParseCsv,
  mockBulkAdd,
} = vi.hoisted(() => ({
  mockNavigate: vi.fn(),
  mockSearchAssets: vi.fn(),
  mockGetPrice: vi.fn(),
  mockAddInvestment: vi.fn(),
  mockParseCsv: vi.fn(),
  mockBulkAdd: vi.fn(),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('../utils/api', () => ({
  marketAPI: {
    searchAssets: mockSearchAssets,
    getPrice: mockGetPrice,
  },
  portfolioAPI: {
    addInvestment: mockAddInvestment,
    bulkAdd: mockBulkAdd,
  },
  aiAPI: {
    parseCsv: mockParseCsv,
  },
}));

vi.mock('sonner', () => ({
  toast: {
    success: vi.fn(),
    error: vi.fn(),
  },
}));

describe('AddInvestment', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockSearchAssets.mockResolvedValue({
      data: [
        { symbol: 'TCS.NS', name: 'Tata Consultancy Services', type: 'STOCKS', source: 'catalog' },
      ],
    });
    mockGetPrice.mockResolvedValue({
      data: { symbol: 'TCS.NS', price: 3950, source: 'NSE' },
    });
    mockAddInvestment.mockResolvedValue({ data: { id: 101 } });
    mockParseCsv.mockResolvedValue({
      data: {
        rows: [{ symbol: 'ITC.NS', name: 'ITC Ltd', type: 'STOCKS', units: 10, buyPrice: 450 }],
      },
    });
    mockBulkAdd.mockResolvedValue({ data: { imported: 1 } });
  });

  it('selects popular asset chip, fetches live price, and submits holding', async () => {
    render(
      <MemoryRouter>
        <AddInvestment />
      </MemoryRouter>
    );

    fireEvent.click(screen.getByRole('button', { name: 'HDFCBANK.NS' }));

    await waitFor(() => {
      expect(mockGetPrice).toHaveBeenCalledWith('HDFCBANK.NS');
    });

    fireEvent.click(screen.getByRole('button', { name: 'Zerodha' }));
    fireEvent.change(screen.getByLabelText(/Notes/i), { target: { value: 'Long term' } });
    fireEvent.click(screen.getByRole('button', { name: 'Add to Portfolio' }));

    await waitFor(() => {
      expect(mockAddInvestment).toHaveBeenCalledWith(
        expect.objectContaining({
          symbol: 'HDFCBANK.NS',
          name: 'HDFC Bank Ltd',
          type: 'STOCKS',
          broker: 'Zerodha',
          notes: 'Long term',
        })
      );
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });
  });

  it('searches assets after typing 3+ characters and switches to CSV tab', async () => {
    render(
      <MemoryRouter>
        <AddInvestment />
      </MemoryRouter>
    );

    const searchInput = screen.getByLabelText(/Search Stock, Mutual Fund, ETF or Symbol/i);
    fireEvent.focus(searchInput);
    fireEvent.change(searchInput, { target: { value: 'TCS' } });

    await waitFor(() => {
      expect(mockSearchAssets).toHaveBeenCalledWith('TCS');
    });

    const suggestion = await screen.findByText('Tata Consultancy Services');
    fireEvent.click(suggestion);

    expect(screen.getByRole('button', { name: /Edit Symbol \/ Name/i })).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /CSV Import/i }));
    expect(screen.getByText(/Upload Broker CSV/i)).toBeInTheDocument();

    const csvFile = new File(
      ['symbol,name,type,units,buyPrice\nITC.NS,ITC Ltd,STOCKS,10,450'],
      'holdings.csv',
      {
        type: 'text/csv',
      }
    );
    const fileInput = document.querySelector('#csv-upload-input') as HTMLInputElement;
    fireEvent.change(fileInput, { target: { files: [csvFile] } });

    await waitFor(() => {
      expect(mockParseCsv).toHaveBeenCalledWith(csvFile);
    });

    const importBtn = await screen.findByRole('button', { name: /Import 1 Holdings/i });
    fireEvent.click(importBtn);

    await waitFor(() => {
      expect(mockBulkAdd).toHaveBeenCalled();
      expect(mockNavigate).toHaveBeenCalledWith('/dashboard');
    });
  });

  it('supports custom asset selection and toggling manual details', async () => {
    render(
      <MemoryRouter>
        <AddInvestment />
      </MemoryRouter>
    );

    const searchInput = screen.getByLabelText(/Search Stock, Mutual Fund, ETF or Symbol/i);
    fireEvent.focus(searchInput);
    fireEvent.change(searchInput, { target: { value: 'MYCUSTOM' } });

    const customBtn = await screen.findByRole('button', { name: /Use custom asset/i });
    fireEvent.click(customBtn);

    const hideBtn = screen.getByRole('button', { name: /Hide details/i });
    expect(hideBtn).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText(/Buy Price/i), { target: { value: '500' } });
    fireEvent.click(hideBtn);
    expect(screen.getByRole('button', { name: /Edit Symbol \/ Name/i })).toBeInTheDocument();
  });
});
