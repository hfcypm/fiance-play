export interface VarietyInfo {
  thscode: string;
  code: string;
  name: string;
  exchange: string;
  plate: string;
  last: number;
  changePct: number;
  raw?: unknown;
}

export interface ContractInfo {
  thscode: string;
  ticker: string;
  name: string;
  variety: string;
  exchange: string;
  last: number;
  changePct: number;
  volume: number;
  openInterest: number;
  expireDate: string;
  varietyName?: string;
  listDate?: string;
  lastTradeDate?: string;
  lastDeliveryDate?: string;
  strikePrice?: number | null;
  underlyingCode?: string;
  optionType?: string;
  contractMultiplier?: number | null;
  marginRate?: number | null;
  transactionFee?: number | null;
  raw?: unknown;
}

export interface PositionRow {
  date: string;
  thscode: string;
  name: string;
  rank: number;
  member: string;
  buy: number;
  buyChange: number;
  sell: number;
  sellChange: number;
  net: number;
  raw?: unknown;
}

export interface BasisPoint {
  time: number;
  basis: number;
  basisPct: number;
  futuresPrice: number;
  spotPrice: number;
  raw?: unknown;
}

export interface WRRow {
  date: string;
  thscode: string;
  name: string;
  receipt: number;
  change: number;
  raw?: unknown;
}

export interface SessionTimeline {
  thscode: string;
  name: string;
  sessions: { label: string; start: string; end: string; kind: string }[];
}

export interface CompanyPositionRow {
  date: string;
  thscode: string;
  varietyCode: string;
  companyName: string;
  volume: number;
  volumeChange: number;
  longPosition: number;
  longPositionChange: number;
  shortPosition: number;
  shortPositionChange: number;
  netPosition: number;
  netPositionChange: number;
  dayProfit: number | null;
  yearProfit: number | null;
  weekWinRate: number | null;
  maxFunds: number | null;
  yearProfitDays: number | null;
  raw?: unknown;
}

export interface ContractHistoryData {
  startDate: string;
  endDate: string;
  positions: CompanyPositionRow[];
  averages: { date: string; longAvg: number | null; shortAvg: number | null }[];
}

export interface F10Indicator {
  indicatorId: string;
  observations: { date: string; value: number | null }[];
}
