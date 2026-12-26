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
  tradeDate?: string;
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
  conceptList?: string[];
  orgNet?: number;
  hotMoneyNet?: number;
  rankType?: string | number;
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
  rankChange?: number;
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
  keywords?: string[];
  endTime?: string;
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

export interface OfferingRow {
  thscode: string;
  ticker: string;
  name: string;
  fundType: string;
  raiseTarget: string;
  startDate: string;
  endDate: string;
  manager: string;
  subscriptionDate?: string;
  listingDate?: string;
  subscriptionCode?: string;
  issuePrice?: number | null;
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
  seq?: string;
  createTimeMs?: number;
  tags?: string[];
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
  keywords?: string[];
  linkUrl?: string;
  domain?: string;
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

/* ---------- 扩展与新增类型 ---------- */

export interface ManagerBrief {
  managerId: string;
  name: string;
  tenureReturnPct?: number | null;
  tenureDays?: number | null;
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

export interface AuctionOppRow {
  thscode: string;
  ticker: string;
  name: string;
  warnType: string;
  warnName: string;
  warnTime: number;
  bidPrice: number;
  bidChangeRatio: number;
  bidAmount: number;
  explain: string;
  grade: string;
  relatedBlock: string;
}

export interface DeptClassicInfo {
  departmentId: string;
  departmentName: string;
  thscode: string;
  stockName: string;
  boardPattern: string;
}

export interface HkAppRow {
  companyName: string;
  applicationDate: string;
}

export interface NoticeDetail {
  seq: string;
  title: string;
  reportPeriod: string;
  items: { title: string; content: string }[];
  interpretation: string;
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

export interface StockSectorMembership {
  thscode: string;
  list: { thscode: string; name: string; type: string }[];
}

export interface SessionTimeline {
  thscode: string;
  name: string;
  sessions: { label: string; start: string; end: string; kind: string }[];
}
