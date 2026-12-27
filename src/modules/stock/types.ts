export interface Valuation {
  thscode: string;
  ticker: string;
  name: string;
  pe: number | null;
  peTtm: number | null;
  pb: number | null;
  ps: number | null;
  pcf: number | null;
  dividendYield: number | null;
  marketCap: number | null;
  circCap: number | null;
  totalShare: number | null;
  raw?: unknown;
}

export interface FinIndicator {
  report: string;
  name: string;
  value: number | null;
  unit: string;
  yoy: number | null;
}

export interface StatementRow {
  report: string;
  fiscalYear: number;
  fiscalPeriod: string;
  items: { name: string; value: number | null }[];
}

export interface AdjustRow {
  thscode: string;
  date: string;
  type: string;
  factor: number;
  raw?: unknown;
}

export interface StockInstitutionRow {
  startDate: string;
  endDate: string;
  rangeDays: number;
  orgBuy: number;
  orgSell: number;
  orgNet: number;
  orgBuyNum: number;
  orgSellNum: number;
  orgNetRate: number;
  buyDepts: { name: string; id: string }[];
  sellDepts: { name: string; id: string }[];
}

export interface StockSectorMembership {
  thscode: string;
  list: { thscode: string; name: string; type: string }[];
}

export interface StatementGroup {
  thscode: string;
  rows: StatementRow[];
}

export interface CapitalFlowLevel {
  inflow: number | null;
  outflow: number | null;
  net: number | null;
}

export interface CapitalFlowSnapshot {
  time: number | null;
  superLarge: CapitalFlowLevel;
  large: CapitalFlowLevel;
  medium: CapitalFlowLevel;
  small: CapitalFlowLevel;
}
