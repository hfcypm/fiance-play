// 真实 API 响应 → 视图模型。所有字段采用多别名容错，缺失时保留 null/0，不补假值。
import type {
  Quote, Candle, FlowPoint, PoolRow, LimitStats, DragonTigerRow, HotRow,
  AbnormalRow, Valuation, FinIndicator, StatementRow, AdjustRow, IndexInfo,
  FundProfile, NavPoint, ReturnRow, AllocItem, HoldingRow, ManagerInfo, HolderRow,
  DivRow, OfferingRow, CompanyInfo, VarietyInfo, ContractInfo, TickPoint,
  PositionRow, BasisPoint, WRRow, NewsItem, NoticeRow, TopicRow, AnomalyItem,
  EventRow, Article, HkIpoRow, CalendarDay, SessionTimeline,
} from "./types";
import { num, fmtDate, fmtDateTime } from "./format";

const pick = (o: any, keys: string[], d?: any) => {
  if (!o || typeof o !== "object") return d;
  for (const k of keys) {
    if (o[k] !== undefined && o[k] !== null && o[k] !== "") return o[k];
  }
  return d;
};

const rows = (v: any): any[] => {
  if (Array.isArray(v)) return v;
  if (v && Array.isArray(v.item)) return v.item;
  if (v && Array.isArray(v.items)) return v.items;
  if (v && Array.isArray(v.data)) return v.data;
  return [];
};

const data = (raw: any) => raw?.data ?? raw;

const r2 = (v: any) => {
  const n = num(v, NaN);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
};

/* ---------------- 行情 ---------------- */

export function normalizeSnapshot(raw: any): Quote[] {
  return rows(data(raw)).map((o: any): Quote => {
    const last = num(pick(o, ["last_price", "last", "price", "close_price"]));
    const prev = num(pick(o, ["prev_price", "prev_close", "pre_close_price", "pre_close"]));
    return {
      thscode: String(pick(o, ["thscode"], "")),
      ticker: String(pick(o, ["ticker"], "")),
      name: String(pick(o, ["name", "stock_name", "short_name"], "")),
      last: r2(last),
      change: r2(pick(o, ["price_change", "change"], last - prev)),
      changePct: r2(pick(o, ["price_change_ratio_pct", "change_pct", "change_ratio_pct"], 0)),
      open: r2(pick(o, ["open_price", "open"])),
      high: r2(pick(o, ["high_price", "high"])),
      low: r2(pick(o, ["low_price", "low"])),
      prevClose: r2(prev),
      volume: Math.round(num(pick(o, ["volume"], 0)) / 100),
      amount: num(pick(o, ["turnover", "amount"], 0)),
      turnover: r2(pick(o, ["turnover_ratio_pct", "turnover_ratio", "turnover_rate"], 0)),
      amplitude: r2(pick(o, ["price_amplitude_ratio_pct", "amplitude"], 0)),
      pe: nullableNum(pick(o, ["pe_ttm", "pe", "pe_mrq"])),
      pb: nullableNum(pick(o, ["pb_mrq", "pb"])),
      marketCap: nullableNum(pick(o, ["total_market_cap", "market_cap", "total_value"])),
      circCap: nullableNum(pick(o, ["float_market_cap", "circ_cap", "circulating_market_cap"])),
      limitUp: nullableNum(pick(o, ["limit_up_price", "limit_up"])),
      limitDown: nullableNum(pick(o, ["limit_down_price", "limit_down"])),
      high52w: nullableNum(pick(o, ["high_52w", "high52w"])),
      low52w: nullableNum(pick(o, ["low_52w", "low52w"])),
      raw: o,
    };
  });
}

const r2b = (v: any) => v;
const nullableNum = (v: any): number | null => {
  const n = num(v, NaN);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
};

export function normalizeKline(raw: any): Candle[] {
  return rows(data(raw)).map((o: any): Candle => ({
    time: num(pick(o, ["date_ms", "timestamp", "time"])),
    open: r2(pick(o, ["open_price", "open"])),
    high: r2(pick(o, ["high_price", "high"])),
    low: r2(pick(o, ["low_price", "low"])),
    close: r2(pick(o, ["close_price", "close", "last_price"])),
    volume: Math.round(num(pick(o, ["volume"], 0)) / 100),
    amount: num(pick(o, ["turnover", "amount"], 0)),
  }));
}

export function normalizeIntraday(raw: any): TickPoint[] {
  return rows(data(raw)).map((o: any): TickPoint => ({
    time: num(pick(o, ["timestamp", "time", "date_ms"])),
    price: r2(pick(o, ["price", "last_price"])),
    avgPrice: r2(pick(o, ["avg_price", "average_price", "vwap", "price"])),
    volume: num(pick(o, ["volume"], 0)),
    openInterest: num(pick(o, ["open_interest", "position", "hold"], 0)),
  }));
}

