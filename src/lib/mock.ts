// 历史演示数据，仅用于离线开发，不接入生产请求链路。
// 所有数据由确定性伪随机生成，刷新与刷新之间保持一致。
import type {
  Quote, Candle, FlowPoint, PoolRow, LimitStats, DragonTigerRow, HotRow,
  AbnormalRow, Valuation, FinIndicator, StatementRow, AdjustRow, IndexInfo,
  FundProfile, NavPoint, ReturnRow, AllocItem, HoldingRow, ManagerInfo, HolderRow,
  DivRow, OfferingRow, CompanyInfo, VarietyInfo, ContractInfo, TickPoint,
  PositionRow, BasisPoint, WRRow, NewsItem, NoticeRow, TopicRow, AnomalyItem,
  EventRow, Article, HkIpoRow, CalendarDay, SessionTimeline,
} from "./types";
import { dayMs, fmtDate, fmtTime, num } from "./format";

export function hashSeed(s: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function rng(seed: string) {
  let a = hashSeed(seed) || 1;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const pad2 = (n: number) => String(n).padStart(2, "0");

export interface StockSeed {
  code: string;
  ticker: string;
  name: string;
  base: number;
  industry: string;
}

export const STOCKS: StockSeed[] = [
  { code: "600519.SH", ticker: "600519", name: "贵州茅台", base: 1488.0, industry: "白酒" },
  { code: "300750.SZ", ticker: "300750", name: "宁德时代", base: 218.5, industry: "电池" },
  { code: "000858.SZ", ticker: "000858", name: "五粮液", base: 132.6, industry: "白酒" },
  { code: "601318.SH", ticker: "601318", name: "中国平安", base: 52.3, industry: "保险" },
  { code: "000001.SZ", ticker: "000001", name: "平安银行", base: 11.2, industry: "银行" },
  { code: "600036.SH", ticker: "600036", name: "招商银行", base: 34.8, industry: "银行" },
  { code: "002594.SZ", ticker: "002594", name: "比亚迪", base: 268.4, industry: "汽车" },
  { code: "688981.SH", ticker: "688981", name: "中芯国际", base: 88.9, industry: "半导体" },
  { code: "600030.SH", ticker: "600030", name: "中信证券", base: 20.6, industry: "证券" },
  { code: "000333.SZ", ticker: "000333", name: "美的集团", base: 72.4, industry: "家电" },
  { code: "601899.SH", ticker: "601899", name: "紫金矿业", base: 16.8, industry: "有色" },
  { code: "430047.BJ", ticker: "430047", name: "诺思兰德", base: 12.4, industry: "医药" },
];

export const INDICES: StockSeed[] = [
  { code: "000001.SH", ticker: "000001", name: "上证指数", base: 3368.42, industry: "综合" },
  { code: "399001.SZ", ticker: "399001", name: "深证成指", base: 10842.3, industry: "综合" },
  { code: "399006.SZ", ticker: "399006", name: "创业板指", base: 2186.5, industry: "综合" },
  { code: "000688.SH", ticker: "000688", name: "科创50", base: 968.2, industry: "综合" },
  { code: "000300.SH", ticker: "000300", name: "沪深300", base: 3942.1, industry: "综合" },
  { code: "000905.SH", ticker: "000905", name: "中证500", base: 5788.6, industry: "综合" },
  { code: "899050.BJ", ticker: "899050", name: "北证50", base: 1210.8, industry: "综合" },
  { code: "000016.SH", ticker: "000016", name: "上证50", base: 2688.3, industry: "综合" },
];

const findSeed = (code: string): StockSeed => {
  const c = code.toUpperCase();
  return (
    STOCKS.find((s) => s.code.toUpperCase() === c) ||
    INDICES.find((s) => s.code.toUpperCase() === c) || {
      code: c,
      ticker: c.split(".")[0],
      name: c.split(".")[0],
      base: 20 + (hashSeed(c) % 1000) / 10,
      industry: "综合",
    }
  );
};

/** 生成单只标的的最新行情视图 */
export function mockQuote(code: string, drift = 0): Quote & { last: number; prevClose: number; change: number; changePct: number } {
  const s = findSeed(code);
  const r = rng(s.code);
  const changePct = (r() - 0.48) * 8 + drift;
  const prev = s.base * (1 + (r() - 0.5) * 0.02);
  const last = prev * (1 + changePct / 100);
  const open = prev * (1 + (r() - 0.5) * 0.02);
  const high = Math.max(last, open) * (1 + r() * 0.02);
  const low = Math.min(last, open) * (1 - r() * 0.02);
  const volume = 200_000 + r() * 8_000_000;
  const amount = volume * last * (0.6 + r() * 0.8);
  return {
    thscode: s.code,
    ticker: s.ticker,
    name: s.name,
    last: round2(last),
    change: round2(last - prev),
    changePct: round2(changePct),
    open: round2(open),
    high: round2(high),
    low: round2(low),
    prevClose: round2(prev),
    volume,
    amount,
    turnover: round2((volume / (5e8 + r() * 2e9)) * 100),
    amplitude: round2(((high - low) / prev) * 100),
    pe: round2(8 + r() * 60),
    pb: round2(0.6 + r() * 8),
    marketCap: round2(amount * (4 + r() * 12)),
    circCap: round2(amount * (2 + r() * 6)),
    limitUp: round2(prev * 1.1),
    limitDown: round2(prev * 0.9),
    high52w: round2(high * (1 + r() * 0.4)),
    low52w: round2(low * (0.6 + r() * 0.3)),
  };
}

export function mockQuotes(codes: string[]): Quote[] {
  return codes.map((c) => mockQuote(c));
}

export function mockIndexQuotes(): Quote[] {
  return INDICES.map((s, i) => mockQuote(s.code, (i % 3) - 1));
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

/** 生成日 K 线（确定性随机游走） */
export function mockKline(code: string, days = 250, drift = 0): Candle[] {
  const s = findSeed(code);
  const r = rng(s.code + ":kline");
  const out: Candle[] = [];
  let price = s.base * (0.72 + r() * 0.2);
  const now = new Date();
  let d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 8 * 3600_000);
  for (let i = 0; i < days; i++) {
    // 跳过周末
    while (d.getUTCDay() === 0 || d.getUTCDay() === 6) d = new Date(d.getTime() - 86400_000);
    const changePct = (r() - 0.48) * 4 + drift;
    const open = price * (1 + (r() - 0.5) * 0.015);
    const close = price * (1 + changePct / 100);
    const high = Math.max(open, close) * (1 + r() * 0.018);
    const low = Math.min(open, close) * (1 - r() * 0.018);
    const volume = Math.round(120_000 + r() * 5_000_000);
    out.push({
      time: d.getTime() + 8 * 3600_000,
      open: round2(open),
      high: round2(high),
      low: round2(low),
      close: round2(close),
      volume,
      amount: Math.round(volume * close * (0.5 + r() * 0.6)),
    });
    price = close;
    d = new Date(d.getTime() - 86400_000);
  }
  return out.reverse();
}

/** 生成分钟级资金流序列 */
export function mockFlow(code: string, points = 240): FlowPoint[] {
  const r = rng(code + ":flow");
  const base = 9 * 3600_000 + 8 * 3600_000; // 上海 09:30 的近似毫秒偏移
  const today = new Date();
  const start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) - 8 * 3600_000 + 9.5 * 3600_000;
  const out: FlowPoint[] = [];
  let cum = 0;
  let price = findSeed(code).base;
  for (let i = 0; i < points; i++) {
    const main = (r() - 0.45) * 4e7;
    cum += main;
    price *= 1 + (r() - 0.5) * 0.0012;
    out.push({
      time: start + i * 60_000,
      price: round2(price),
      main: Math.round(cum),
      mainPct: round2(cum / 3.2e9),
      superLarge: Math.round(main * 0.55),
      large: Math.round(main * 0.3),
      medium: Math.round(main * 0.1),
      small: Math.round(main * 0.05),
    });
  }
  return out;
}

const INDUSTRIES = ["半导体", "白酒", "新能源", "军工", "医药", "银行", "汽车", "光伏", "AI算力", "消费电子", "券商", "稀土"];

export function mockPool(kind: "up" | "down" | "break", count = 20): PoolRow[] {
  const r = rng("pool:" + kind);
  const out: PoolRow[] = [];
  const used = new Set<number>();
  for (let i = 0; i < count; i++) {
    let idx = Math.floor(r() * STOCKS.length);
    if (used.size < STOCKS.length) {
      while (used.has(idx)) idx = Math.floor(r() * STOCKS.length);
      used.add(idx);
    }
    const s = STOCKS[idx];
    const q = mockQuote(s.code);
    const changePct = kind === "down" ? -(9.5 + r()) : kind === "break" ? 5 + r() * 5 : 9.9 + r() * 0.2;
    out.push({
      thscode: s.code,
      ticker: s.ticker,
      name: s.name,
      last: round2(q.prevClose * (1 + changePct / 100)),
      changePct: round2(changePct),
      limitTime: `${pad2(9 + Math.floor(r() * 4))}:${pad2(Math.floor(r() * 60))}`,
      continueDays: kind === "up" ? 1 + Math.floor(r() * 6) : kind === "break" ? 1 + Math.floor(r() * 3) : 1,
      continueText: kind === "up" ? `${1 + Math.floor(r() * 5)}天${Math.floor(r() * 2) + 1}板` : kind === "break" ? "炸板" : "跌停",
      sealMoney: Math.round(r() * 8e8),
      openTimes: kind === "break" ? 1 + Math.floor(r() * 5) : Math.floor(r() * 2),
      turnover: round2(r() * 25),
      amount: Math.round(r() * 9e8),
      industry: INDUSTRIES[Math.floor(r() * INDUSTRIES.length)],
    });
  }
  return out;
}

export function mockLimitLadder(count = 12): PoolRow[] {
  const r = rng("ladder");
  return mockPool("up", count).map((row, i) => ({
    ...row,
    continueDays: count - i,
    continueText: `${count - i}连板`,
  }));
}

export function mockLimitStats(): LimitStats {
  const r = rng("limit-stats");
  const limitUpCount = 42 + Math.floor(r() * 30);
  const openCount = 9 + Math.floor(r() * 12);
  const touched = limitUpCount + openCount + Math.floor(r() * 8);
  const levels = [
    { level: "首板", count: Math.round(limitUpCount * 0.55) },
    { level: "2板", count: Math.round(limitUpCount * 0.22) },
    { level: "3板", count: Math.round(limitUpCount * 0.12) },
    { level: "4板", count: Math.round(limitUpCount * 0.07) },
    { level: "5板+", count: Math.max(1, Math.round(limitUpCount * 0.04)) },
  ];
  const exactBoards = [2, 3, 4, 5, 6].map((b) => ({
    boards: b,
    count: Math.max(0, Math.round(limitUpCount * (0.3 / b) * (0.7 + r() * 0.6))),
  }));
  return {
    date: fmtDate(Date.now()),
    limitUpCount,
    openCount,
    touchedCount: touched,
    sealRate: round2((limitUpCount / touched) * 100),
    levels,
    exactBoards,
  };
}

export function mockDragonTiger(count = 24): DragonTigerRow[] {
  const r = rng("dragon-tiger");
  const out: DragonTigerRow[] = [];
  for (let i = 0; i < count; i++) {
    const s = STOCKS[Math.floor(r() * STOCKS.length)];
    const q = mockQuote(s.code);
    const netBuy = (r() - 0.35) * 2.4e8;
    const rangeDays = r() > 0.6 ? 3 : 1;
    out.push({
      thscode: s.code,
      ticker: s.ticker,
      name: s.name,
      tradeDate: fmtDate(Date.now()),
      changePct: q.changePct,
      netBuy: Math.round(netBuy),
      buy: Math.round(Math.max(0, netBuy) * (1 + r())),
      sell: Math.round(Math.max(0, -netBuy) * (1 + r())),
      amount: Math.round(r() * 1.2e9),
      turnover: round2(r() * 30),
      limitReason: ["机构净买入", "游资接力", "板块异动", "业绩预增", "题材共振"][Math.floor(r() * 5)],
      rangeDays,
      orgBuyNum: Math.floor(r() * 6),
      orgSellNum: Math.floor(r() * 5),
      hotRank: Math.floor(r() * 200),
      boardType: r() > 0.66 ? "org" : r() > 0.33 ? "hot_money" : "all",
    });
  }
  return out;
}

export function mockHotList(count = 30): HotRow[] {
  const r = rng("hot");
  return STOCKS.slice(0, count)
    .map((s, i) => {
      const q = mockQuote(s.code);
      const trend = r();
      return {
        thscode: s.code,
        ticker: s.ticker,
        name: s.name,
        rank: i + 1,
        heat: (900 + r() * 100).toFixed(1),
        rankTrend: (trend > 0.6 ? "up" : trend > 0.35 ? "down" : "flat") as HotRow["rankTrend"],
        changePct: q.changePct,
        last: q.last,
      };
    })
    .sort((a, b) => b.rank - a.rank);
}

export function mockAbnormal(count = 24): AbnormalRow[] {
  const r = rng("abnormal");
  const reasons = ["大幅上涨", "快速拉升", "封涨停", "大幅下跌", "快速下跌", "换手异常", "量比异常", "振幅异常"];
  return Array.from({ length: count }, (_, i) => {
    const s = STOCKS[Math.floor(r() * STOCKS.length)];
    const q = mockQuote(s.code);
    return {
      thscode: s.code,
      ticker: s.ticker,
      name: s.name,
      startTime: `${pad2(9 + Math.floor(r() * 5))}:${pad2(Math.floor(r() * 60))}:${pad2(Math.floor(r() * 60))}`,
      monitorType: 100 + Math.floor(r() * 40),
      monitorLabel: r() > 0.5 ? "严重异动" : "重点监控",
      reason: reasons[Math.floor(r() * reasons.length)],
      changePct: q.changePct,
      last: q.last,
    };
  });
}

export function mockValuations(codes: string[]): Valuation[] {
  const r0 = rng("val");
  return codes.map((c) => {
    const s = findSeed(c);
    const r = rng("val:" + c);
    const q = mockQuote(c);
    return {
      thscode: s.code,
      ticker: s.ticker,
      name: s.name,
      pe: round2(q.pe ?? 0),
      peTtm: round2((q.pe ?? 10) * (0.85 + r() * 0.4)),
      pb: round2(q.pb ?? 1),
      ps: round2(0.8 + r() * 9),
      pcf: round2(4 + r() * 30),
      dividendYield: round2(r() * 4.5),
      marketCap: q.marketCap,
      circCap: q.circCap,
      totalShare: Math.round(1e8 + r0() * 9e9),
    };
  });
}

export function mockFinIndicators(code: string): FinIndicator[] {
  const r = rng("fin:" + code);
  const reports = ["2025-3", "2025-2", "2025-1", "2024-4", "2024-3"];
  const defs: [string, string, number, number][] = [
    ["营业总收入", "亿元", 40, 220],
    ["归母净利润", "亿元", 2, 60],
    ["扣非净利润", "亿元", 2, 55],
    ["毛利率", "%", 12, 92],
    ["净利率", "%", 3, 32],
    ["ROE", "%", 2, 30],
    ["EPS", "元", 0.2, 12],
    ["资产负债率", "%", 20, 88],
    ["经营现金流", "亿元", -5, 90],
    ["研发费用", "亿元", 0.5, 28],
    ["存货周转率", "次", 0.4, 8],
    ["应收账款周转率", "次", 1, 18],
  ];
  const out: FinIndicator[] = [];
  for (const rep of reports) {
    for (const [name, unit, lo, hi] of defs) {
      const v = lo + r() * (hi - lo);
      out.push({
        report: rep,
        name,
        unit,
        value: round2(v),
        yoy: round2((r() - 0.4) * 60),
      });
    }
  }
  return out;
}

export function mockStatements(code: string): StatementRow[] {
  const r = rng("stmt:" + code);
  const defs: [string, number, number][] = [
    ["货币资金", 10, 900], ["应收账款", 5, 260], ["存货", 8, 420], ["固定资产", 20, 800],
    ["资产总计", 200, 2600], ["短期借款", 5, 300], ["应付账款", 10, 380], ["负债合计", 120, 1500],
    ["营业收入", 40, 900], ["营业成本", 30, 700], ["销售费用", 3, 90], ["管理费用", 2, 60],
    ["财务费用", -2, 20], ["营业利润", 5, 180], ["利润总额", 5, 175], ["所得税费用", 1, 40],
    ["净利润", 4, 150], ["经营活动现金流", -10, 300], ["投资活动现金流", -60, 40], ["筹资活动现金流", -40, 120],
  ];
  return ["2025-3", "2025-2", "2025-1", "2024-4"].map((rep, ri) => ({
    report: rep,
    fiscalYear: Number(rep.slice(0, 4)),
    fiscalPeriod: rep.slice(5) === "4" ? "FY" : `Q${rep.slice(5)}`,
    items: defs.map(([name, lo, hi]) => ({
      name,
      value: round2(lo + r() * (hi - lo) + ri * (r() - 0.4) * 10),
    })),
  }));
}

export function mockAdjust(code: string): AdjustRow[] {
  const r = rng("adj:" + code);
  return Array.from({ length: 8 }, (_, i) => ({
    thscode: code,
    date: fmtDate(Date.now() - (i * 190 + Math.floor(r() * 30)) * 86400_000),
    type: ["分红派息", "送转股", "配股", "拆分"][Math.floor(r() * 4)],
    factor: round2(0.6 + r() * 0.9),
  }));
}

export function mockIndexCatalog(): IndexInfo[] {
  const r = rng("catalog");
  const tags: [string, string][] = [
    ["cn_concept", "A股概念"], ["industry", "行业指数"], ["region", "区域指数"], ["tszs", "特色指数"],
  ];
  const out: IndexInfo[] = INDICES.map((s) => {
    const q = mockQuote(s.code);
    return { thscode: s.code, ticker: s.ticker, name: s.name, tag: "综合", last: q.last, change: q.change, changePct: q.changePct, volume: q.volume, amount: q.amount };
  });
  const concepts = ["AI算力", "人形机器人", "低空经济", "固态电池", "可控核聚变", "卫星互联网", "创新药", "算力租赁", "数据要素", "消费电子", "碳化硅", "华为概念", "国资云", "机器人"];
  for (let i = 0; i < 24; i++) {
    const name = concepts[i % concepts.length];
    const tag = tags[i % tags.length][1];
    const code = `${886000 + i}.TI`;
    const changePct = (r() - 0.45) * 9;
    out.push({
      thscode: code,
      ticker: String(886000 + i),
      name,
      tag,
      last: round2(800 + r() * 4000),
      change: round2((r() - 0.5) * 40),
      changePct: round2(changePct),
      volume: Math.round(r() * 4e8),
      amount: Math.round(r() * 4e9),
    });
  }
  return out;
}

export function mockConstituents(code: string, count = 30): Quote[] {
  const r = rng("cons:" + code);
  return Array.from({ length: count }, (_, i) => {
    const s = STOCKS[i % STOCKS.length];
    const q = mockQuote(s.code);
    return q;
  });
}

const FUNDS: StockSeed[] = [
  { code: "000001.OF", ticker: "000001", name: "华夏成长混合", base: 1.284, industry: "混合型" },
  { code: "110011.OF", ticker: "110011", name: "易方达优质精选", base: 5.612, industry: "股票型" },
  { code: "510300.SH", ticker: "510300", name: "沪深300ETF", base: 4.112, industry: "指数型" },
  { code: "159915.SZ", ticker: "159915", name: "创业板ETF", base: 2.348, industry: "指数型" },
  { code: "511990.SH", ticker: "511990", name: "华宝添益ETF", base: 100.02, industry: "货币型" },
  { code: "003096.OF", ticker: "003096", name: "中欧医疗健康", base: 1.876, industry: "股票型" },
  { code: "005827.OF", ticker: "005827", name: "易方达蓝筹精选", base: 2.145, industry: "混合型" },
  { code: "161725.SZ", ticker: "161725", name: "招商中证白酒", base: 0.912, industry: "指数型" },
];

export function mockFundProfile(code: string): FundProfile {
  const s = FUNDS.find((f) => f.code.toUpperCase() === code.toUpperCase()) || {
    code, ticker: code.split(".")[0], name: "优质成长混合A", base: 1.2, industry: "混合型",
  };
  const r = rng("fund:" + s.code);
  return {
    thscode: s.code,
    ticker: s.ticker,
    name: s.name,
    fundType: s.industry,
    establishDate: `${2013 + Math.floor(r() * 11)}-${pad2(1 + Math.floor(r() * 12))}-${pad2(1 + Math.floor(r() * 28))}`,
    custodian: ["工商银行", "建设银行", "招商银行", "中国银行"][Math.floor(r() * 4)],
    manager: ["华夏基金", "易方达基金", "中欧基金", "招商基金"][Math.floor(r() * 4)],
    companyId: String(1000 + Math.floor(r() * 900)),
    companyName: ["华夏基金", "易方达基金", "中欧基金", "招商基金"][Math.floor(r() * 4)],
    benchmark: "沪深300收益率*80%+中债综合收益率*20%",
    trackingError: `${(r() * 3).toFixed(2)}%`,
    riskLevel: ["低", "中低", "中", "中高", "高"][Math.floor(r() * 5)],
    dividend: "每年最多 4 次",
    purchase: "10 元起",
  };
}

export function mockFundNav(code: string, points = 180): NavPoint[] {
  const s = FUNDS.find((f) => f.code.toUpperCase() === code.toUpperCase()) || { ...FUNDS[0], code };
  const r = rng("nav:" + s.code);
  const out: NavPoint[] = [];
  let unit = s.base * (0.8 + r() * 0.2);
  const now = new Date();
  for (let i = 0; i < points; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 8 * 3600_000 - i * 86400_000);
    const chg = (r() - 0.47) * 3.2;
    unit = unit * (1 + chg / 100);
    out.push({
      time: d.getTime() + 8 * 3600_000,
      unitNav: round2(unit),
      adjNav: round2(unit * 1.02),
      changePct: round2(chg),
    });
  }
  return out.reverse();
}

