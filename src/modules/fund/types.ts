export interface FundProfile {
  thscode: string;
  ticker: string;
  name: string;
  fundType: string;
  establishDate: string;
  custodian: string;
  manager: string;
  companyId: string;
  companyName: string;
  benchmark: string;
  trackingError?: string;
  riskLevel: string;
  dividend: string;
  purchase: string;
  fundScale?: number | null;
  unitNav?: number | null;
  managerList?: import("./types").ManagerBrief[];
  tradeRules?: { title: string; time: string }[];
  rates?: { type: string; condition: string; standard: string; discounted?: string }[];
  raw?: unknown;
}

export interface NavPoint {
  time: number;
  unitNav: number;
  adjNav: number;
  changePct: number;
}

export interface ReturnRow {
  range: string;
  label: string;
  value: number;
  rank: number | null;
  total: number | null;
}

export interface AllocItem {
  name: string;
  value: number;
  change: number | null;
}

export interface HoldingRow {
  thscode: string;
  ticker: string;
  name: string;
  changePct: number;
  weight: number;
  shares: number;
  marketValue: number;
  reportDate: string;
  raw?: unknown;
}

export interface ManagerInfo {
  managerId: string;
  name: string;
  tenure: string;
  tenureDays: number;
  bestReturn: number;
  totalAum: number;
  fundCount: number;
  company: string;
  style: string;
  degree?: string;
  annualReturnPct?: number | null;
  maxReturnPct?: number | null;
  resume?: string;
  photoUrl?: string;
  raw?: unknown;
}

export interface HolderRow {
  holderName: string;
  holderType: string;
  shares: number;
  weight: number;
  reportDate: string;
  raw?: unknown;
}

export interface DivRow {
  date: string;
  type: string;
  value: number;
  registrationDate?: string;
  status?: string;
  raw?: unknown;
}

export interface CompanyInfo {
  companyId: string;
  name: string;
  shortName: string;
  establishDate: string;
  totalFunds: number;
  totalAum: number;
  rank: number;
  raw?: unknown;
}

export interface ManagerBrief {
  managerId: string;
  name: string;
  tenureReturnPct?: number | null;
  tenureDays?: number | null;
}

export interface FinTablePeriod {
  endDate: string;
  report: string;
  items: { name: string; value: number | null }[];
}

export interface BacktestData {
  startDate: string;
  endDate: string;
  strategyReturn: number | null;
  fundReturn: number | null;
  excessReturn: number | null;
  winRate: number | null;
  maxDrawdown: number | null;
  tradeCount: number;
  curve: { time: number; value: number }[];
  trades: { date: string; type: string; price: number; amount: number; shares: number; profit: number | null }[];
}

export interface DiagYearScore {
  year: string;
  scores: { name: string; value: number }[];
  resilience: { label: string; maxDown: number; sharpe: number }[];
}

export interface HolderStructure {
  date: string;
  instPct: number;
  retailPct: number;
  holderCount: number;
  avgShare: number;
}

export interface FundVolatilityRow {
  thscode: string;
  /** 上游最新净值波动 RSI 原值，0~1 比例、四位小数（与历史指标 rsi_pct 相差 100 倍） */
  rsi: number | null;
}

export interface FundReportDateOption {
  label: string;
  startMs: number;
  endMs: number;
  endDate: string;
}