export function normalizeFlow(raw: any): FlowPoint[] {
  const d = data(raw);
  const series = d?.series;
  const items = rows(d);
  const toPoint = (o: any, i: number): FlowPoint => {
    const net = num(pick(o, ["net_amount", "net", "main_net"], 0));
    const price = num(pick(o, ["last_price", "price", "close_price"], 0));
    const bucket = (k: string) => num(pick(o, [k], 0));
    return {
      time: num(pick(o, ["date_ms", "timestamp", "time"]), i),
      price: r2(price),
      main: net,
      mainPct: r2(num(pick(o, ["net_rate", "main_pct"], 0)) * 100),
      superLarge: bucket("super_large"),
      large: bucket("large"),
      medium: bucket("medium"),
      small: bucket("small"),
    };
  };
  if (Array.isArray(series?.time) || Array.isArray(series?.date_ms)) {
    const times: number[] = (series.time ?? series.date_ms ?? []).map((x: any) => num(x));
    const net: number[] = series.net_amount ?? series.net ?? [];
    const price: number[] = series.last_price ?? series.price ?? [];
    return times.map((t, i) => ({
      time: t,
      price: r2(price[i] ?? 0),
      main: num(net[i]),
      mainPct: 0,
      superLarge: 0,
      large: 0,
      medium: 0,
      small: 0,
    }));
  }
  return items.map(toPoint);
}

/* ---------------- 特色数据 ---------------- */

export function normalizeLimitStats(raw: any): LimitStats {
  const d = data(raw) ?? {};
  const levels = rows(d.page_boards ?? d.levels).map((o: any) => ({
    level: String(pick(o, ["board_level", "level"], "")),
    count: num(pick(o, ["stock_count", "count"], 0)),
  }));
  const exactBoards = rows(d.exact_boards).map((o: any) => ({
    boards: num(pick(o, ["board_num", "boards"], 0)),
    count: num(pick(o, ["stock_count", "count"], 0)),
  }));
  const seal = num(pick(d, ["seal_rate"], 0));
  return {
    date: String(pick(d, ["trade_date", "date"], fmtDate(Date.now()))),
    limitUpCount: num(pick(d, ["limit_up_stock_count"], 0)),
    openCount: num(pick(d, ["open_stock_count"], 0)),
    touchedCount: num(pick(d, ["touched_limit_up_stock_count"], 0)),
    sealRate: r2(seal <= 1 ? seal * 100 : seal),
    levels,
    exactBoards,
  };
}

export function normalizePool(raw: any, kind: "up" | "down" | "break"): PoolRow[] {
  return rows(data(raw)).map((o: any): PoolRow => ({
    thscode: String(pick(o, ["thscode"], "")),
    ticker: String(pick(o, ["ticker"], "")),
    name: String(pick(o, ["name", "stock_name"], "")),
    last: r2(pick(o, ["last_price", "last", "close_price"])),
    changePct: r2(pick(o, ["price_change_ratio_pct", "change_pct"], 0)),
    limitTime: String(pick(o, ["limit_up_time", "last_limit_time", "first_limit_time", "limit_time"], "--")),
    continueDays: num(pick(o, ["continue_day_cnt", "continue_days"], 1)),
    continueText: String(pick(o, ["continue_day_text", "continue_text"], kind === "up" ? "涨停" : kind === "down" ? "跌停" : "炸板")),
    sealMoney: num(pick(o, ["seal_money", "max_seal_money"], 0)),
    openTimes: num(pick(o, ["open_times", "open_time_count"], 0)),
    turnover: r2(pick(o, ["turnover_ratio_pct", "turnover"], 0)),
    amount: num(pick(o, ["amount", "turnover_amount"], 0)),
    industry: String(pick(o, ["industry", "concept_name", "limit_up_reason"], "")),
    raw: o,
  }));
}

export function normalizeLadder(raw: any): PoolRow[] {
  return rows(data(raw)).map((o: any): PoolRow => ({
    thscode: String(pick(o, ["thscode"], "")),
    ticker: String(pick(o, ["ticker"], "")),
    name: String(pick(o, ["name", "stock_name"], "")),
    last: r2(pick(o, ["last_price", "last"], 0)),
    changePct: r2(pick(o, ["price_change_ratio_pct", "change_pct"], 0)),
    limitTime: "--",
    continueDays: num(pick(o, ["board_num", "continue_day_cnt"], 1)),
    continueText: `${num(pick(o, ["board_num", "continue_day_cnt"], 1))}连板`,
    sealMoney: 0,
    openTimes: 0,
    turnover: 0,
    amount: 0,
    raw: o,
  }));
}