export function mockFundReturns(code: string): ReturnRow[] {
  const r = rng("ret:" + code);
  const defs: [string, string][] = [
    ["week", "近1周"], ["month", "近1月"], ["tmonth", "近3月"], ["hyear", "近6月"],
    ["year", "近1年"], ["twoyear", "近2年"], ["tyear", "近3年"], ["fyear", "近5年"],
  ];
  return defs.map(([range, label]) => ({
    range,
    label,
    value: round2((r() - 0.35) * (range === "week" ? 8 : range === "month" ? 20 : 80)),
    rank: 1 + Math.floor(r() * 900),
    total: 1000 + Math.floor(r() * 2000),
  }));
}

export function mockFundHoldings(code: string, count = 10): HoldingRow[] {
  const r = rng("hold:" + code);
  return Array.from({ length: count }, (_, i) => {
    const s = STOCKS[i % STOCKS.length];
    const q = mockQuote(s.code);
    return {
      thscode: s.code,
      ticker: s.ticker,
      name: s.name,
      changePct: q.changePct,
      weight: round2(12 - i * 0.9 - r()),
      shares: Math.round(5e5 + r() * 5e7),
      marketValue: Math.round((5e5 + r() * 5e7) * q.last),
      reportDate: "2025-09-30",
    };
  });
}

