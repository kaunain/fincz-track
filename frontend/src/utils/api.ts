import axios from 'axios';
import type {
  AddInvestmentPayload,
  AdminStatsResponse,
  AiCopilotResponse,
  AnalyticsResponse,
  AssetSearchResult,
  AuthResponse,
  Investment,
  NetWorthResponse,
  ProjectionResponse,
  SecurityAuditLogEntry,
  SmartCsvParseResponse,
  StockPriceResponse,
  UserProfile,
} from '../types';

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api';

const apiClient = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,
});

apiClient.interceptors.request.use((config) => {
  const token = localStorage.getItem('auth_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

apiClient.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error.response?.status;
    if (status === 401 && !error.config?.url?.includes('/auth/')) {
      localStorage.removeItem('auth_token');
      window.location.href = '/login';
    }
    if (status === 429 && !error.response?.data?.message) {
      const retryAfter = error.response?.headers?.['retry-after'];
      error.response.data = {
        message: retryAfter
          ? `Rate limit exceeded. Please wait ${retryAfter}s before retrying.`
          : 'Too many requests. Please slow down and try again shortly.',
      };
    }
    return Promise.reject(error);
  }
);

export const authAPI = {
  signup: (name: string, email: string, password: string) =>
    apiClient.post<{ message: string }>('/auth/signup', { name, email, password }),
  login: (email: string, password: string) =>
    apiClient.post<AuthResponse>('/auth/login', { email, password }),
  demoLogin: () => apiClient.post<AuthResponse>('/auth/demo'),
  setupMfa: () =>
    apiClient.get<{ secret: string; qrCodeUri: string; recoveryCodes: string[] }>(
      '/auth/mfa/setup'
    ),
  enableMfa: (code: string) => apiClient.post('/auth/mfa/enable', { code }),
  disableMfa: (payload: { password?: string; code?: string }) =>
    apiClient.post('/auth/mfa/disable', payload),
  verifyMfa: (tempToken: string, code: string) =>
    apiClient.post<{ token: string; email: string; deviceToken: string }>('/auth/mfa/verify', {
      tempToken,
      code,
    }),
  changePassword: (currentPassword: string, newPassword: string) =>
    apiClient.put('/auth/change-password', { currentPassword, newPassword }),
  logout: () => apiClient.post<{ message: string }>('/auth/logout'),
};

export const userAPI = {
  getCurrentUser: () => apiClient.get<UserProfile>('/users/me'),
  updateProfile: (data: Partial<UserProfile>) => apiClient.put<UserProfile>('/users/me', data),
  getAuditLogs: () => apiClient.get<SecurityAuditLogEntry[]>('/users/me/audit-logs'),
};

export const adminAPI = {
  getStats: () => apiClient.get<AdminStatsResponse>('/admin/stats'),
  resetSandbox: () => apiClient.post<{ message: string }>('/admin/sandbox/reset'),
};

export const portfolioAPI = {
  getPortfolio: () => apiClient.get<{ content: Investment[] }>('/portfolio?size=100'),
  addInvestment: (data: AddInvestmentPayload) => apiClient.post<Investment>('/portfolio/add', data),
  deleteInvestment: (id: number) => {
    const safeId = Number(id);
    if (!Number.isInteger(safeId) || safeId <= 0) {
      return Promise.reject(new Error('Invalid investment id'));
    }
    return apiClient.delete(`/portfolio/${encodeURIComponent(String(safeId))}`);
  },
  updateInvestment: (id: number, data: AddInvestmentPayload) => {
    const safeId = Number(id);
    if (!Number.isInteger(safeId) || safeId <= 0) {
      return Promise.reject(new Error('Invalid investment id'));
    }
    return apiClient.put<Investment>(`/portfolio/${encodeURIComponent(String(safeId))}`, data);
  },
  bulkAdd: (data: AddInvestmentPayload[]) =>
    apiClient.post<{ imported: number }>('/portfolio/bulk', data),
  syncPrices: () => apiClient.put<{ updated: number }>('/portfolio/prices'),
  getNetWorth: () => apiClient.get<NetWorthResponse>('/portfolio/networth'),
  getAnalyticsSummary: () => apiClient.get<AnalyticsResponse>('/portfolio/analytics/summary'),
  getProjection: (years: number, monthly: number) =>
    apiClient.get<ProjectionResponse>(
      `/portfolio/analytics/projection?years=${years}&monthly=${monthly}`
    ),
  exportMarketRegistry: () =>
    apiClient.get<Blob>('/portfolio/export-market-registry', { responseType: 'blob' }),
};

export const marketAPI = {
  getPrice: (symbol: string) => {
    const cleanSymbol = symbol.trim().replace(/[^A-Za-z0-9._-]/g, '');
    return apiClient.get<StockPriceResponse>('/market/price', { params: { symbol: cleanSymbol } });
  },
  searchAssets: (query: string) =>
    apiClient.get<AssetSearchResult[]>('/market/search', { params: { q: query.trim() } }),
};

export const aiAPI = {
  askCopilot: (question: string) => apiClient.post<AiCopilotResponse>('/ai/copilot', { question }),
  parseCsv: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.post<SmartCsvParseResponse>('/ai/parse-csv', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

export default apiClient;