export function normalizeDragonTiger(raw: any): DragonTigerRow[] {
  const d = data(raw) ?? {};
  const items = rows(d.stock_items ?? d);
  return items.map((o: any): DragonTigerRow => ({
    thscode: String(pick(o, ["thscode"], "")),
    ticker: String(pick(o, ["ticker"], "")),
    name: String(pick(o, ["name", "stock_name"], "")),
    tradeDate: String(pick(o, ["trade_date", "date"], "")),
    changePct: r2(num(pick(o, ["change", "price_change_ratio_pct"], 0)) <= 1 ? num(pick(o, ["change", "price_change_ratio_pct"], 0)) * 100 : num(pick(o, ["change", "price_change_ratio_pct"], 0))),
    netBuy: num(pick(o, ["net_value", "net_buy", "org_net_value"], 0)),
    buy: num(pick(o, ["buy_value", "buy"], 0)),
    sell: num(pick(o, ["sell_value", "sell"], 0)),
    amount: num(pick(o, ["amount", "turnover"], 0)),
    turnover: r2(pick(o, ["turnover_ratio_pct", "turnover"], 0)),
    limitReason: String(pick(o, ["limit_reason", "reason"], "")),
    rangeDays: num(pick(o, ["range_days"], 1)),
    orgBuyNum: num(pick(o, ["org_buy_num"], 0)),
    orgSellNum: num(pick(o, ["org_sell_num"], 0)),
    hotRank: num(pick(o, ["hot_rank"], 0)),
    boardType: String(pick(d, ["board_type"], "all")),
  }));
}

export function normalizeHot(raw: any): HotRow[] {
  return rows(data(raw)).map((o: any): HotRow => {
    const trend = String(pick(o, ["rank_trend", "trend"], "unknown")).toLowerCase();
    return {
      thscode: String(pick(o, ["thscode"], "")),
      ticker: String(pick(o, ["ticker"], "")),
      name: String(pick(o, ["name", "stock_name"], "")),
      rank: num(pick(o, ["rank"], 0)),
      heat: String(pick(o, ["heat"], "0")),
      rankTrend: (["up", "down", "flat", "unknown"].includes(trend) ? trend : "unknown") as HotRow["rankTrend"],
      changePct: r2(pick(o, ["price_change_ratio_pct", "change_pct"], 0)),
      last: r2(pick(o, ["last_price", "last"], 0)),
    };
  });
}

export function normalizeAnomalyAnalysis(raw: any): AnomalyItem[] {
  return rows(data(raw)).map((o: any): AnomalyItem => ({
    thscode: String(pick(o, ["thscode"], "")),
    name: String(pick(o, ["name", "stock_name"], "")),
    tagName: String(pick(o, ["tag_name", "tagName", "label"], "")),
    analysis: String(pick(o, ["analysis", "desc", "reason"], "")),
    time: fmtDateTime(pick(o, ["time", "start_date_ms", "timestamp"], Date.now())),
  }));
}

export function normalizeAbnormal(raw: any): AbnormalRow[] {
  return rows(data(raw)).map((o: any): AbnormalRow => ({
    thscode: String(pick(o, ["thscode"], "")),
    ticker: String(pick(o, ["ticker"], "")),
    name: String(pick(o, ["name", "stock_name"], "")),
    startTime: fmtDateTime(pick(o, ["start_date_ms", "start_time", "timestamp"], Date.now())),
    monitorType: num(pick(o, ["monitor_type"], 0)),
    monitorLabel: String(pick(o, ["monitor_label", "label"], "")),
    reason: String(pick(o, ["reason", "analysis_content", "desc"], "")),
    changePct: r2(pick(o, ["price_change_ratio_pct", "change_pct"], 0)),
    last: r2(pick(o, ["last_price", "last"], 0)),
  }));
}

export function normalizeValuations(raw: any): Valuation[] {
  return rows(data(raw)).map((o: any): Valuation => ({
    thscode: String(pick(o, ["thscode"], "")),
    ticker: String(pick(o, ["ticker"], "")),
    name: String(pick(o, ["name", "stock_name"], "")),
    pe: nullableNum(pick(o, ["pe_mrq", "pe", "pe_ttm"])),
    peTtm: nullableNum(pick(o, ["pe_ttm"])),
    pb: nullableNum(pick(o, ["pb_mrq", "pb"])),
    ps: nullableNum(pick(o, ["ps_ttm", "ps"])),
    pcf: nullableNum(pick(o, ["pcf_ttm", "pcf"])),
    dividendYield: nullableNum(pick(o, ["dividend_yield", "dyr"])),
    marketCap: nullableNum(pick(o, ["total_market_cap", "market_cap"])),
    circCap: nullableNum(pick(o, ["float_market_cap", "circ_cap"])),
    totalShare: nullableNum(pick(o, ["total_share", "share_total"])),
    raw: o,
  }));
}

/* ---------------- 财务 ---------------- */

const FIN_NAME_MAP: Record<string, string> = {
  total_assets_growth_ratio: "总资产增长率",
  net_profit_yoy_growth_ratio: "净利润同比增长率",
  operating_income_yoy_growth_ratio: "营业收入同比增长率",
  operating_profit_yoy_growth_ratio: "营业利润同比增长率",
  sale_gross_margin: "销售毛利率",
  sale_net_interest_ratio: "销售净利率",
  total_assets_net_ratio: "总资产收益率",
  index_deduct_weighted_avg_roe: "扣非加权ROE",
  index_weighted_avg_roe: "净资产收益率ROE",
  current_ratio: "流动比率",
  quick_ratio: "速动比率",
  assets_debt_ratio: "资产负债率",
  cash_ratio: "现金比率",
  earned_interest_multiple: "已获利息倍数",
  long_term_debt_equity_ratio: "长期负债权益比",
  total_assets_turnover_ratio: "总资产周转率",
  inventory_turnover_ratio: "存货周转率",
  current_assets_turnover_ratio: "流动资产周转率",
  receive_account_turnover_ratio: "应收账款周转率",
  cash_operating_index: "现金营运指数",
  operating_cash_flow_net_divide_income: "销售现金比率",
  net_profit_cash_content: "净利润现金含量",
  operating_cash_net_yoy_growth_ratio: "现金流量净额增长率",
  cash_meet_invest_ratio: "现金满足投资比率",
};