export function mockAlloc(code: string): AllocItem[] {
  const r = rng("alloc:" + code);
  const total = 60 + r() * 30;
  return [
    { name: "股票", value: round2(total), change: round2((r() - 0.5) * 8) },
    { name: "债券", value: round2(30 - total * 0.4), change: round2((r() - 0.5) * 3) },
    { name: "基金", value: round2(4 + r() * 4), change: round2((r() - 0.5) * 2) },
    { name: "现金", value: round2(100 - total - 8), change: round2((r() - 0.5) * 2) },
    { name: "其他", value: round2(1 + r() * 2), change: null },
  ];
}

export function mockIndustry(code: string): AllocItem[] {
  const r = rng("ind:" + code);
  const names = INDUSTRIES;
  return names.slice(0, 8).map((name) => ({
    name,
    value: round2(r() * 18),
    change: round2((r() - 0.5) * 4),
  }));
}

export function mockManagers(code: string): ManagerInfo[] {
  const r = rng("mgr:" + code);
  const names = ["张坤", "葛兰", "刘彦春", "谢治宇", "周应波", "陈皓"];
  return Array.from({ length: 3 }, (_, i) => {
    const name = names[Math.floor(r() * names.length)];
    return {
      managerId: String(10000 + Math.floor(r() * 89999)),
      name,
      tenure: `${2 + Math.floor(r() * 10)}年${Math.floor(r() * 12)}个月`,
      tenureDays: 700 + Math.floor(r() * 4000),
      bestReturn: round2((r() - 0.3) * 220),
      totalAum: Math.round(r() * 8e9),
      fundCount: 2 + Math.floor(r() * 9),
      company: ["华夏基金", "易方达基金", "中欧基金"][Math.floor(r() * 3)],
      style: ["价值", "成长", "均衡", "行业主题"][Math.floor(r() * 4)],
    };
  });
}

