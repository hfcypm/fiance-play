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
  changePct: number | null;
  last: number | null;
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