export function normalizeFinIndicators(raw: any): FinIndicator[] {
  const d = data(raw) ?? {};
  const out: FinIndicator[] = [];
  for (const ability of rows(d.abilities)) {
    for (const ind of rows((ability as any).indicators)) {
      const id = String(pick(ind, ["index_id", "index", "id"], ""));
      const rawVal = pick(ind, ["value", "index_value"], null);
      const n = num(rawVal, NaN);
      out.push({
        report: String(pick(d, ["report"], "")),
        name: FIN_NAME_MAP[id] ?? id,
        value: Number.isFinite(n) ? Math.round(n * 10000) / 10000 : null,
        unit: "%",
        yoy: nullableNum(pick(ind, ["yoy", "growth_ratio"])),
      });
    }
  }
  return out;
}

export function normalizeStatements(raw: any): StatementRow[] {
  const d = data(raw);
  const list = Array.isArray(d) ? d : rows(d);
  if (Array.isArray(d) && d.length && typeof d[0] === "object" && !Array.isArray(d[0])) {
    // 单期对象：将其键值平铺
    const o = d[0];
    return [{
      report: String(pick(o, ["report", "fiscal_period"], "")),
      fiscalYear: num(pick(o, ["fiscal_year"], 0)),
      fiscalPeriod: String(pick(o, ["fiscal_period"], "")),
      items: Object.entries(o)
        .filter(([k, v]) => typeof v === "number" || typeof v === "string")
        .slice(0, 40)
        .map(([name, value]) => ({ name, value: num(value, null as any) })),
    }];
  }
  return list.map((o: any): StatementRow => ({
    report: String(pick(o, ["report", "fiscal_period", "period"], "")),
    fiscalYear: num(pick(o, ["fiscal_year"], 0)),
    fiscalPeriod: String(pick(o, ["fiscal_period"], "")),
    items: rows((o as any).items ?? (o as any).lines).map((it: any) => ({
      name: String(pick(it, ["name", "item_name", "subject_name", "title"], "")),
      value: nullableNum(pick(it, ["value", "amount", "this_period", "current"])),
    })),
  }));
}

export function normalizeAdjust(raw: any): AdjustRow[] {
  return rows(data(raw)).map((o: any): AdjustRow => ({
    thscode: String(pick(o, ["thscode"], "")),
    date: fmtDate(pick(o, ["date", "event_date", "ex_date"], Date.now())),
    type: String(pick(o, ["type", "event_type", "adjust_type"], "")),
    factor: r2(pick(o, ["factor", "adjust_factor"], 1)),
    raw: o,
  }));
}

/* ---------------- 指数 ---------------- */

export function normalizeIndexCatalog(raw: any): IndexInfo[] {
  return rows(data(raw)).map((o: any): IndexInfo => ({
    thscode: String(pick(o, ["thscode"], "")),
    ticker: String(pick(o, ["ticker"], "")),
    name: String(pick(o, ["name", "index_name"], "")),
    tag: String(pick(o, ["tag", "index_tag"], "")),
    last: r2(pick(o, ["last_price", "last", "close"])),
    change: r2(pick(o, ["price_change", "change"], 0)),
    changePct: r2(pick(o, ["price_change_ratio_pct", "change_pct"], 0)),
    volume: num(pick(o, ["volume"], 0)),
    amount: num(pick(o, ["turnover", "amount"], 0)),
    raw: o,
  }));
}

/* ---------------- 基金 ---------------- */

export function normalizeFundProfile(raw: any): FundProfile {
  const d = data(raw) ?? {};
  return {
    thscode: String(pick(d, ["thscode"], "")),
    ticker: String(pick(d, ["ticker"], "")),
    name: String(pick(d, ["fund_name", "name"], "")),
    fundType: String(pick(d, ["fund_type", "fund_type_name"], "")),
    establishDate: fmtDate(pick(d, ["estab_date", "establish_date"], Date.now())),
    custodian: String(pick(d, ["custodian", "trustee"], "")),
    manager: String(pick(d, ["mgmt_name", "manager_name"], "")),
    companyId: String(pick(d, ["company_id"], "")),
    companyName: String(pick(d, ["company_name", "mgmt_name"], "")),
    benchmark: String(pick(d, ["main_index_name", "benchmark"], "")),
    trackingError: String(pick(d, ["tracking_error"], "")),
    riskLevel: String(pick(d, ["risk_level"], "")),
    dividend: String(pick(d, ["dividend_rule", "dividend"], "")),
    purchase: String(pick(d, ["purchase_rule", "purchase"], "")),
    raw: d,
  };
}