export function mockHolders(code: string, count = 10): HolderRow[] {
  const r = rng("holder:" + code);
  const names = ["招商银行股份有限公司", "中国工商银行", "全国社保基金一一零组合", "中国工商银行-华泰柏瑞", "中国建设银行-易方达", "中央汇金资产管理", "中国人寿保险", "中国银行-招商中证白酒", "全国社保基金一零一组合", "香港中央结算有限公司"];
  return names.slice(0, count).map((name, i) => ({
    holderName: name,
    holderType: i < 2 ? "机构" : i < 6 ? "产品" : "个人",
    shares: Math.round(1e7 + r() * 8e8),
    weight: round2(9 - i * 0.8),
    reportDate: "2025-09-30",
  }));
}

export function mockDividends(code: string): DivRow[] {
  const r = rng("div:" + code);
  return Array.from({ length: 6 }, (_, i) => ({
    date: fmtDate(Date.now() - (i * 180 + Math.floor(r() * 60)) * 86400_000),
    type: r() > 0.5 ? "现金分红" : "红利再投",
    value: round2(0.05 + r() * 0.6),
  }));
}

export function mockOfferings(status = "active"): OfferingRow[] {
  const r = rng("offer:" + status);
  return Array.from({ length: 12 }, (_, i) => ({
    thscode: `${String(100000 + Math.floor(r() * 899999))}.OF`,
    ticker: String(100000 + Math.floor(r() * 899999)),
    name: ["科技创新混合", "稳健增利债券", "数字经济股票", "新能源主题", "红利低波", "医疗健康混合"][Math.floor(r() * 6)] + String.fromCharCode(65 + (i % 3)),
    fundType: ["混合型", "债券型", "股票型", "指数型"][Math.floor(r() * 4)],
    raiseTarget: `${2 + Math.floor(r() * 48)} 亿`,
    startDate: fmtDate(Date.now() - Math.floor(r() * 20) * 86400_000),
    endDate: fmtDate(Date.now() + Math.floor(r() * 20) * 86400_000),
    manager: ["华夏基金", "易方达基金", "中欧基金", "招商基金", "南方基金"][Math.floor(r() * 5)],
  }));
}

