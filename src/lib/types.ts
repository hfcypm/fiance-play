// 视图模型：组件只依赖这些类型，真实 API 与演示数据都归一化到该结构

export interface Quote {
  thscode: string;
  ticker: string;
  name: string;
  last: number;
  change: number;
  changePct: number;
  open: number;
  high: number;
  low: number;
  prevClose: number;
  volume: number;
  amount: number;
  turnover: number;
  amplitude: number;
  pe: number | null;
  pb: number | null;
  marketCap: number | null;
  circCap: number | null;
  limitUp: number | null;
  limitDown: number | null;
  high52w: number | null;
  low52w: number | null;
  raw?: unknown;
}

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  amount: number;
}

export interface FlowPoint {
  time: number;
  price: number;
  main: number;
  mainPct: number;
  superLarge: number;
  large: number;
  medium: number;
  small: number;
}

export interface PoolRow {
  thscode: string;
  ticker: string;
  name: string;
  last: number;
  changePct: number;
  limitTime: string;
  continueDays: number;
  continueText: string;
  sealMoney: number;
  openTimes: number;
  turnover: number;
  amount: number;
  industry?: string;
  raw?: unknown;
}

export interface LimitStats {
  date: string;
  limitUpCount: number;
  openCount: number;
  touchedCount: number;
  sealRate: number;
  levels: { level: string; count: number }[];
  exactBoards: { boards: number; count: number }[];
}

export interface DragonTigerRow {
  thscode: string;
  ticker: string;
  name: string;
  tradeDate: string;
  changePct: number;
  netBuy: number;
  buy: number;
  sell: number;
  amount: number;
  turnover: number;
  limitReason: string;
  rangeDays: number;
  orgBuyNum: number;
  orgSellNum: number;
  hotRank: number;
  boardType: string;
}

export interface HotRow {
  thscode: string;
  ticker: string;
  name: string;
  rank: number;
  heat: string;
  rankTrend: "up" | "down" | "flat" | "unknown";
  changePct: number;
  last: number;
}

export interface AbnormalRow {
  thscode: string;
  ticker: string;
  name: string;
  startTime: string;
  monitorType: number;
  monitorLabel: string;
  reason: string;
  changePct: number;
  last: number;
}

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

export interface IndexInfo {
  thscode: string;
  ticker: string;
  name: string;
  tag: string;
  last: number;
  change: number;
  changePct: number;
  volume: number;
  amount: number;
  raw?: unknown;
}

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
  raw?: unknown;
}

export interface OfferingRow {
  thscode: string;
  ticker: string;
  name: string;
  fundType: string;
  raiseTarget: string;
  startDate: string;
  endDate: string;
  manager: string;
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
  raw?: unknown;
}

export interface TickPoint {
  time: number;
  price: number;
  avgPrice: number;
  volume: number;
  openInterest: number;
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

export interface NewsItem {
  id: string;
  title: string;
  summary: string;
  source: string;
  time: number;
  tag: string;
  url?: string;
  isFlash: boolean;
}

export interface NoticeRow {
  seq: string;
  title: string;
  date: string;
  time: string;
  type: string;
  url: string;
}

export interface TopicRow {
  id: string;
  title: string;
  summary: string;
  source: string;
  time: number;
  heat: number;
  url: string;
}

export interface AnomalyItem {
  thscode: string;
  name: string;
  tagName: string;
  analysis: string;
  time: string;
}

export interface EventRow {
  id: string;
  name: string;
  summary: string;
  time: string;
  grading: string;
  url: string;
  industries: string[];
  concepts: string[];
}

export interface Article {
  title: string;
  author: string;
  summary: string;
  content: string;
  source: string;
  publishTime: number;
  isFlash: boolean;
}

export interface HkIpoRow {
  issueCode: string;
  ticker: string;
  name: string;
  status: string;
  statusText: string;
  priceLow: number;
  priceHigh: number;
  lots: number;
  listingDate: string;
  subscribeEnd: string;
  raw?: unknown;
}

export interface CalendarDay {
  date: string;
  isTrading: boolean;
  session: string;
  note: string;
}

export interface SessionTimeline {
  thscode: string;
  name: string;
  sessions: { label: string; start: string; end: string; kind: string }[];
}