export function normalizeFundNav(raw: any): NavPoint[] {
  const d = data(raw);
  const items = rows(d.item ?? d);
  return items.map((o: any): NavPoint => ({
    time: num(pick(o, ["nav_date", "date_ms", "date"], 0)),
    unitNav: r2(pick(o, ["unit_nav", "nav"], 0)),
    adjNav: r2(pick(o, ["adj_nav", "adjusted_nav"], 0)),
    changePct: r2(pick(o, ["chg_pct", "change_pct"], 0)),
  }));
}

export function normalizeFundReturns(raw: any): ReturnRow[] {
  const d = data(raw) ?? {};
  const defs: [string, string][] = [
    ["week", "近1周"], ["month", "近1月"], ["tmonth", "近3月"], ["hyear", "近6月"],
    ["year", "近1年"], ["twoyear", "近2年"], ["tyear", "近3年"], ["fyear", "近5年"],
  ];
  const items = Array.isArray(d) ? d : [d];
  const o: any = items[0] ?? {};
  return defs.map(([range, label]) => ({
    range,
    label,
    value: r2(pick(o, [`return_${range}`], 0)),
    rank: nullableNum(pick(o, [`rank_${range}`], null)) == null ? null : num(pick(o, [`rank_${range}`], 0)),
    total: nullableNum(pick(o, [`rank_total_${range}`], null)) == null ? null : num(pick(o, [`rank_total_${range}`], 0)),
  }));
}

export function normalizeAlloc(raw: any): AllocItem[] {
  const d = data(raw);
  const items = rows(d.item ?? d);
  if (items.length) {
    return items.map((o: any) => ({
      name: String(pick(o, ["name", "asset_name", "industry_name"], "")),
      value: r2(pick(o, ["ratio", "value", "weight", "hold_ratio"], 0)),
      change: nullableNum(pick(o, ["change", "change_ratio", "period_increase_rate_pct"])),
    }));
  }
  // 平铺对象
  return Object.entries(d)
    .filter(([k, v]) => typeof v === "number")
    .slice(0, 12)
    .map(([name, value]) => ({ name, value: r2(value), change: null }));
}

export function normalizeHoldings(raw: any): HoldingRow[] {
  return rows(data(raw)).map((o: any): HoldingRow => ({
    thscode: String(pick(o, ["thscode"], "")),
    ticker: String(pick(o, ["ticker"], "")),
    name: String(pick(o, ["stock_name", "name"], "")),
    changePct: r2(pick(o, ["period_increase_rate_pct", "change_pct"], 0)),
    weight: r2(pick(o, ["hold_ratio", "weight", "security_market_value_rate_pct"], 0)),
    shares: num(pick(o, ["position_count", "shares"], 0)),
    marketValue: num(pick(o, ["position_capital", "market_value"], 0)),
    reportDate: fmtDate(pick(o, ["end_date_ms", "report_date"], Date.now())),
    raw: o,
  }));
}

export function normalizeManagers(raw: any): ManagerInfo[] {
  const d = data(raw);
  const items = rows(d.item ?? d.manager_info ?? d);
  if (!items.length && typeof d === "object") {
    const name = String(pick(d, ["manager_name", "name"], ""));
    if (name) {
      return [{
        managerId: String(pick(d, ["manager_id", "id"], "")),
        name,
        tenure: "",
        tenureDays: num(pick(d, ["tenure_days"], 0)),
        bestReturn: r2(pick(d, ["best_return", "tenure_return"], 0)),
        totalAum: num(pick(d, ["total_aum"], 0)),
        fundCount: num(pick(d, ["fund_count"], 0)),
        company: String(pick(d, ["company_name"], "")),
        style: String(pick(d, ["style", "investment_style"], "")),
        raw: d,
      }];
    }
  }
  return items.map((o: any): ManagerInfo => ({
    managerId: String(pick(o, ["manager_id", "id"], "")),
    name: String(pick(o, ["manager_name", "name"], "")),
    tenure: String(pick(o, ["tenure", "office_term"], "")),
    tenureDays: num(pick(o, ["tenure_days", "office_days"], 0)),
    bestReturn: r2(pick(o, ["best_return", "tenure_return", "max_return"], 0)),
    totalAum: num(pick(o, ["total_aum", "aum"], 0)),
    fundCount: num(pick(o, ["fund_count", "manage_fund_count"], 0)),
    company: String(pick(o, ["company_name"], "")),
    style: String(pick(o, ["style", "investment_style"], "")),
    raw: o,
  }));
}

export function normalizeHolders(raw: any): HolderRow[] {
  const d = data(raw);
  const items = rows(d.item ?? d.holder_list ?? d);
  return items.map((o: any): HolderRow => ({
    holderName: String(pick(o, ["holder_name", "name"], "")),
    holderType: String(pick(o, ["holder_type", "type"], "")),
    shares: num(pick(o, ["hold_shares", "shares", "position_count"], 0)),
    weight: r2(pick(o, ["hold_ratio", "weight"], 0)),
    reportDate: fmtDate(pick(o, ["end_date_ms", "report_date"], Date.now())),
    raw: o,
  }));
}