export function mockCompany(id: string): CompanyInfo {
  const r = rng("company:" + id);
  return {
    companyId: id,
    name: "易方达基金管理有限公司",
    shortName: "易方达基金",
    establishDate: "2001-04-17",
    totalFunds: 120 + Math.floor(r() * 180),
    totalAum: Math.round(1.2e12 + r() * 1.8e12),
    rank: 1 + Math.floor(r() * 10),
  };
}

export function mockVarieties(): VarietyInfo[] {
  const r = rng("variety");
  const defs: [string, string, string, string][] = [
    ["AU", "黄金", "SHFE", "贵金属"], ["AG", "白银", "SHFE", "贵金属"], ["CU", "铜", "SHFE", "有色"],
    ["AL", "铝", "SHFE", "有色"], ["ZN", "锌", "SHFE", "有色"], ["RB", "螺纹钢", "SHFE", "黑色"],
    ["I", "铁矿石", "DCE", "黑色"], ["HC", "热卷", "SHFE", "黑色"], ["M", "豆粕", "DCE", "农产品"],
    ["Y", "豆油", "DCE", "农产品"], ["P", "棕榈油", "DCE", "农产品"], ["C", "玉米", "DCE", "农产品"],
    ["A", "豆一", "DCE", "农产品"], ["MA", "甲醇", "CZCE", "化工"], ["TA", "PTA", "CZCE", "化工"],
    ["PP", "聚丙烯", "CZCE", "化工"], ["L", "塑料", "DCE", "化工"], ["V", "PVC", "CZCE", "化工"],
    ["RU", "天然橡胶", "SHFE", "化工"], ["BU", "沥青", "SHFE", "化工"], ["FU", "燃料油", "SHFE", "能源"],
    ["SC", "原油", "INE", "能源"], ["PG", "液化石油气", "DCE", "能源"], ["SR", "白糖", "CZCE", "农产品"],
    ["CF", "棉花", "CZCE", "农产品"], ["OI", "菜油", "CZCE", "农产品"], ["RM", "菜粕", "CZCE", "农产品"],
    ["AP", "苹果", "CZCE", "农产品"], ["CJ", "红枣", "CZCE", "农产品"], ["SA", "纯碱", "CZCE", "化工"],
    ["FG", "玻璃", "CZCE", "化工"], ["SP", "纸浆", "SHFE", "造纸"], ["BB", "胶合板", "DCE", "建材"],
    ["LH", "生猪", "DCE", "农产品"], ["jd", "鸡蛋", "DCE", "农产品"], ["UR", "尿素", "CZCE", "化工"],
  ];
  return defs.map(([code, name, exchange, plate]) => {
    const changePct = (r() - 0.47) * 6;
    return {
      thscode: `${code}0.${exchange === "SHFE" ? "SH" : exchange === "DCE" ? "DCE" : exchange === "CZCE" ? "CZC" : "INE"}`,
      code,
      name,
      exchange,
      plate,
      last: round2(1000 + r() * 90000),
      changePct: round2(changePct),
    };
  });
}

