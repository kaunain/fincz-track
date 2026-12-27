import axios from 'axios';
import type {
  AddInvestmentPayload,
  AiCopilotResponse,
  AnalyticsResponse,
  AuthResponse,
  Investment,
  NetWorthResponse,
  ProjectionResponse,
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
    if (error.response?.status === 401 && !error.config?.url?.includes('/auth/')) {
      localStorage.removeItem('auth_token');
      window.location.href = '/login';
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
    apiClient.get<{ secret: string; qrCodeUri: string; recoveryCodes: string[] }>('/auth/mfa/setup'),
  enableMfa: (code: string) => apiClient.post('/auth/mfa/enable', { code }),
  disableMfa: () => apiClient.post('/auth/mfa/disable'),
  verifyMfa: (tempToken: string, code: string) =>
    apiClient.post<{ token: string; email: string; deviceToken: string }>('/auth/mfa/verify', { tempToken, code }),
  changePassword: (currentPassword: string, newPassword: string) =>
    apiClient.put('/auth/change-password', { currentPassword, newPassword }),
};

export const userAPI = {
  getCurrentUser: () => apiClient.get<UserProfile>('/users/me'),
  updateProfile: (data: Partial<UserProfile>) => apiClient.put<UserProfile>('/users/me', data),
};

export const portfolioAPI = {
  getPortfolio: () => apiClient.get<{ content: Investment[] }>('/portfolio?size=100'),
  addInvestment: (data: AddInvestmentPayload) => apiClient.post<Investment>('/portfolio/add', data),
  deleteInvestment: (id: number) => apiClient.delete(`/portfolio/${id}`),
  bulkAdd: (data: AddInvestmentPayload[]) => apiClient.post<{ imported: number }>('/portfolio/bulk', data),
  syncPrices: () => apiClient.put<{ updated: number }>('/portfolio/prices'),
  getNetWorth: () => apiClient.get<NetWorthResponse>('/portfolio/networth'),
  getAnalyticsSummary: () => apiClient.get<AnalyticsResponse>('/portfolio/analytics/summary'),
  getProjection: (years: number, monthly: number) =>
    apiClient.get<ProjectionResponse>(`/portfolio/analytics/projection?years=${years}&monthly=${monthly}`),
  exportMarketRegistry: () =>
    apiClient.get<Blob>('/portfolio/export-market-registry', { responseType: 'blob' }),
};

export const marketAPI = {
  getPrice: (symbol: string) => apiClient.get<StockPriceResponse>(`/market/price/${symbol}`),
};

export const aiAPI = {
  askCopilot: (question: string) =>
    apiClient.post<AiCopilotResponse>('/ai/copilot', { question }),
  parseCsv: (file: File) => {
    const formData = new FormData();
    formData.append('file', file);
    return apiClient.post<SmartCsvParseResponse>('/ai/parse-csv', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

export default apiClient;