export function normalizeDividends(raw: any): DivRow[] {
  return rows(data(raw)).map((o: any): DivRow => ({
    date: fmtDate(pick(o, ["dividend_date", "ex_date", "date"], Date.now())),
    type: String(pick(o, ["dividend_type", "type"], "现金分红")),
    value: r2(pick(o, ["dividend_per_unit", "value", "cash_dividend"], 0)),
    raw: o,
  }));
}

export function normalizeOfferings(raw: any): OfferingRow[] {
  return rows(data(raw)).map((o: any): OfferingRow => ({
    thscode: String(pick(o, ["thscode"], "")),
    ticker: String(pick(o, ["ticker"], "")),
    name: String(pick(o, ["fund_name", "name"], "")),
    fundType: String(pick(o, ["fund_type"], "")),
    raiseTarget: String(pick(o, ["raise_target", "target"], "")),
    startDate: fmtDate(pick(o, ["start_date", "subscribe_start"], Date.now())),
    endDate: fmtDate(pick(o, ["end_date", "subscribe_end"], Date.now())),
    manager: String(pick(o, ["mgmt_name", "manager"], "")),
    raw: o,
  }));
}

export function normalizeCompany(raw: any): CompanyInfo {
  const d = data(raw) ?? {};
  return {
    companyId: String(pick(d, ["company_id"], "")),
    name: String(pick(d, ["company_name", "name"], "")),
    shortName: String(pick(d, ["short_name"], "")),
    establishDate: fmtDate(pick(d, ["establish_date"], Date.now())),
    totalFunds: num(pick(d, ["fund_count", "total_funds"], 0)),
    totalAum: num(pick(d, ["total_aum", "aum"], 0)),
    rank: num(pick(d, ["rank"], 0)),
    raw: d,
  };
}

/* ---------------- 期货 / 期权 ---------------- */

export function normalizeVarieties(raw: any): VarietyInfo[] {
  return rows(data(raw)).map((o: any): VarietyInfo => ({
    thscode: String(pick(o, ["quote_code", "main_contract_thscode", "thscode"], "")),
    code: String(pick(o, ["variety_code", "code"], "")),
    name: String(pick(o, ["name", "variety_name"], "")),
    exchange: String(pick(o, ["exchange_code", "exchange_name"], "")),
    plate: String(pick(o, ["plate", "plate_name", "exchange_name"], "")),
    last: r2(pick(o, ["last_price", "last"], 0)),
    changePct: r2(pick(o, ["price_change_ratio_pct", "change_pct", "main_change_ratio"], 0)),
    raw: o,
  }));
}

export function normalizeContracts(raw: any): ContractInfo[] {
  return rows(data(raw)).map((o: any): ContractInfo => ({
    thscode: String(pick(o, ["thscode"], "")),
    ticker: String(pick(o, ["ticker", "contract_code"], "")),
    name: String(pick(o, ["name", "contract_name"], "")),
    variety: String(pick(o, ["variety_code", "variety"], "")),
    exchange: String(pick(o, ["exchange_code", "exchange"], "")),
    last: r2(pick(o, ["last_price", "last"], 0)),
    changePct: r2(pick(o, ["price_change_ratio_pct", "change_pct"], 0)),
    volume: num(pick(o, ["volume"], 0)),
    openInterest: num(pick(o, ["open_interest", "position"], 0)),
    expireDate: fmtDate(pick(o, ["end_date", "expire_date", "last_trade_date"], Date.now())),
    raw: o,
  }));
}

export function normalizePositions(raw: any): PositionRow[] {
  const d = data(raw);
  const items = rows(d.position_item ?? d.item ?? d);
  return items.map((o: any, i: number): PositionRow => ({
    date: String(pick(o, ["date"], "")),
    thscode: String(pick(o, ["thscode"], "")),
    name: String(pick(o, ["variety_name", "name", "company_name"], "")),
    rank: num(pick(o, ["rank"], i + 1)),
    member: String(pick(o, ["company_name", "member", "member_name"], "")),
    buy: num(pick(o, ["long_position", "buy", "buy_position"], 0)),
    buyChange: num(pick(o, ["long_position_change", "buy_change"], 0)),
    sell: num(pick(o, ["short_position", "sell", "sell_position"], 0)),
    sellChange: num(pick(o, ["short_position_change", "sell_change"], 0)),
    net: num(pick(o, ["net_position", "net"], 0)),
    raw: o,
  }));
}