export function mockContracts(variety?: string, count = 16): ContractInfo[] {
  const r = rng("contract:" + (variety ?? "all"));
  const vs = mockVarieties();
  const list = variety ? vs.filter((v) => v.code === variety.toUpperCase()) : vs;
  const base = list.length ? list : vs.slice(0, 1);
  return Array.from({ length: count }, (_, i) => {
    const v = base[i % base.length];
    const year = 26;
    const month = (i % 12) + 1;
    const changePct = (r() - 0.47) * 5;
    return {
      thscode: `${v.code}${year}${pad2(month)}.${v.exchange === "SHFE" ? "SH" : v.exchange === "DCE" ? "DCE" : v.exchange === "CZCE" ? "CZC" : "INE"}`,
      ticker: `${v.code}${year}${pad2(month)}`,
      name: `${v.name}${year}${pad2(month)}`,
      variety: v.code,
      exchange: v.exchange,
      last: round2(v.last * (1 + (r() - 0.5) * 0.04)),
      changePct: round2(changePct),
      volume: Math.round(r() * 4e5),
      openInterest: Math.round(r() * 2e5),
      expireDate: `${year}-${pad2(month)}-15`,
    };
  });
}

export function mockFuturesKline(code: string, days = 200): Candle[] {
  return mockKline(code, days);
}

export function mockIntraday(code: string, points = 240): TickPoint[] {
  const r = rng("tick:" + code);
  const s = findSeed(code);
  let price = s.base;
  const today = new Date();
  const start = Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()) - 8 * 3600_000 + 9.5 * 3600_000;
  const out: TickPoint[] = [];
  let cumVol = 0;
  let oi = Math.round(1e5 + r() * 5e5);
  for (let i = 0; i < points; i++) {
    price *= 1 + (r() - 0.5) * 0.0015;
    cumVol += Math.round(20 + r() * 400);
    oi += Math.round((r() - 0.5) * 800);
    out.push({ time: start + i * 60_000, price: round2(price), avgPrice: round2(price * (1 + (r() - 0.5) * 0.002)), volume: cumVol, openInterest: oi });
  }
  return out;
}

export function mockPositions(count = 20): PositionRow[] {
  const r = rng("pos");
  const members = ["国泰君安", "中信期货", "永安期货", "银河期货", "南华期货", "海通期货", "东证期货", "华泰期货", "中信建投", "广发期货"];
  return Array.from({ length: count }, (_, i) => {
    const s = STOCKS[Math.floor(r() * STOCKS.length)];
    const buy = Math.round(r() * 8e4);
    const sell = Math.round(r() * 8e4);
    return {
      date: fmtDate(Date.now()),
      thscode: s.code,
      name: s.name,
      rank: (i % 10) + 1,
      member: members[i % members.length],
      buy,
      buyChange: Math.round((r() - 0.5) * 3e3),
      sell,
      sellChange: Math.round((r() - 0.5) * 3e3),
      net: buy - sell,
    };
  });
}

export function mockBasis(code: string, points = 60): BasisPoint[] {
  const r = rng("basis:" + code);
  const s = findSeed(code);
  const out: BasisPoint[] = [];
  const now = new Date();
  for (let i = 0; i < points; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 8 * 3600_000 - (points - i) * 86400_000);
    const futuresPrice = s.base * (1 + (r() - 0.5) * 0.06);
    const basis = (r() - 0.5) * futuresPrice * 0.04;
    out.push({
      time: d.getTime() + 8 * 3600_000,
      basis: round2(basis),
      basisPct: round2((basis / futuresPrice) * 100),
      futuresPrice: round2(futuresPrice),
      spotPrice: round2(futuresPrice - basis),
    });
  }
  return out;
}

export function mockWarehouse(code: string, days = 30): WRRow[] {
  const r = rng("wr:" + code);
  const s = findSeed(code);
  const out: WRRow[] = [];
  const now = new Date();
  let receipt = Math.round(1000 + r() * 20000);
  for (let i = 0; i < days; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 8 * 3600_000 - (days - i) * 86400_000);
    const change = Math.round((r() - 0.5) * 800);
    receipt = Math.max(0, receipt + change);
    out.push({ date: d.toISOString().slice(0, 10), thscode: s.code, name: s.name, receipt, change });
  }
  return out;
}

