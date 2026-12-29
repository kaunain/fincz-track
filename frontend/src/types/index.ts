export interface AuthResponse {
  token: string | null;
  email: string;
  name: string;
  mfaRequired: boolean;
  tempToken: string | null;
}

export interface UserProfile {
  id: number;
  email: string;
  role?: 'ROLE_DEMO' | 'ROLE_USER' | 'ROLE_ADMIN' | string;
  firstName?: string;
  lastName?: string;
  phone?: string;
  age?: number;
  occupation?: string;
  financialGoals?: string;
  address?: string;
  city?: string;
  currency: string;
  mfaEnabled: boolean;
  avatarUrl?: string;
}

export type InvestmentType = 'STOCKS' | 'MUTUAL_FUNDS' | 'ETF' | 'ELSS' | 'NPS' | 'BONDS';

export interface Investment {
  id: number;
  type: InvestmentType | string;
  name: string;
  symbol: string;
  units: number;
  buyPrice: number;
  currentPrice: number;
  totalInvestment: number;
  currentValue: number;
  profitLoss: number;
  returnPercent: number;
  purchaseDate: string;
  broker?: string;
  notes?: string;
}

export interface AddInvestmentPayload {
  type: string;
  name: string;
  symbol: string;
  units: number;
  buyPrice: number;
  currentPrice?: number;
  purchaseDate: string;
  broker?: string;
  notes?: string;
}

export interface AssetSearchResult {
  symbol: string;
  name: string;
  type: InvestmentType | string;
  source: string;
}

export interface NetWorthResponse {
  totalInvestment: number;
  currentValue: number;
  totalProfitLoss: number;
  returnPercent: number;
  holdingsCount: number;
  allocationByType: Record<string, number>;
}

export interface AnalyticsResponse {
  cagrPerAsset: Record<string, number>;
  concentrationRisk: Record<string, number>;
  section80cInvested: number;
  section80ccdInvested: number;
  lastCalculated: string;
}

export interface ProjectionResponse {
  currentValue: number;
  projectedValue: number;
  assumedCagrPercent: number;
  years: number;
}

export interface AiCopilotResponse {
  summary: string;
  recommendations: string[];
  mode: string;
  estimatedPromptTokens: number;
  guardrailTriggered: boolean;
}

export interface ParsedInvestmentRow {
  type: string;
  name: string;
  symbol: string;
  units: number;
  buyPrice: number;
  purchaseDate: string;
  confidence: number;
}

export interface SmartCsvParseResponse {
  rows: ParsedInvestmentRow[];
  detectedColumns: string[];
  parserMode: string;
  warnings: string[];
}

export interface StockPriceResponse {
  symbol: string;
  price: number;
  changePercent: number;
  source: string;
  updatedAt: string;
}

export interface SecurityAuditLogEntry {
  id: number;
  userEmail: string;
  eventType: string;
  details: string;
  createdAt: string;
}

export interface AdminStatsResponse {
  usersCount: number;
  holdingsCount: number;
  cachedSymbolsCount: number;
  sandboxAutoResetEnabled: boolean;
  timestamp: string;
}