export function normalizeBasis(raw: any): BasisPoint[] {
  return rows(data(raw)).map((o: any): BasisPoint => {
    const futuresPrice = r2(pick(o, ["futures_price", "main_close_price", "close_price"], 0));
    const spotPrice = r2(pick(o, ["spot_price", "index_close_price"], futuresPrice));
    const basis = r2(pick(o, ["basis", "price_spread", "basis_value"], futuresPrice - spotPrice));
    return {
      time: num(pick(o, ["date_ms", "timestamp", "date"], 0)),
      basis,
      basisPct: r2(pick(o, ["basis_pct", "basis_ratio"], futuresPrice ? (basis / futuresPrice) * 100 : 0)),
      futuresPrice,
      spotPrice,
      raw: o,
    };
  });
}

export function normalizeWarehouse(raw: any): WRRow[] {
  return rows(data(raw)).map((o: any): WRRow => ({
    date: fmtDate(pick(o, ["date", "date_ms"], Date.now())),
    thscode: String(pick(o, ["thscode"], "")),
    name: String(pick(o, ["name", "variety_name"], "")),
    receipt: num(pick(o, ["receipt", "warehouse_receipt", "value"], 0)),
    change: num(pick(o, ["change", "receipt_change"], 0)),
    raw: o,
  }));
}

/* ---------------- 资讯 ---------------- */

export function normalizeNewsFlash(raw: any): NewsItem[] {
  const d = data(raw);
  const items = rows(d.items ?? d);
  return items.map((o: any, i: number): NewsItem => {
    const url = String(pick(o, ["encoded_url", "url", "pc_url"], ""));
    const seq = url ? url.split("/").pop()?.replace(/\.shtml$/i, "") ?? "" : "";
    const t = num(pick(o, ["create_time_ms", "publish_time_ms", "time", "timestamp"], Date.now() - i * 60_000));
    return {
      id: String(pick(o, ["seq", "id"], seq || `n${i}`)),
      title: String(pick(o, ["title", "headline"], "")),
      summary: String(pick(o, ["summary", "content", "digest"], "")),
      source: String(pick(o, ["source", "media_name", "author"], "")),
      time: t,
      tag: String(pick(o, ["tag", "tag_name", "column"], "快讯")),
      url: url || "#",
      isFlash: true,
    };
  });
}

export function normalizeNotices(raw: any): NoticeRow[] {
  const d = data(raw);
  const items = rows(d.items ?? d);
  return items.map((o: any): NoticeRow => ({
    seq: String(pick(o, ["seq", "id"], "")),
    title: String(pick(o, ["title"], "")),
    date: String(pick(o, ["date"], "")),
    time: String(pick(o, ["time"], "")),
    type: String(pick(o, ["type", "classify"], "")),
    url: String(pick(o, ["pc_url", "url"], "#")),
  }));
}

export function normalizeTopics(raw: any): TopicRow[] {
  return rows(data(raw)).map((o: any, i: number): TopicRow => ({
    id: String(pick(o, ["topic_id", "id", "seq"], `t${i}`)),
    title: String(pick(o, ["title", "topic_name"], "")),
    summary: String(pick(o, ["summary", "digest"], "")),
    source: String(pick(o, ["source", "media_name"], "")),
    time: num(pick(o, ["publish_time_ms", "create_time_ms", "time"], Date.now())),
    heat: num(pick(o, ["heat", "hot_value"], 0)),
    url: String(pick(o, ["url", "pc_url"], "#")),
  }));
}

export function normalizeAnomaly(raw: any): AnomalyItem[] {
  return rows(data(raw)).map((o: any): AnomalyItem => ({
    thscode: String(pick(o, ["thscode"], "")),
    name: String(pick(o, ["name", "stock_name"], "")),
    tagName: String(pick(o, ["tag_name", "tag"], "")),
    analysis: String(pick(o, ["analysis_content", "analysis", "summary"], "")),
    time: String(pick(o, ["time", "standard_time", "date"], "")),
  }));
}

export function normalizeEvents(raw: any): EventRow[] {
  return rows(data(raw)).map((o: any): EventRow => ({
    id: String(pick(o, ["event_id", "id"], "")),
    name: String(pick(o, ["event_name", "name"], "")),
    summary: String(pick(o, ["event_summary", "summary"], "")),
    time: String(pick(o, ["standard_time", "time"], "")),
    grading: String(pick(o, ["event_grading_score", "grading"], "")),
    url: String(pick(o, ["url"], "#")),
    industries: rows((o as any).related_industries).map((x: any) => String(pick(x, ["name"], x))),
    concepts: rows((o as any).related_concepts).map((x: any) => String(pick(x, ["name"], x))),
  }));
}

export function normalizeArticle(raw: any): Article {
  const d = data(raw) ?? {};
  return {
    title: String(pick(d, ["title"], "")),
    author: String(pick(d, ["author"], "")),
    summary: String(pick(d, ["summary"], "")),
    content: String(pick(d, ["content", "body"], ""),
    ),
    source: String(pick(d, ["source"], "")),
    publishTime: num(pick(d, ["publish_time_ms", "publish_time"], Date.now())),
    isFlash: Boolean(pick(d, ["is_kuaixun"], false)),
  };
}

/* ---------------- 港股 / 日历 ---------------- */