const NEWS_TITLES = [
  "央行开展 3000 亿元 MLF 操作，利率持平",
  "工信部：加快推进 6G 技术研发与标准制定",
  "沪深两市成交额连续三日突破 2 万亿元",
  "国家发改委部署新一轮设备更新以旧换新",
  "北向资金今日净买入 86.4 亿元",
  "多家券商发布年度策略：聚焦科技成长",
  "国务院常务会议研究促进民营经济发展举措",
  "AI 服务器出货量预计同比增长 45%",
  "白酒板块异动拉升，多只个股涨停",
  "新能源汽车 11 月渗透率再创新高",
  "证监会就量化交易监管新规公开征求意见",
  "离岸人民币兑美元升破 7.10 关口",
  "海上风电项目集中开工，总投资超千亿",
  "创新药出海授权交易金额刷新纪录",
  "半导体设备国产化率提升至 38%",
  "黄金价格创阶段新高，避险需求升温",
  "人形机器人量产元年开启，供应链受关注",
  "低空经济试点城市扩围至 20 个",
  "电力市场化改革提速，现货市场扩容",
  "消费复苏信号增强，社零增速回升",
];

const NEWS_SOURCES = ["新华社", "证券时报", "上海证券报", "中国证券报", "第一财经", "21世纪经济报道", "每日经济新闻", "财联社"];

export function mockNewsFlash(tagId = 21103, count = 30): NewsItem[] {
  const r = rng("flash:" + tagId);
  const tagMap: Record<number, string> = {
    21103: "A股", 34843: "公告", 33775: "期货", 21111: "异动", 21105: "港股", 21107: "美股",
  };
  const now = Date.now();
  return Array.from({ length: count }, (_, i) => {
    const title = NEWS_TITLES[Math.floor(r() * NEWS_TITLES.length)];
    return {
      id: `f${tagId}_${i}`,
      title,
      summary: `${title}。市场人士认为，相关举措有望进一步稳定预期、提振信心，对相关产业链形成中长期利好。`,
      source: NEWS_SOURCES[Math.floor(r() * NEWS_SOURCES.length)],
      time: now - Math.floor(r() * 6 * 3600_000) - i * 60_000,
      tag: tagMap[tagId] ?? "资讯",
      url: "#",
      isFlash: true,
    };
  });
}

export function mockNotices(code: string, count = 20): NoticeRow[] {
  const r = rng("notice:" + code);
  const types = ["重大事项", "财务报告", "股东变动", "募集资金", "分红派息", "风险提示", "交易异常"];
  const titles = [
    "关于控股股东部分股份解除质押的公告", "2025 年第三季度报告", "关于回购公司股份的进展公告",
    "关于与关联方签署日常经营合同的公告", "2025 年半年度权益分派实施公告", "股票交易异常波动公告",
    "关于控股子公司中标项目的提示性公告", "关于董事辞职及补选董事的公告", "关于变更会计师事务所的公告",
    "关于对外投资设立合资公司的公告", "关于收到政府补助的公告", "关于限售股上市流通的提示性公告",
  ];
  const now = Date.now();
  return Array.from({ length: count }, (_, i) => ({
    seq: String(900000 + Math.floor(r() * 99999)),
    title: titles[Math.floor(r() * titles.length)],
    date: fmtDate(now - i * 3 * 86400_000),
    time: fmtDate(now - i * 3 * 86400_000),
    type: types[Math.floor(r() * types.length)],
    url: "#",
  }));
}

export function mockTopics(count = 12): TopicRow[] {
  const r = rng("topic");
  const topics = [
    "低空经济：从政策驱动到产业落地", "AI 算力：资本开支周期再审视", "红利资产：高股息策略的再平衡",
    "创新药：出海授权的交易逻辑", "固态电池：产业化进程加速", "人形机器人：量产前的最后一公里",
    "半导体设备：国产化替代深水区", "消费复苏：从数据修复到盈利兑现", "黄金：避险与抗通胀的双重属性",
    "电网投资：特高压与配网智能化", "出海叙事：中国制造的全球份额", "并购重组：产业整合的新周期",
  ];
  return topics.slice(0, count).map((title, i) => ({
    id: `t${i}`,
    title,
    summary: "本期专题从产业趋势、竞争格局、估值体系与风险因素四个维度，拆解相关板块的中长期投资逻辑。",
    source: ["华尔街见闻", "财新", "远川研究所", "豹变"][Math.floor(r() * 4)],
    time: Date.now() - Math.floor(r() * 72 * 3600_000) - i * 3600_000,
    heat: Math.round(1e6 - i * 7e4),
    url: "#",
  }));
}

export function mockAnomaly(code?: string): AnomalyItem[] {
  const r = rng("anomaly:" + (code ?? "all"));
  const tags = ["大幅上涨", "快速拉升", "封涨停", "炸板", "大幅下跌", "换手异常", "量比异常"];
  return Array.from({ length: 16 }, (_, i) => {
    const s = code ? findSeed(code) : STOCKS[Math.floor(r() * STOCKS.length)];
    return {
      thscode: s.code,
      name: s.name,
      tagName: tags[Math.floor(r() * tags.length)],
      analysis: "该股因板块联动走强，盘中资金持续流入，主力净流入规模居市场前列，短期情绪面偏暖，但需关注前期套牢盘压力与量能持续性。",
      time: `${fmtDate(Date.now())} ${pad2(9 + Math.floor(r() * 5))}:${pad2(Math.floor(r() * 60))}`,
    };
  });
}

export function mockEvents(count = 20): EventRow[] {
  const r = rng("events");
  const names = [
    "美联储议息会议", "OPEC+ 产量会议", "国新办经济数据发布会", "世界人工智能大会",
    "中央经济工作会议", "G20 财长会议", " ChinaJoy 开幕", "华为全联接大会",
    "苹果秋季发布会", "上海车展", "博鳌亚洲论坛", "进博会",
  ];
  const grades = ["S", "A", "B", "C"];
  return names.slice(0, count).map((name, i) => ({
    id: `e${i}`,
    name,
    summary: "事件预计将对相关行业的风险偏好与盈利预期产生直接影响，建议关注事件落地情况与政策表述的边际变化。",
    time: fmtDate(Date.now() + Math.floor(r() * 30) * 86400_000),
    grading: grades[Math.floor(r() * grades.length)],
    url: "#",
    industries: [INDUSTRIES[Math.floor(r() * INDUSTRIES.length)]],
    concepts: [["AI算力", "机器人"], ["新能源", "储能"], ["医药", "创新药"], ["半导体", "消费电子"]][Math.floor(r() * 4)],
  }));
}

