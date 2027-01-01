import { describe, expect, it, vi, beforeEach } from 'vitest';

const { mockGet, mockPost, mockPut, mockDelete, reqUse, resUse } = vi.hoisted(() => ({
  mockGet: vi.fn().mockResolvedValue({ data: {} }),
  mockPost: vi.fn().mockResolvedValue({ data: {} }),
  mockPut: vi.fn().mockResolvedValue({ data: {} }),
  mockDelete: vi.fn().mockResolvedValue({ data: {} }),
  reqUse: vi.fn(),
  resUse: vi.fn(),
}));

vi.mock('axios', () => ({
  default: {
    create: vi.fn(() => ({
      get: mockGet,
      post: mockPost,
      put: mockPut,
      delete: mockDelete,
      interceptors: {
        request: { use: reqUse },
        response: { use: resUse },
      },
    })),
  },
}));

import { aiAPI, adminAPI, authAPI, marketAPI, portfolioAPI, userAPI } from './api';

const capturedReqInterceptor = reqUse.mock.calls[0]?.[0];
const capturedResErrorInterceptor = resUse.mock.calls[0]?.[1];

describe('API client modules', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('calls auth, user, admin, portfolio, market, and ai endpoints', async () => {
    await authAPI.signup('Test', 'test@fincz.com', 'Pass@1234');
    await authAPI.login('test@fincz.com', 'Pass@1234');
    await authAPI.demoLogin();
    await authAPI.setupMfa();
    await authAPI.enableMfa('123456');
    await authAPI.disableMfa({ code: '123456' });
    await authAPI.verifyMfa('tmp', '123456');
    await authAPI.changePassword('old', 'new');
    await authAPI.logout();

    await userAPI.getCurrentUser();
    await userAPI.updateProfile({ firstName: 'A' });
    await userAPI.getAuditLogs();

    await adminAPI.getStats();
    await adminAPI.resetSandbox();

    await portfolioAPI.getPortfolio();
    await portfolioAPI.addInvestment({
      type: 'STOCKS',
      name: 'TCS',
      symbol: 'TCS.NS',
      units: 1,
      buyPrice: 3500,
      purchaseDate: '2026-01-01',
    });
    await portfolioAPI.deleteInvestment(1);
    await portfolioAPI.updateInvestment(1, {
      type: 'STOCKS',
      name: 'TCS',
      symbol: 'TCS.NS',
      units: 2,
      buyPrice: 3600,
      purchaseDate: '2026-01-01',
      broker: 'Zerodha',
      notes: 'Updated',
    });
    await expect(portfolioAPI.deleteInvestment(0)).rejects.toThrow('Invalid investment id');
    await expect(
      portfolioAPI.updateInvestment(-1, {
        type: 'STOCKS',
        name: 'TCS',
        symbol: 'TCS.NS',
        units: 1,
        buyPrice: 3500,
        purchaseDate: '2026-01-01',
      })
    ).rejects.toThrow('Invalid investment id');
    await portfolioAPI.bulkAdd([]);
    await portfolioAPI.syncPrices();
    await portfolioAPI.getNetWorth();
    await portfolioAPI.getAnalyticsSummary();
    await portfolioAPI.getProjection(5, 10000);
    await portfolioAPI.exportMarketRegistry();

    await marketAPI.getPrice('TCS.NS');
    await marketAPI.searchAssets('hdfc');
    await aiAPI.askCopilot('How is my portfolio?');

    expect(mockPost).toHaveBeenCalledWith('/auth/demo');
    expect(mockPut).toHaveBeenCalledWith(
      '/portfolio/1',
      expect.objectContaining({ broker: 'Zerodha' })
    );
    expect(mockGet).toHaveBeenCalledWith('/users/me/audit-logs');
    expect(mockGet).toHaveBeenCalledWith('/admin/stats');
    expect(mockGet).toHaveBeenCalledWith('/market/price', { params: { symbol: 'TCS.NS' } });
    expect(mockGet).toHaveBeenCalledWith('/market/search', { params: { q: 'hdfc' } });
    expect(mockPost).toHaveBeenCalledWith('/ai/copilot', { question: 'How is my portfolio?' });
  });

  it('configures request and response interceptors', async () => {
    localStorage.setItem('auth_token', 'jwt-abc');
    const cfg = capturedReqInterceptor({ headers: {} });
    expect(cfg.headers.Authorization).toBe('Bearer jwt-abc');

    const rateLimitError = {
      response: { status: 429, headers: { 'retry-after': '30' }, data: {} },
    };
    await expect(capturedResErrorInterceptor(rateLimitError)).rejects.toBe(rateLimitError);
    expect(rateLimitError.response.data).toEqual({
      message: 'Rate limit exceeded. Please wait 30s before retrying.',
    });
  });
});