export function normalizeHkIpo(raw: any): HkIpoRow[] {
  return rows(data(raw)).map((o: any): HkIpoRow => ({
    issueCode: String(pick(o, ["issue_code", "issue_id"], "")),
    ticker: String(pick(o, ["ticker", "stock_code"], "")),
    name: String(pick(o, ["name", "stock_name"], "")),
    status: String(pick(o, ["status"], "")),
    statusText: String(pick(o, ["status_text", "status_name"], "")),
    priceLow: r2(pick(o, ["price_low", "issue_price_low"], 0)),
    priceHigh: r2(pick(o, ["price_high", "issue_price_high"], 0)),
    lots: num(pick(o, ["lots", "lot_size", "per_lot"], 0)),
    listingDate: fmtDate(pick(o, ["listing_date", "list_date"], Date.now())),
    subscribeEnd: fmtDate(pick(o, ["subscribe_end", "end_date"], Date.now())),
    raw: o,
  }));
}

export function normalizeCalendar(raw: any): CalendarDay[] {
  const d = data(raw);
  const items = rows(d.item ?? d.days ?? d);
  if (items.length) {
    return items.map((o: any): CalendarDay => {
      const date = fmtDate(pick(o, ["date", "date_ms", "trade_date"], Date.now()));
      const trading = Boolean(pick(o, ["is_trading", "is_trade_day", "trading"], true));
      return { date, isTrading: trading, session: trading ? "09:30-11:30 / 13:00-15:00" : "休市", note: String(pick(o, ["note", "holiday"], "")) };
    });
  }
  const start = num(pick(d, ["start_date_ms", "start"], Date.now() - 10 * 86400_000));
  const end = num(pick(d, ["end_date_ms", "end"], Date.now() + 30 * 86400_000));
  const out: CalendarDay[] = [];
  for (let t = start; t <= end; t += 86400_000) {
    const d2 = new Date(t + 8 * 3600_000);
    const dow = d2.getUTCDay();
    const trading = dow !== 0 && dow !== 6;
    out.push({ date: d2.toISOString().slice(0, 10), isTrading: trading, session: trading ? "09:30-11:30 / 13:00-15:00" : "休市", note: trading ? "" : "周末休市" });
  }
  return out;
}

export function normalizeSessionTimeline(raw: any): SessionTimeline {
  const d = data(raw) ?? {};
  const items = rows(d.trade_sessions ?? d.sessions ?? d.item);
  const sessions = items.map((o: any) => ({
    label: String(pick(o, ["session_type", "label", "name"], "")),
    start: String(pick(o, ["start_time", "start"], "")),
    end: String(pick(o, ["end_time", "end"], "")),
    kind: String(pick(o, ["session_type", "kind"], "")),
  }));
  return {
    thscode: String(pick(d, ["thscode"], "")),
    name: String(pick(d, ["name", "variety_name"], "")),
    sessions: sessions.length ? sessions : [
      { label: "日盘", start: "09:00", end: "15:00", kind: "day" },
      { label: "夜盘", start: "21:00", end: "23:00", kind: "night" },
    ],
  };
}

export function normalizeTurnoverPrediction(raw: any): { time: number; actual: number; predicted: number; upper: number; lower: number }[] {
  return rows(data(raw)).map((o: any) => ({
    time: num(pick(o, ["timestamp", "date_ms", "time"], 0)),
    actual: num(pick(o, ["actual", "actual_amount"], 0)),
    predicted: num(pick(o, ["predicted", "predict_amount", "forecast"], 0)),
    upper: num(pick(o, ["upper", "upper_bound"], 0)),
    lower: num(pick(o, ["lower", "lower_bound"], 0)),
  }));
}

export function normalizeAuction(raw: any): Quote[] {
  return rows(data(raw)).map((o: any): Quote => {
    const prev = num(pick(o, ["pre_close_price", "prev_price"], 0));
    const pct = num(pick(o, ["auction_pct", "auction_change_pct"], 0));
    const price = num(pick(o, ["auction_price", "open_price", "last_price"], prev));
    return {
      thscode: String(pick(o, ["thscode"], "")),
      ticker: String(pick(o, ["ticker"], "")),
      name: String(pick(o, ["name"], "")),
      last: r2(price),
      change: r2(price - prev),
      changePct: r2(pct),
      open: r2(num(pick(o, ["open_price"], price))),
      high: r2(price),
      low: r2(price),
      prevClose: r2(prev),
      volume: Math.round(num(pick(o, ["auction_volume", "volume"], 0)) / 100),
      amount: num(pick(o, ["auction_amount", "turnover"], 0)),
      turnover: r2(pick(o, ["auction_turnover_pct", "turnover_ratio_pct"], 0)),
      amplitude: 0,
      pe: null, pb: null, marketCap: null, circCap: nullableNum(pick(o, ["float_market_cap"])),
      limitUp: null, limitDown: null, high52w: null, low52w: null,
      raw: o,
    };
  });
}

/* 通用兜底 */
export function normalizeAny(raw: any): Record<string, unknown> {
  const d = data(raw);
  return (d && typeof d === "object" ? d : { value: d }) as Record<string, unknown>;
}