export function mockArticle(encoded = "demo"): Article {
  const r = rng("article:" + encoded);
  const title = NEWS_TITLES[Math.floor(r() * NEWS_TITLES.length)];
  return {
    title,
    author: NEWS_SOURCES[Math.floor(r() * NEWS_SOURCES.length)],
    summary: "本文从宏观流动性、产业趋势与估值水平三个维度，解读当前市场的核心矛盾与潜在主线。",
    content:
      `<p>今日市场整体呈现结构性行情，科技成长方向表现活跃，权重蓝筹相对平淡。截至收盘，两市成交额维持在较高水平，资金参与意愿较强。</p>` +
      `<p>从产业趋势看，AI 算力、低空经济、人形机器人等方向持续获得政策与资本的双重关注，相关产业链公司的订单与业绩兑现节奏成为市场关注焦点。</p>` +
      `<p>展望后市，机构普遍认为，在流动性合理充裕、政策稳增长基调明确的背景下，市场有望延续结构性机会。建议关注业绩确定性强、估值合理的优质标的，同时警惕题材炒作退潮后的波动风险。</p>`,
    source: NEWS_SOURCES[Math.floor(r() * NEWS_SOURCES.length)],
    publishTime: Date.now() - Math.floor(r() * 3600_000),
    isFlash: true,
  };
}

export function mockHkIpo(status = "subscribable", count = 12): HkIpoRow[] {
  const r = rng("hk:" + status);
  const names = ["星云科技", "华曦达", "智元机器人", "芯途半导体", "蓝鲸生物", "天启能源", "星辰海运", "云启软件", "恒瑞新材料", "博安医疗", "锐视光电", "绿洲农业"];
  return names.slice(0, count).map((name, i) => ({
    issueCode: `IP${String(10000 + Math.floor(r() * 89999))}`,
    ticker: String(60000 + Math.floor(r() * 39999)),
    name,
    status,
    statusText: status === "subscribable" ? "认购中" : "待上市",
    priceLow: round2(8 + r() * 30),
    priceHigh: round2(38 + r() * 90),
    lots: [100, 200, 500, 1000][Math.floor(r() * 4)],
    listingDate: fmtDate(Date.now() + (3 + Math.floor(r() * 20)) * 86400_000),
    subscribeEnd: fmtDate(Date.now() + Math.floor(r() * 5) * 86400_000),
  }));
}

export function mockCalendar(): CalendarDay[] {
  const r = rng("calendar");
  const out: CalendarDay[] = [];
  const now = new Date();
  for (let i = -10; i < 30; i++) {
    const d = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) + i * 86400_000);
    const dow = d.getUTCDay();
    const isTrading = dow !== 0 && dow !== 6;
    out.push({
      date: d.toISOString().slice(0, 10),
      isTrading,
      session: isTrading ? "09:30-11:30 / 13:00-15:00" : "休市",
      note: isTrading ? "" : "周末休市",
    });
  }
  return out;
}

export function mockSessionTimeline(code: string): SessionTimeline {
  return {
    thscode: code,
    name: findSeed(code).name,
    sessions: [
      { label: "日盘", start: "09:00", end: "15:00", kind: "day" },
      { label: "小节休息", start: "10:15", end: "10:30", kind: "break" },
      { label: "午间休市", start: "11:30", end: "13:00", kind: "break" },
      { label: "夜盘", start: "21:00", end: "23:00", kind: "night" },
    ],
  };
}

export function mockAuction(codes: string[]): Quote[] {
  return codes.map((c) => {
    const q = mockQuote(c);
    return { ...q, changePct: q.changePct * 0.4, change: q.change * 0.4, last: q.prevClose * (1 + (q.changePct * 0.4) / 100) };
  });
}

export function mockAuctionOpportunities(count = 20): AbnormalRow[] {
  const r = rng("auct-opp");
  const types = ["高开抢筹", "低开承接", "平开异动", "竞价放量", "竞价缩量", "首板预期"];
  return Array.from({ length: count }, () => {
    const s = STOCKS[Math.floor(r() * STOCKS.length)];
    const q = mockQuote(s.code);
    return {
      thscode: s.code,
      ticker: s.ticker,
      name: s.name,
      startTime: `09:${pad2(15 + Math.floor(r() * 10))}`,
      monitorType: 68710 + Math.floor(r() * 18),
      monitorLabel: types[Math.floor(r() * types.length)],
      reason: "集合竞价阶段量价异动，资金参与意愿较强，可结合开盘承接与板块强度综合判断。",
      changePct: q.changePct,
      last: q.last,
    };
  });
}

export function mockTurnoverPrediction(): { time: number; actual: number; predicted: number; upper: number; lower: number }[] {
  const r = rng("turnover");
  const now = new Date();
  const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()) - 8 * 3600_000 + 9.5 * 3600_000;
  const out = [];
  for (let i = 0; i < 240; i += 20) {
    const v = 1.2e11 + r() * 1.6e11 + i * 2e9;
    out.push({ time: start + i * 60_000, actual: Math.round(v * 0.9), predicted: Math.round(v), upper: Math.round(v * 1.15), lower: Math.round(v * 0.85) });
  }
  return out;
}

/** API 浏览器：未知端点的通用演示返回 */
export function mockGeneric(title: string): Record<string, unknown> {
  const r = rng("generic:" + title);
  return {
    demo: true,
    title,
    code: 0,
    message: "演示数据（真实接口未连接）",
    request_id: "demo-" + Math.floor(r() * 1e9),
    data: { item: [], total: 0, note: "该端点已接入，可在右侧传入参数后发起真实请求。" },
  };
}

export function seedOf(code: string): StockSeed {
  return findSeed(code);
}

export { dayMs, fmtTime, num };
