// 真实 API 响应 → 视图模型。字段依据上游接口实测契约对齐。
import type {
  Quote, Candle, FlowPoint, PoolRow, LimitStats, DragonTigerRow, HotRow,
  AbnormalRow, Valuation, FinIndicator, StatementRow, AdjustRow, IndexInfo,
  FundProfile, NavPoint, ReturnRow, AllocItem, HoldingRow, ManagerInfo, HolderRow,
  DivRow, OfferingRow, CompanyInfo, VarietyInfo, ContractInfo, TickPoint,
  PositionRow, BasisPoint, WRRow, NewsItem, NoticeRow, TopicRow, AnomalyItem,
  EventRow, Article, HkIpoRow, CalendarDay, SessionTimeline,
  StockInstitutionRow, AuctionOppRow, DeptClassicInfo, HkAppRow, NoticeDetail,
  FinTablePeriod, BacktestData, DiagYearScore, HolderStructure, StockSectorMembership,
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
  if (!v || typeof v !== "object") return [];
  if (Array.isArray(v.item)) return v.item;
  if (Array.isArray(v.items)) return v.items;
  if (Array.isArray(v.data)) return v.data;
  return [];
};

const data = (raw: any) => raw?.data ?? raw;

/** data.item 数组首项或单对象解包（fund 域多为 item: [obj]） */
const firstObj = (raw: any): any => {
  const d = data(raw);
  if (Array.isArray(d)) return d[0] ?? {};
  if (Array.isArray(d?.item)) return d.item[0] ?? {};
  return d && typeof d === "object" ? d : {};
};

const r2 = (v: any) => {
  const n = num(v, NaN);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
};

const nullableNum = (v: any): number | null => {
  const n = num(v, NaN);
  return Number.isFinite(n) ? n : null;
};

/** 支持毫秒时间戳、yyyy-MM-dd、yyyyMMdd 等 */
function toMs(v: unknown): number {
  const n = num(v, NaN);
  if (Number.isFinite(n) && n > 10000000000) return n;
  if (typeof v === "string") {
    const s = v.trim();
    if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(s)) return Date.parse(`${s.slice(0, 19).replace(" ", "T")}+08:00`);
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return Date.parse(`${s.slice(0, 10)}T00:00:00+08:00`);
    if (/^\d{8}$/.test(s)) return Date.parse(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}T00:00:00+08:00`);
  }
  return n > 0 ? n : 0;
}

const fmtDateSafe = (v: unknown) => {
  const t = toMs(v);
  return t ? fmtDate(t) : "--";
};

const fmtDateTimeSafe = (v: unknown) => {
  const t = toMs(v);
  return t ? fmtDateTime(t) : "--";
};

/* ---------------- 行情 ---------------- */

export function normalizeSnapshot(raw: any): Quote[] {
  return rows(data(raw)).map((o: any): Quote => {
    const last = num(pick(o, ["last_price", "last", "price", "close_price"]));
    const prev = num(pick(o, ["prev_price", "prev_close", "pre_close_price", "pre_close"]));
    const high = num(pick(o, ["high_price", "high"]));
    const low = num(pick(o, ["low_price", "low"]));
    const ampRaw = pick(o, ["price_amplitude_ratio_pct", "amplitude"], null);
    return {
      thscode: String(pick(o, ["thscode"], "")),
      ticker: String(pick(o, ["ticker"], String(pick(o, ["thscode"], "")).split(".")[0])),
      name: String(pick(o, ["name", "stock_name", "short_name", "fund_name"], "")),
      last: r2(last),
      change: r2(pick(o, ["price_change", "change"], last - prev)),
      changePct: r2(pick(o, ["price_change_ratio_pct", "change_pct", "change_ratio_pct"], prev ? ((last - prev) / prev) * 100 : 0)),
      open: r2(pick(o, ["open_price", "open"])),
      high: r2(high),
      low: r2(low),
      prevClose: r2(prev),
      volume: Math.round(num(pick(o, ["volume"], 0)) / 100),
      amount: num(pick(o, ["turnover", "amount"], 0)),
      turnover: r2(pick(o, ["turnover_ratio_pct", "turnover_ratio", "turnover_rate"], 0)),
      amplitude: ampRaw != null ? r2(ampRaw) : prev ? r2(((high - low) / prev) * 100) : 0,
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

/** 为不含名称的快照结果回填名称映射 */
export function attachNames<T extends { thscode: string; name: string }>(list: T[], names: Map<string, string> | Record<string, string>): T[] {
  return list.map((q) => {
    if (q.name) return q;
    const n = names instanceof Map ? names.get(q.thscode) : names[q.thscode];
    return n ? { ...q, name: n } : q;
  });
}

export function normalizeKline(raw: any): Candle[] {
  return rows(data(raw))
    .map((o: any): Candle => ({
      time: toMs(pick(o, ["date_ms", "timestamp", "time", "end_date_ms"])),
      open: num(pick(o, ["open_price", "open"]), 0),
      high: num(pick(o, ["high_price", "high"]), 0),
      low: num(pick(o, ["low_price", "low"]), 0),
      close: num(pick(o, ["close_price", "close", "last_price"]), 0),
      volume: num(pick(o, ["volume"], 0)),
      amount: num(pick(o, ["turnover", "amount"], 0)),
    }))
    .filter((c) => c.time > 0)
    .sort((a, b) => a.time - b.time);
}

export function normalizeIntraday(raw: any): TickPoint[] {
  return rows(data(raw))
    .filter((o) => pick(o, ["price", "last_price"], null) != null && num(pick(o, ["price", "last_price"], 0)) > 0)
    .map((o: any): TickPoint => ({
      time: toMs(pick(o, ["timestamp", "time", "date_ms"])),
      price: num(pick(o, ["price", "last_price"]), 0),
      avgPrice: num(pick(o, ["avg_price", "average_price", "vwap"], pick(o, ["price", "last_price"], 0)), 0),
      volume: num(pick(o, ["volume"], 0)),
      openInterest: num(pick(o, ["open_interest", "position", "hold"], 0)),
    }))
    .filter((t) => t.time > 0)
    .sort((a, b) => a.time - b.time);
}

export function normalizeFlow(raw: any): FlowPoint[] {
  const d = data(raw);
  const items = rows(d);
  return items.map((o: any, i: number): FlowPoint => ({
    time: toMs(pick(o, ["date_ms", "timestamp", "time"], i)),
    price: num(pick(o, ["last_price", "price"], 0)),
    main: num(pick(o, ["net_amount", "main", "net"], 0)),
    mainPct: r2(pick(o, ["net_rate", "main_pct"], 0)),
    superLarge: num(pick(o, ["super_large", "superLarge"], 0)),
    large: num(pick(o, ["large"], 0)),
    medium: num(pick(o, ["medium"], 0)),
    small: num(pick(o, ["small"], 0)),
  }));
}

/* ---------------- 特色数据 ---------------- */

const LEVEL_LABEL: Record<string, string> = {
  one: "首板", two: "二板", three: "三板", four: "四板", five: "五板", five_plus: "五板及以上", six: "六板", high: "高位板",
};

export function normalizeLimitStats(raw: any): LimitStats {
  const d = data(raw) ?? {};
  const levels = rows(d.page_boards).map((o: any) => ({
    level: LEVEL_LABEL[String(pick(o, ["board_level"], ""))] ?? String(pick(o, ["board_level"], "")),
    count: num(pick(o, ["stock_count"], 0)),
  }));
  const exactBoards = rows(d.exact_boards)
    .map((o: any) => ({ boards: num(pick(o, ["board_num"], 0)), count: num(pick(o, ["stock_count"], 0)) }))
    .sort((a, b) => b.boards - a.boards);
  const seal = num(pick(d, ["seal_rate"], 0));
  return {
    date: String(pick(d, ["trade_date", "date"], "")),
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
    last: num(pick(o, ["last_price", "last", "close_price"]), 0),
    changePct: r2(pick(o, ["price_change_ratio_pct", "change_pct"], 0)),
    limitTime: String(pick(o, ["limit_up_time", "last_limit_time", "first_limit_time", "limit_time"], "--")),
    continueDays: num(pick(o, ["continue_day_cnt", "continue_days"], 1)),
    continueText: String(pick(o, ["continue_day_text", "continue_text"], kind === "up" ? "涨停" : kind === "down" ? "跌停" : "炸板")),
    sealMoney: num(pick(o, ["seal_money", "max_seal_money"], 0)),
    openTimes: num(pick(o, ["open_times", "open_time_count"], 0)),
    turnover: r2(pick(o, ["turnover_ratio_pct", "turnover_rate"], 0)),
    amount: num(pick(o, ["amount", "turnover"], 0)),
    industry: String(pick(o, ["limit_up_reason", "industry", "concept_name"], "")),
    raw: o,
  }));
}

/** 连板天梯：data.item = [{ date, boards: { two_board: [...], ... } }] 展平 */
export function normalizeLadder(raw: any): PoolRow[] {
  const out: PoolRow[] = [];
  for (const day of rows(data(raw))) {
    const date = String(day?.date ?? "");
    const boards = day?.boards && typeof day.boards === "object" ? day.boards : {};
    for (const [bk, list] of Object.entries(boards)) {
      if (!Array.isArray(list)) continue;
      for (const o of list) {
        const bnum = num(pick(o, ["board_num"], 1), 1);
        out.push({
          thscode: String(o?.thscode ?? ""),
          ticker: String(o?.ticker ?? ""),
          name: String(o?.name ?? ""),
          last: 0,
          changePct: 0,
          limitTime: date,
          continueDays: bnum,
          continueText: bnum >= 2 ? `${bnum}连板` : "首板",
          sealMoney: 0,
          openTimes: 0,
          turnover: 0,
          amount: 0,
          tradeDate: date,
          industry: bk,
        });
      }
    }
  }
  return out.sort((a, b) => b.continueDays - a.continueDays);
}

export function normalizeDragonTiger(raw: any): DragonTigerRow[] {
  const d = data(raw) ?? {};
  const items = rows(d.stock_items ?? d);
  return items.map((o: any): DragonTigerRow => {
    const chg = num(pick(o, ["change", "change_ratio"], 0));
    return {
      thscode: String(pick(o, ["thscode"], "")),
      ticker: String(pick(o, ["ticker"], "")),
      name: String(pick(o, ["name", "stock_name"], "")),
      tradeDate: String(pick(o, ["trade_date", "date"], d.trade_date ?? "")),
      changePct: r2(chg <= 1 && chg >= -1 ? chg * 100 : chg),
      netBuy: num(pick(o, ["net_value", "net_buy_amount"], 0)),
      buy: num(pick(o, ["buy_value", "buy"], 0)),
      sell: num(pick(o, ["sell_value", "sell"], 0)),
      amount: num(pick(o, ["amount", "turnover"], 0)),
      turnover: r2(pick(o, ["turnover_ratio_pct"], 0)),
      limitReason: rows(o.concept_list).map((c: any) => (typeof c === "string" ? c : String(c?.name ?? ""))).filter(Boolean).slice(0, 3).join("、") || String(pick(o, ["limit_reason", "reason"], "")),
      rangeDays: num(pick(o, ["range_days"], 1)),
      orgBuyNum: num(pick(o, ["org_buy_num"], 0)),
      orgSellNum: num(pick(o, ["org_sell_num"], 0)),
      hotRank: num(pick(o, ["hot_rank"], 0)),
      boardType: String(pick(d, ["board_type"], "all")),
      orgNet: nullableNum(o.org_net_value) ?? undefined,
      hotMoneyNet: nullableNum(o.hot_money_net_value) ?? undefined,
    };
  });
}

/** 营业部历史上榜记录专用映射 */
export function normalizeDeptHistory(raw: any): DragonTigerRow[] {
  return rows(data(raw)).map((o: any): DragonTigerRow => ({
    thscode: String(o.thscode ?? ""),
    ticker: String(o.thscode ?? "").split(".")[0],
    name: String(o.name ?? ""),
    tradeDate: String(o.trade_date ?? ""),
    changePct: r2(num(o.change_ratio, 0) * 100),
    netBuy: num(o.net_buy_amount, 0),
    buy: 0,
    sell: 0,
    amount: 0,
    turnover: 0,
    limitReason: "",
    rangeDays: 1,
    orgBuyNum: 0,
    orgSellNum: 0,
    hotRank: 0,
    boardType: "department",
    rankType: o.rank_type,
  }));
}

export function normalizeDeptClassic(raw: any): DeptClassicInfo {
  const d = data(raw) ?? {};
  const cr = d.classic_record ?? {};
  return {
    departmentId: String(d.department_id ?? ""),
    departmentName: String(d.department_name ?? ""),
    thscode: String(cr.thscode ?? ""),
    stockName: String(cr.name ?? ""),
    boardPattern: String(cr.board_pattern ?? ""),
  };
}

export function normalizeStockInstitution(raw: any): StockInstitutionRow[] {
  return rows(data(raw)).map((o: any): StockInstitutionRow => ({
    startDate: String(o.start_date ?? ""),
    endDate: String(o.end_date ?? ""),
    rangeDays: num(o.range_days, 1),
    orgBuy: num(o.org_buy_value, 0),
    orgSell: num(o.org_sell_value, 0),
    orgNet: num(o.org_net_value, 0),
    orgBuyNum: num(o.org_buy_num, 0),
    orgSellNum: num(o.org_sell_num, 0),
    orgNetRate: r2(num(o.org_net_rate, 0) * (Math.abs(num(o.org_net_rate)) <= 1 ? 100 : 1)),
    buyDepts: rows(o.buy_departments).map((x: any) => ({ name: String(x.name ?? ""), id: String(x.department_id ?? "") })),
    sellDepts: rows(o.sell_departments).map((x: any) => ({ name: String(x.name ?? ""), id: String(x.department_id ?? "") })),
  }));
}

export function normalizeHot(raw: any): HotRow[] {
  return rows(data(raw)).map((o: any): HotRow => {
    const rc = nullableNum(o.rank_change);
    let trend: HotRow["rankTrend"] = "flat";
    const rt = String(o.rank_trend ?? "").toLowerCase();
    if (rt === "up" || rt === "down" || rt === "flat") trend = rt;
    else if (rc != null) trend = rc > 0 ? "up" : rc < 0 ? "down" : "flat";
    else trend = "unknown";
    return {
      thscode: String(pick(o, ["thscode"], "")),
      ticker: String(pick(o, ["ticker"], "")),
      name: String(pick(o, ["name", "stock_name"], "")),
      rank: num(pick(o, ["rank"], 0)),
      heat: String(pick(o, ["heat"], "0")),
      rankTrend: trend,
      rankChange: rc ?? undefined,
      changePct: r2(pick(o, ["price_change_ratio_pct", "change_pct"], 0)),
      last: r2(pick(o, ["last_price", "last"], 0)),
    };
  });
}

/** 热榜/飙升榜只有排名与热度，用行情快照补充最新价与涨跌幅 */
export function mergeHotQuotes(hot: HotRow[], quotes: Quote[]): HotRow[] {
  const m = new Map(quotes.map((q) => [q.thscode, q]));
  return hot.map((h) => {
    const q = m.get(h.thscode);
    return q ? { ...h, last: q.last, changePct: q.changePct, name: h.name || q.name } : h;
  });
}

export function normalizeAuctionBenchmark(raw: any): HotRow[] {
  return rows(data(raw)).map((o: any, i: number): HotRow => {
    const tags = Array.isArray(o.tags) ? o.tags.map((t: any) => String(typeof t === "string" ? t : t?.name ?? "")).filter(Boolean).join(" / ") : "";
    return {
      thscode: String(o.thscode ?? ""),
      ticker: String(o.ticker ?? ""),
      name: String(o.name ?? ""),
      rank: i + 1,
      heat: tags || "风向标",
      rankTrend: "flat",
      changePct: r2(pick(o, ["auction_pct"], 0)),
      last: 0,
    };
  });
}

export function normalizeAuctionOpportunities(raw: any): AuctionOppRow[] {
  return rows(data(raw)).map((o: any): AuctionOppRow => ({
    thscode: String(o.thscode ?? ""),
    ticker: String(o.ticker ?? ""),
    name: String(o.name ?? ""),
    warnType: String(o.warn_type ?? ""),
    warnName: String(o.warn_name ?? "竞价机会"),
    warnTime: num(o.warn_timestamp, 0),
    bidPrice: num(o.bid_price, 0),
    bidChangeRatio: r2(num(o.bid_change_ratio, 0) * (Math.abs(num(o.bid_change_ratio)) <= 1 && num(o.bid_change_ratio) !== 0 && Math.abs(num(o.bid_change_ratio)) < 0.5 ? 100 : 1)),
    bidAmount: num(o.bid_amount, 0),
    explain: typeof o.explain === "string" ? o.explain : String(o.explain ?? ""),
    grade: o.grade != null ? String(o.grade) : "",
    relatedBlock: o.related_block ? String(typeof o.related_block === "string" ? o.related_block : o.related_block.name ?? "") : "",
  }));
}

export function normalizeAuctionDates(raw: any): string[] {
  const d = data(raw) ?? {};
  const dates = Array.isArray(d.dates) ? d.dates.map(String) : [];
  return dates.sort((a: string, b: string) => b.localeCompare(a));
}

/** 个股/列表异动原因分析（special-data/anomaly-analysis-*） */
export function normalizeStockAnomaly(raw: any): AbnormalRow[] {
  return rows(data(raw)).map((o: any): AbnormalRow => ({
    thscode: String(pick(o, ["thscode"], "")),
    ticker: String(pick(o, ["thscode"], "")).split(".")[0],
    name: String(pick(o, ["stock_name", "name"], "")),
    startTime: fmtDateTimeSafe(pick(o, ["start_time", "date_ms", "timestamp"], raw?.data?.timestamp)),
    monitorType: 0,
    monitorLabel: String(pick(o, ["tag_name", "monitor_label", "label"], "异动")),
    reason: String(pick(o, ["analysis_content", "reason", "analysis"], "")),
    changePct: r2(pick(o, ["price_change_ratio_pct", "change_pct"], 0)),
    last: num(pick(o, ["last_price", "last"], 0)),
    keywords: Array.isArray(o.keyword_list) ? o.keyword_list.map((k: any) => String(k)) : [],
  }));
}

export function normalizeAbnormal(raw: any): AbnormalRow[] {
  return rows(data(raw)).map((o: any): AbnormalRow => ({
    thscode: String(pick(o, ["thscode"], "")),
    ticker: String(pick(o, ["ticker"], String(o.thscode ?? "").split(".")[0])),
    name: String(pick(o, ["name", "stock_name"], "")),
    startTime: o.start_date_ms ? fmtDate(o.start_date_ms) : fmtDateTimeSafe(pick(o, ["start_time", "timestamp"], null)),
    endTime: o.end_date_ms ? fmtDate(o.end_date_ms) : undefined,
    monitorType: num(pick(o, ["monitor_type"], 0)),
    monitorLabel: String(pick(o, ["monitor_label", "tag_name", "label"], "监控")),
    reason: String(pick(o, ["reason", "analysis_content", "desc"], "")),
    changePct: r2(pick(o, ["price_change_ratio_pct", "change_pct"], 0)),
    last: num(pick(o, ["last_price", "last"], 0)),
  }));
}

export function normalizeValuations(raw: any): Valuation[] {
  return rows(data(raw)).map((o: any): Valuation => ({
    thscode: String(pick(o, ["thscode"], "")),
    ticker: String(pick(o, ["ticker"], "")),
    name: String(pick(o, ["name", "stock_name"], "")),
    pe: nullableNum(pick(o, ["pe_mrq"])),
    peTtm: nullableNum(pick(o, ["pe_ttm"])),
    pb: nullableNum(pick(o, ["pb_mrq"])),
    ps: nullableNum(pick(o, ["ps_ttm"])),
    pcf: nullableNum(pick(o, ["pcf_ttm"])),
    dividendYield: nullableNum(pick(o, ["dividend_yield", "dyr"])),
    marketCap: nullableNum(pick(o, ["total_market_cap", "market_cap"])),
    circCap: nullableNum(pick(o, ["float_market_cap", "circ_cap"])),
    totalShare: nullableNum(pick(o, ["total_share"])),
    raw: o,
  }));
}

export function normalizeStockSectors(raw: any): StockSectorMembership[] {
  return rows(data(raw)).map((o: any): StockSectorMembership => ({
    thscode: String(o.thscode ?? ""),
    list: rows(o.index_list).map((x: any) => ({ thscode: String(x.thscode ?? ""), name: String(x.name ?? ""), type: String(x.type ?? "") })),
  }));
}

/* ---------------- 财务 ---------------- */

const FIN_NAME_MAP: Record<string, string> = {
  operating_income_yoy_growth_ratio: "营业收入同比增长率",
  operating_profit_yoy_growth_ratio: "营业利润同比增长率",
  total_assets_growth_ratio: "总资产增长率",
  parent_holder_net_profit_yoy_growth_ratio: "归母净利润增长率",
  net_profit_yoy_growth_ratio: "净利润同比增长率",
  sale_gross_margin: "销售毛利率",
  sale_net_interest_ratio: "销售净利率",
  total_assets_net_ratio: "总资产净利率(ROA)",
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

const NON_PCT_IDS = new Set([
  "current_ratio", "quick_ratio", "earned_interest_multiple", "long_term_debt_equity_ratio",
  "total_assets_turnover_ratio", "inventory_turnover_ratio", "current_assets_turnover_ratio",
  "receive_account_turnover_ratio", "cash_operating_index", "cash_meet_invest_ratio",
]);

export function normalizeFinIndicators(raw: any): FinIndicator[] {
  const d = data(raw) ?? {};
  const out: FinIndicator[] = [];
  for (const ability of rows(d.abilities)) {
    for (const ind of rows(ability.indicators)) {
      const rawId = String(pick(ind, ["index_id"], ""));
      const id = rawId.replace(/^calculate_/, "");
      const n = num(ind.value, NaN);
      out.push({
        report: String(d.report ?? ""),
        name: FIN_NAME_MAP[id] ?? FIN_NAME_MAP[rawId] ?? id,
        value: Number.isFinite(n) ? Math.round(n * 10000) / 10000 : null,
        unit: NON_PCT_IDS.has(id) ? "倍/次" : "%",
        yoy: null,
      });
    }
  }
  return out;
}

const STMT_FIELD_LABELS: Record<string, string> = {
  // 利润表
  operating_income: "营业收入", operating_costs: "营业成本", operating_expenses: "营业总成本/费用",
  sales_fee: "销售费用", manage_fee: "管理费用", research_and_development_expenses: "研发费用",
  operating_profit: "营业利润", interest_expenses: "利息费用", profit_total: "利润总额",
  income_tax_expense: "所得税费用", net_profit: "净利润", parent_holder_net_profit: "归母净利润", basic_eps: "基本每股收益(元)",
  // 资产负债表
  assets_total: "资产总计", total_current_assets: "流动资产合计", non_current_nets_total: "非流动资产合计",
  cash: "货币资金", accounts_receivable: "应收账款", total_debt: "负债总计",
  holder_equity_total: "所有者权益合计", short_term_loan: "短期借款", long_term_loan: "长期借款",
  inventory: "存货", fixed_assets: "固定资产", monetary_funds: "货币资金", total_liabilities: "负债合计",
  // 现金流量表
  act_cash_flow_net: "经营活动现金流净额", invest_cash_flow_net: "投资活动现金流净额", financing_cash_flow_net: "筹资活动现金流净额",
  pay_fixed_assets_etc_cash: "购建固定资产等支付现金", pay_dividends_profits_interest_cash: "分配股利利息支付现金",
  cash_equivalents_net_addition: "现金及现金等价物净增加额",
};

const META_KEYS = new Set(["thscode", "ticker", "period", "fiscal_year", "fiscal_period", "report_date_ms", "period_end_ms", "currency"]);

export function normalizeStatements(raw: any): StatementRow[] {
  const list = rows(data(raw)).filter((o) => o && typeof o === "object");
  const sorted = [...list].sort((a, b) => num(a.period_end_ms ?? a.report_date_ms, 0) - num(b.period_end_ms ?? b.report_date_ms, 0));
  return sorted.map((o: any): StatementRow => {
    const entries = Object.entries(o).filter(([k, v]) => !META_KEYS.has(k) && v != null && Number.isFinite(num(v, NaN)));
    const ordered = Object.keys(STMT_FIELD_LABELS)
      .filter((k) => k in o)
      .map((k) => ({ name: STMT_FIELD_LABELS[k], value: nullableNum(o[k]) }));
    return {
      report: `${o.fiscal_year ?? ""}${o.fiscal_period ?? o.period ?? ""}`,
      fiscalYear: num(o.fiscal_year, 0),
      fiscalPeriod: String(o.fiscal_period ?? o.period ?? ""),
      items: ordered.length ? ordered : entries.map(([k, v]) => ({ name: STMT_FIELD_LABELS[k] ?? k, value: nullableNum(v) })),
    };
  });
}

export function normalizeAdjust(raw: any): AdjustRow[] {
  return rows(data(raw))
    .map((o: any): AdjustRow => {
      const cash = nullableNum(o.dividend_per_share);
      const bonus = nullableNum(o.per_share_bonus);
      const parts: string[] = [];
      if (cash != null && cash !== 0) parts.push(`每股派现 ${cash.toFixed(3)} 元`);
      if (bonus != null && bonus !== 0) parts.push(`每股送转 ${bonus}`);
      return {
        thscode: String(raw?.data?.thscode ?? ""),
        date: fmtDateSafe(pick(o, ["ex_date_ms", "date", "event_date"])),
        type: parts.length ? parts.join(" · ") : "权益分派",
        factor: 1,
        raw: o,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

/* ---------------- 指数 ---------------- */

export function normalizeIndexCatalog(raw: any): IndexInfo[] {
  return rows(data(raw)).map((o: any): IndexInfo => ({
    thscode: String(pick(o, ["thscode"], "")),
    ticker: String(pick(o, ["ticker"], String(o.thscode ?? "").split(".")[0])),
    name: String(pick(o, ["name", "index_name"], "")),
    tag: String(pick(o, ["tag"], "")),
    last: r2(pick(o, ["last_price", "last"], 0)),
    change: r2(pick(o, ["price_change", "change"], 0)),
    changePct: r2(pick(o, ["price_change_ratio_pct", "change_pct"], 0)),
    volume: num(pick(o, ["volume"], 0)),
    amount: num(pick(o, ["turnover"], 0)),
    raw: o,
  }));
}

export function mergeIndexQuotes(cat: IndexInfo[], quotes: Quote[]): IndexInfo[] {
  const m = new Map(quotes.map((q) => [q.thscode, q]));
  return cat.map((c) => {
    const q = m.get(c.thscode);
    return q ? { ...c, last: q.last, change: q.change, changePct: q.changePct, volume: q.volume, amount: q.amount } : c;
  });
}

/* ---------------- 基金 ---------------- */

export function normalizeFundProfile(raw: any): FundProfile {
  const d = firstObj(raw);
  const mgrBrief = rows(d.manager_info).map((m: any) => ({
    managerId: String(m.manager_id ?? ""),
    name: String(m.manager_name ?? ""),
    tenureReturnPct: nullableNum(m.tenure_return_pct),
    tenureDays: nullableNum(m.tenure_days),
  }));
  const mgrNames = mgrBrief.map((m: any) => m.name).filter(Boolean);
  const rates = rows(d.rate_info).map((r: any) => ({
    type: String(r.rate_type ?? ""),
    condition: String(r.condition ?? r.charge_mode ?? ""),
    standard: String(r.standard_rate ?? "--"),
    discounted: r.discounted_rate ? String(r.discounted_rate) : undefined,
  }));
  const mgmtRate = rates.find((r: any) => r.type === "management")?.standard;
  const custodyRate = rates.find((r: any) => r.type === "custody")?.standard;
  return {
    thscode: String(d.thscode ?? ""),
    ticker: String(d.ticker ?? ""),
    name: String(pick(d, ["fund_name", "name"], "")),
    fundType: String(pick(d, ["fund_type", "fund_type_name"], "") || (String(d.thscode ?? "").endsWith(".OF") ? "开放式基金" : "场内基金")),
    establishDate: fmtDateSafe(d.estab_date),
    custodian: String(pick(d, ["custodian", "trustee"], "") || "--"),
    manager: String(pick(d, ["manager_name"], "") || mgrNames.join("、") || "--"),
    companyId: String(d.company_id ?? ""),
    companyName: String(d.mgmt_name ?? ""),
    benchmark: String(d.main_index_name ?? ""),
    riskLevel: String(d.risk_level ?? "") || "--",
    dividend: "--",
    purchase: mgmtRate || custodyRate ? `管理费 ${mgmtRate ?? "--"} · 托管费 ${custodyRate ?? "--"}` : "--",
    fundScale: nullableNum(d.fund_scale),
    unitNav: nullableNum(d.unit_nav),
    managerList: mgrBrief,
    tradeRules: rows(d.trade_rule).map((r: any) => ({ title: String(r.title ?? ""), time: String(r.display_time ?? "") })),
    rates: rates.map((r: any) => ({ type: r.type, condition: r.condition, standard: r.standard, discounted: r.discounted })),
    raw: d,
  };
}

export function normalizeFundNav(raw: any): NavPoint[] {
  return rows(data(raw))
    .map((o: any): NavPoint => ({
      time: toMs(pick(o, ["nav_date", "date_ms", "date"])),
      unitNav: num(o.unit_nav ?? o.nav, 0),
      adjNav: num(o.adj_nav ?? o.adjusted_nav ?? o.unit_nav, 0),
      changePct: r2(pick(o, ["chg_pct", "change_pct"], 0)),
    }))
    .filter((n) => n.time > 0)
    .sort((a, b) => a.time - b.time);
}

export function normalizeNavSnapshot(raw: any): (NavPoint & { thscode: string })[] {
  return rows(data(raw)).map((o: any) => ({
    thscode: String(o.thscode ?? ""),
    time: toMs(o.nav_date),
    unitNav: num(o.unit_nav, 0),
    adjNav: num(o.adj_nav ?? o.unit_nav, 0),
    changePct: r2(o.chg_pct ?? 0),
  }));
}

const RANGE_DEFS: [string, string][] = [
  ["week", "近1周"], ["month", "近1月"], ["tmonth", "近3月"], ["hyear", "近6月"],
  ["year", "近1年"], ["twoyear", "近2年"], ["tyear", "近3年"], ["fyear", "近5年"],
];

export function normalizeFundReturns(raw: any): ReturnRow[] {
  const o = firstObj(raw);
  return RANGE_DEFS.map(([range, label]) => ({
    range,
    label,
    value: r2(o[`return_${range}`] ?? 0),
    rank: nullableNum(o[`rank_${range}`]),
    total: nullableNum(o[`rank_total_${range}`]),
  }));
}

/** 最大回撤：drawdowns 返回正数幅度，视图统一转为负值百分比 */
export function normalizeDrawdowns(raw: any): ReturnRow[] {
  const o = firstObj(raw);
  return RANGE_DEFS.map(([range, label]) => ({
    range,
    label,
    value: -Math.abs(r2(o[range] ?? 0)),
    rank: null,
    total: null,
  }));
}

/** 资产配置：最新一期股/债/存款/其他；行业配置：industry_name + ratio_pct */
export function normalizeAlloc(raw: any): AllocItem[] {
  const items = rows(data(raw));
  if (!items.length) return [];
  if ("industry_name" in items[0]) {
    // 取最新报告期
    const periods = Array.from(new Set(items.map((x) => String(x.report_period ?? ""))));
    const latest = periods.sort().reverse()[0];
    return items
      .filter((x) => String(x.report_period ?? "") === latest)
      .map((o: any) => ({ name: String(o.industry_name ?? ""), value: r2(o.ratio_pct ?? 0), change: null }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 12);
  }
  const sorted = [...items].sort((a, b) => num(a.report_date_ms, 0) - num(b.report_date_ms, 0));
  const o = sorted[sorted.length - 1] ?? {};
  return [
    { name: "股票", value: r2(o.stock_ratio_pct), change: null },
    { name: "债券", value: r2(o.bond_ratio_pct), change: null },
    { name: "现金存款", value: r2(o.deposit_ratio_pct), change: null },
    { name: "其他", value: r2(o.other_ratio_pct), change: null },
  ].filter((x) => x.value > 0 || x.name === "股票");
}

export function normalizeAllocHistory(raw: any): { time: number; stock: number; bond: number; deposit: number }[] {
  return rows(data(raw))
    .map((o) => ({ time: num(o.report_date_ms, 0), stock: r2(o.stock_ratio_pct), bond: r2(o.bond_ratio_pct), deposit: r2(o.deposit_ratio_pct) }))
    .filter((x) => x.time > 0)
    .sort((a, b) => a.time - b.time);
}

export function normalizeHoldings(raw: any): HoldingRow[] {
  return rows(data(raw)).map((o: any): HoldingRow => ({
    thscode: String(pick(o, ["thscode"], "")),
    ticker: String(pick(o, ["ticker"], "")),
    name: String(pick(o, ["stock_name", "name"], "")),
    changePct: r2(pick(o, ["period_increase_rate_pct", "change_pct"], 0)),
    weight: r2(pick(o, ["hold_ratio", "security_market_value_rate_pct"], 0)),
    shares: num(pick(o, ["position_count", "shares"], 0)),
    marketValue: num(pick(o, ["position_capital", "market_value"], 0)),
    reportDate: fmtDateSafe(pick(o, ["end_date_ms", "report_date_ms"])),
    raw: o,
  }));
}

/** 历史持仓（stock-history / bond-history） */
export function normalizeStockHistory(raw: any): HoldingRow[] {
  return rows(data(raw)).map((o: any): HoldingRow => ({
    thscode: String(o.thscode ?? ""),
    ticker: String(o.ticker ?? ""),
    name: String(pick(o, ["name", "stock_name"], o.ticker ?? "")),
    changePct: r2(o.period_increase_pct ?? 0),
    weight: r2(o.hold_ratio ?? 0),
    shares: 0,
    marketValue: num(o.market_value, 0),
    reportDate: fmtDateSafe(o.end_date_ms),
    raw: o,
  }));
}

export function normalizeManagers(raw: any): ManagerInfo[] {
  const d = firstObj(raw);
  if (!d || !Object.keys(d).length) return [];
  const briefList = rows(d.manager_info);
  const tenureDays = nullableNum(d.tenure_days) ?? (briefList[0] ? num(briefList[0].tenure_days, 0) : 0);
  const briefRet = briefList[0]?.tenure_return_pct;
  return [{
    managerId: String(d.manager_id ?? ""),
    name: String(d.manager_name ?? ""),
    tenure: tenureDays ? `${tenureDays} 天` : "",
    tenureDays,
    bestReturn: (() => { const v = num(pick(d, ["maximum_return_pct", "best_return"], briefRet ?? 0), 0); return Math.abs(v) <= 2 ? Math.round(v * 10000) / 100 : Math.round(v * 100) / 100; })(),
    totalAum: nullableNum(pick(d, ["total_fund_scale", "total_aum"])) ?? 0,
    fundCount: num(pick(d, ["fund_count", "fund_num"]), 0),
    company: String(d.company_name ?? ""),
    style: String(d.degree ?? ""),
    degree: String(d.degree ?? ""),
    annualReturnPct: d.annual_return_pct != null ? Math.round(num(d.annual_return_pct) * 10000) / 100 : null,
    maxReturnPct: d.maximum_return_pct != null ? Math.round(num(d.maximum_return_pct) * 10000) / 100 : null,
    resume: d.resume ? String(d.resume) : "",
    photoUrl: d.photo_url ? String(d.photo_url) : "",
    raw: d,
  }];
}

export function normalizeHolders(raw: any): HolderRow[] {
  return rows(data(raw)).map((o: any): HolderRow => ({
    holderName: String(pick(o, ["holder_name", "name"], "")),
    holderType: String(pick(o, ["holder_type", "type"], "")),
    shares: num(pick(o, ["hold_share", "hold_shares", "shares"], 0)),
    weight: r2(pick(o, ["hold_rate_pct", "hold_ratio", "weight"], 0)),
    reportDate: fmtDateSafe(pick(o, ["report_date_ms", "end_date_ms"])),
    raw: o,
  }));
}

export function normalizeHolderStructure(raw: any): HolderStructure[] {
  return rows(data(raw))
    .map((o: any): HolderStructure => ({
      date: fmtDateSafe(o.report_date_ms),
      instPct: r2(o.ins_position),
      retailPct: r2(o.psnl_rate),
      holderCount: num(o.holder_amount, 0),
      avgShare: num(o.avg_holder_share, 0),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function normalizeDividends(raw: any): DivRow[] {
  return rows(data(raw))
    .map((o: any): DivRow => {
      const per10 = num(o.per_ten_cash_before_tax ?? o.per_ten_cash_after_tax, 0);
      return {
        date: fmtDateSafe(o.ex_dividend_date_ms ?? o.registration_date_ms),
        type: o.progress ? String(o.progress) : "现金分红",
        value: Math.round(per10 * 1000) / 1000,
        registrationDate: fmtDateSafe(o.registration_date_ms),
        status: `每 10 份派现 ${per10} 元`,
        raw: o,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function normalizeOfferings(raw: any): OfferingRow[] {
  return rows(data(raw)).map((o: any): OfferingRow => ({
    thscode: String(o.thscode ?? ""),
    ticker: String(o.ticker ?? String(o.thscode ?? "").split(".")[0]),
    name: String(pick(o, ["fund_name", "name"], "") || o.thscode || ""),
    fundType: String(o.fundType ?? ""),
    raiseTarget: "",
    startDate: fmtDateSafe(pick(o, ["subscription_start_ms", "subscription_start", "start_date"])),
    endDate: fmtDateSafe(pick(o, ["subscription_end_ms", "subscription_end", "end_date"])),
    manager: "",
    raw: o,
  }));
}

/** A 股新股发行与申购日历 */
export function normalizeAshareIpo(raw: any): OfferingRow[] {
  return rows(data(raw)).map((o: any): OfferingRow => {
    const subDate = String(o.subscription_date ?? "") || "--";
    const listDate = o.listing_date ? String(o.listing_date) : "待定";
    return {
      thscode: String(o.thscode ?? ""),
      ticker: String(o.ticker ?? ""),
      name: String(o.name ?? ""),
      fundType: "A股新股",
      raiseTarget: o.issue_price != null ? `发行价 ${o.issue_price} 元` : "发行价待定",
      startDate: subDate,
      endDate: listDate,
      subscriptionDate: subDate,
      listingDate: listDate,
      subscriptionCode: String(o.subscription_code ?? ""),
      issuePrice: nullableNum(o.issue_price),
      manager: "",
      raw: o,
    };
  });
}

export function normalizeCompany(raw: any): CompanyInfo {
  const d = firstObj(raw);
  return {
    companyId: String(d.company_id ?? ""),
    name: String(d.company_name ?? ""),
    shortName: String(d.short_name ?? d.company_name ?? ""),
    establishDate: fmtDateSafe(d.established_date_ms),
    totalFunds: num(d.fund_count, 0),
    totalAum: num(d.scale, 0),
    rank: 0,
    raw: d,
  };
}

export function normalizeFundFinTables(raw: any, kind: "indicators" | "income" | "balance"): FinTablePeriod[] {
  const map: Record<string, string> =
    kind === "income"
      ? { income: "营业收入", total_income: "总收入", net_profit: "净利润", total_profit: "利润总额", total_fee: "费用合计", manager_reward: "管理人报酬", custodian_fee: "托管费", stock_investment_income: "股票投资收入", bond_investment_income: "债券投资收入", dividend_income: "股息收入", interest_income: "利息收入" }
      : kind === "balance"
      ? { total_assets: "资产总计", owner_total_equity: "净资产(所有者权益)", total_liability: "负债总计", stock_investment: "股票投资市值", bond_investment: "债券投资市值", fund_investment: "基金投资市值", bank_deposit: "银行存款", undistributed_profit: "未分配利润" }
      : { unit_nav: "单位净值", share_nav: "份额净值", asset_nav: "资产净值", nav_rate: "净值增长率", sum_nav_rate: "累计净值增长率", current_profit: "本期利润", distribution_profit: "可供分配利润", average_nav_profit_margin: "净值利润率" };
  const list = rows(data(raw)).filter((o) => o && typeof o === "object");
  const sorted = [...list].sort((a, b) => num(a.end_date_ms, 0) - num(b.end_date_ms, 0)).slice(-8);
  return sorted.map((o: any): FinTablePeriod => {
    const items = Object.keys(map)
      .filter((k) => o[k] != null && Number.isFinite(num(o[k], NaN)))
      .map((k) => ({ name: map[k], value: nullableNum(o[k]) }));
    return { endDate: fmtDateSafe(o.end_date_ms), report: fmtDateSafe(o.end_date_ms), items };
  });
}

export function normalizeFundDiagnostics(raw: any): DiagYearScore[] {
  const d = firstObj(raw);
  const dims = rows(d.dimensions);
  const res = rows(d.resilience);
  const resLabel: Record<string, string> = { hYear: "近半年", oYear: "近一年", tYear: "近三年" };
  const labels: [string, string][] = [
    ["integrate_score", "综合评分"], ["performance_capability_score", "业绩能力"],
    ["anti_risk_score", "抗风险能力"], ["fundamentals_score", "基本面"],
    ["company_score", "基金公司"], ["manager_score", "基金经理"],
  ];
  return dims.map((y: any) => ({
    year: String(y.year ?? "1"),
    scores: labels.map(([k, name]) => ({ name, value: r2(y[k] ?? 0) })),
    resilience: res.map((r: any) => ({
      label: resLabel[String(r.time_type)] ?? String(r.time_type),
      maxDown: r2(r.max_down),
      sharpe: Math.round(num(r.sharpe, 0) * 100) / 100,
    })),
  }));
}

/* ---------------- 期货 / 期权 ---------------- */

export function normalizeVarieties(raw: any): VarietyInfo[] {
  return rows(data(raw)).map((o: any): VarietyInfo => ({
    thscode: String(pick(o, ["main_contract_thscode", "thscode"], "") || pick(o, ["variety_code"], "")),
    code: String(pick(o, ["variety_code", "code"], "")),
    name: String(pick(o, ["name", "variety_name"], "")),
    exchange: String(pick(o, ["exchange_name", "exchange_code"], "")),
    plate: String(pick(o, ["exchange_name", "plate_name"], "")),
    last: num(pick(o, ["last_price", "last"], 0), 0),
    changePct: r2(pick(o, ["main_change_ratio", "price_change_ratio_pct", "change_pct"], 0)),
    raw: o,
  }));
}

export function normalizeContracts(raw: any): ContractInfo[] {
  const exchBySuffix: Record<string, string> = { ".SH": "SSE", ".SZ": "SZSE", ".SHF": "SHFE", ".CFE": "CFFEX", ".CZC": "CZCE", ".DCE": "DCE", ".INE": "INE", ".GFEX": "GFEX" };
  return rows(data(raw)).map((o: any): ContractInfo => {
    const code = String(pick(o, ["thscode"], ""));
    const suffix = Object.keys(exchBySuffix).find((s) => code.endsWith(s));
    const optT = String(o.option_type ?? "").toLowerCase();
    return {
      thscode: code,
      ticker: String(pick(o, ["ticker", "contract_code"], code.split(".")[0])),
      name: String(pick(o, ["name", "contract_name"], "") || code || ""),
      variety: String(pick(o, ["variety_code", "variety"], "")),
      exchange: String(pick(o, ["exchange_code", "exchange"], "") || (suffix ? exchBySuffix[suffix] : "")),
      last: num(pick(o, ["last_price", "last"], 0), 0),
      changePct: r2(pick(o, ["price_change_ratio_pct", "change_pct"], 0)),
      volume: num(pick(o, ["volume"], 0), 0),
      openInterest: num(pick(o, ["open_interest"], 0), 0),
      expireDate: o.end_date ? String(o.end_date).slice(0, 10) : fmtDateSafe(o.end_date_ms),
      varietyName: o.variety_name ? String(o.variety_name) : undefined,
      listDate: o.list_date ? String(o.list_date).slice(0, 10) : undefined,
      lastTradeDate: o.last_trade_date ? String(o.last_trade_date).slice(0, 10) : undefined,
      lastDeliveryDate: o.last_delivery_date ? String(o.last_delivery_date).slice(0, 10) : undefined,
      strikePrice: nullableNum(pick(o, ["strike_price", "exercise_price", "exercise_price_value"])),
      underlyingCode: o.underlying_code ? String(o.underlying_code) : undefined,
      optionType: optT === "call" ? "认购" : optT === "put" ? "认沽" : /购/.test(String(o.name ?? "")) || /[A-Za-z]-?C-/.test(String(o.ticker ?? "")) ? "认购" : /沽/.test(String(o.name ?? "")) || /[A-Za-z]-?P-/.test(String(o.ticker ?? "")) ? "认沽" : undefined,
      contractMultiplier: nullableNum(pick(o, ["contract_multiplier", "trade_amount"])),
      marginRate: nullableNum(o.margin_rate),
      transactionFee: nullableNum(o.transaction_fee),
      raw: o,
    };
  });
}

export function normalizePositions(raw: any): PositionRow[] {
  const outer = rows(data(raw));
  // contract-daily 返回 item:[{ date, position_item: [...] }]，variety-daily / company-variety-daily 为平铺
  const flat: any[] = [];
  for (const o of outer) {
    if (Array.isArray(o?.position_item)) flat.push(...o.position_item);
    else flat.push(o);
  }
  return flat.map((o: any, i: number): PositionRow => ({
    date: String(o.date ?? ""),
    thscode: String(o.thscode ?? ""),
    name: String(pick(o, ["variety_name", "company_name", "name"], "")),
    rank: i + 1,
    member: String(pick(o, ["company_name", "member"], o.variety_code ? `品种 ${o.variety_code}` : "")),
    buy: num(pick(o, ["long_position", "buy"], 0), 0),
    buyChange: num(pick(o, ["long_position_change", "buy_change"], 0), 0),
    sell: num(pick(o, ["short_position", "sell"], 0), 0),
    sellChange: num(pick(o, ["short_position_change", "sell_change"], 0), 0),
    net: num(pick(o, ["net_position", "net"], 0), 0),
    raw: o,
  }));
}

export function normalizeBasis(raw: any): BasisPoint[] {
  return rows(data(raw))
    .map((o: any): BasisPoint => {
      const closeP = num(pick(o, ["close_price", "futures_price"], 0), 0);
      const spotP = num(pick(o, ["converted_spot_price", "spot_price"], closeP), closeP);
      const bClose = nullableNum(o.close_basis);
      const basis = bClose != null ? bClose : r2(closeP - spotP);
      const br = nullableNum(o.close_basis_rate);
      return {
        time: toMs(o.date_ms ?? o.date ?? o.timestamp),
        basis: r2(basis),
        basisPct: br != null ? r2(br) : spotP ? r2((basis / spotP) * 100) : 0,
        futuresPrice: r2(closeP),
        spotPrice: r2(spotP),
        raw: o,
      };
    })
    .filter((b) => b.time > 0)
    .sort((a, b) => a.time - b.time);
}

export function normalizeBasisLatest(raw: any): { thscode: string; name: string; basis: number; basisPct: number; spot: number; close: number; variety: string }[] {
  return rows(data(raw)).map((o: any) => ({
    thscode: String(o.thscode ?? ""),
    name: String(o.name ?? o.thscode ?? ""),
    basis: r2(o.close_basis),
    basisPct: r2(o.close_basis_rate),
    spot: r2(o.spot_price ?? o.converted_spot_price),
    close: r2(o.close_price),
    variety: String(o.variety_name ?? ""),
  }));
}

export function normalizeWarehouse(raw: any): WRRow[] {
  return rows(data(raw))
    .map((o: any): WRRow => ({
      date: fmtDateSafe(o.date ?? o.date_ms),
      thscode: String(raw?.data?.thscode ?? ""),
      name: String(o.name ?? o.variety_name ?? ""),
      receipt: num(pick(o, ["amount", "receipt", "warehouse_receipt"], 0), 0),
      change: num(pick(o, ["amount_change", "change", "receipt_change"], 0), 0),
      raw: o,
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

/* ---------------- 资讯 ---------------- */

export function normalizeNewsFlash(raw: any): NewsItem[] {
  const d = data(raw);
  return rows(d.items ?? d).map((o: any, i: number): NewsItem => {
    const url = String(pick(o, ["encoded_url", "url", "pc_url", "jump_url"], ""));
    const hash = url ? url.split("/").pop()?.replace(/\.shtml$/i, "") ?? "" : "";
    const t = toMs(pick(o, ["create_time_ms", "publish_time_ms", "time", "timestamp"], 0)) || Date.now() - i * 60_000;
    return {
      // 资讯详情接口 encoded_seq 需要 URL 末段哈希
      id: hash || String(pick(o, ["seq", "id"], `n${i}`)),
      seq: String(o.seq ?? ""),
      createTimeMs: num(o.create_time_ms, t),
      title: String(pick(o, ["title", "headline"], "")),
      summary: String(pick(o, ["summary", "digest"], "")),
      source: String(pick(o, ["source", "media_name", "author"], "财经快讯")),
      time: t,
      tag: rows(o.tags).map((x: any) => String(typeof x === "string" ? x : x?.name ?? "")).filter(Boolean)[0] ?? String(pick(o, ["tag", "tag_name"], "快讯")),
      url: url || "#",
      isFlash: true,
    };
  });
}

export function normalizeStockTimeline(raw: any): NewsItem[] {
  return rows(data(raw)).map((o: any, i: number): NewsItem => ({
    id: String(o.id ?? `t${i}`),
    title: String(o.title ?? ""),
    summary: String(o.summary ?? ""),
    source: String(o.source ?? o.author ?? "市场资讯"),
    time: toMs(o.publish_time_ms),
    tag: "个股资讯",
    url: String(o.jump_url ?? o.url ?? "#"),
    isFlash: false,
  }));
}

export function normalizeNotices(raw: any): NoticeRow[] {
  return rows(data(raw)).map((o: any): NoticeRow => ({
    seq: String(pick(o, ["seq", "id"], "")),
    title: String(o.title ?? ""),
    date: String(o.date ?? fmtDateSafe(o.time ?? o.publish_time_ms)),
    time: String(o.time ?? ""),
    type: String(o.type ?? o.note_type ?? "公告"),
    url: String(o.pc_url ?? "#"),
  }));
}

export function normalizeNoticeDetail(raw: any): NoticeDetail {
  const d = data(raw) ?? {};
  const summary = d.summary ?? {};
  const interp = d.monthly_report_interpretation;
  return {
    seq: String(d.seq ?? ""),
    title: String(d.title ?? ""),
    reportPeriod: String(d.report_period ?? ""),
    items: rows(summary.items).map((x: any) => ({ title: String(x.title ?? ""), content: String(x.content ?? "") })),
    interpretation: typeof interp === "string" ? interp : interp ? JSON.stringify(interp) : "",
  };
}

export function normalizeTopics(raw: any): TopicRow[] {
  return rows(data(raw)).map((o: any, i: number): TopicRow => ({
    id: String(o.id ?? `t${i}`),
    title: String(o.title ?? ""),
    summary: String(pick(o, ["summary", "digest", "seo_key", "propagation_chain"], "") || ""),
    source: "深度专题",
    time: toMs(pick(o, ["publish_time_ms", "create_time_ms", "update_time_ms", "time", "source_created_at", "source_updated_at"], 0)) || Date.now(),
    heat: num(pick(o, ["heat", "important_flag"], 0), 0),
    url: String(o.url ?? o.pc_url ?? "#"),
  }));
}

/** 日期范围异动解读（news/anomaly/analysis） */
export function normalizeNewsAnomaly(raw: any): AnomalyItem[] {
  const d = data(raw);
  return rows(d.items ?? d).map((o: any): AnomalyItem => ({
    thscode: "",
    name: Array.isArray(o.key_word_list) && o.key_word_list.length ? String(o.key_word_list[0]) : String(o.domain ?? "市场异动"),
    tagName: String(o.tag_name ?? o.tag_code ?? "异动"),
    analysis: String(o.analysis_content ?? ""),
    time: fmtDateTimeSafe(pick(o, ["last_anomaly_time", "first_publish_time", "create_time"], null)) || String(o.create_time ?? ""),
    keywords: Array.isArray(o.key_word_list) ? o.key_word_list.map(String) : [],
    linkUrl: o.link_url ? String(o.link_url) : undefined,
    domain: String(o.domain ?? ""),
  }));
}

export function normalizeAnomalyAnalysis(raw: any): AnomalyItem[] {
  return normalizeNewsAnomaly(raw);
}

export function normalizeAnomaly(raw: any): AnomalyItem[] {
  return normalizeNewsAnomaly(raw);
}

export function normalizeEvents(raw: any): EventRow[] {
  return rows(data(raw)).map((o: any): EventRow => ({
    id: String(o.event_id ?? o.id ?? ""),
    name: String(o.event_name ?? o.name ?? ""),
    summary: String(o.event_summary ?? o.summary ?? ""),
    time: String(o.standard_time ?? o.time ?? ""),
    grading: String(o.event_grading_score ?? o.grading ?? ""),
    url: String(o.url ?? "#"),
    industries: rows(o.related_industries).map((x: any) => String(pick(x, ["name"], x))),
    concepts: rows(o.related_concepts).map((x: any) => String(pick(x, ["name"], x))),
  }));
}

export function normalizeArticle(raw: any): Article {
  const d = data(raw) ?? {};
  return {
    title: String(d.title ?? ""),
    author: String(d.author ?? ""),
    summary: String(d.summary ?? ""),
    content: String(d.content ?? ""),
    source: String(d.source ?? "财经快讯"),
    publishTime: toMs(pick(d, ["publish_time_ms", "publish_time"], Date.now())),
    isFlash: Boolean(d.is_kuaixun),
  };
}

/* ---------------- 港股 / 日历 ---------------- */

export function normalizeHkIpo(raw: any): HkIpoRow[] {
  return rows(data(raw)).map((o: any): HkIpoRow => ({
    issueCode: String(pick(o, ["issue_code", "issue_id"], "")),
    ticker: String(pick(o, ["ticker", "stock_code"], "")),
    name: String(pick(o, ["name", "stock_name", "company_name"], "")),
    status: String(o.status ?? ""),
    statusText: String(pick(o, ["status_text", "status_name"], o.status ?? "")),
    priceLow: num(pick(o, ["price_low", "issue_price_low"], o.issue_price_range?.lower), 0),
    priceHigh: num(pick(o, ["price_high", "issue_price_high"], o.issue_price_range?.upper), 0),
    lots: num(pick(o, ["lots", "lot_size"], 0), 0),
    listingDate: o.listing_date ? String(o.listing_date) : fmtDateSafe(o.listing_date_ms),
    subscribeEnd: o.subscribe_end ? String(o.subscribe_end) : fmtDateSafe(o.subscribe_end_ms),
    raw: o,
  }));
}

export function normalizeHkApplication(raw: any): HkAppRow[] {
  return rows(data(raw)).map((o: any): HkAppRow => ({
    companyName: String(o.company_name ?? ""),
    applicationDate: String(o.application_date ?? ""),
  }));
}

export function normalizeCalendar(raw: any): CalendarDay[] {
  const d = data(raw);
  // 期货交易日程：trade_dates 字符串数组
  if (d && Array.isArray(d.trade_dates)) {
    return (d.trade_dates as string[])
      .map((s) => String(s).slice(0, 10))
      .sort()
      .map((date) => ({ date, isTrading: true, session: "交易日", note: "" }));
  }
  const items = rows(d.item ?? d.days ?? d);
  if (items.length) {
    return items
      .map((o: any): CalendarDay => {
        const date = o.date_ms ? fmtDateSafe(o.date_ms) : fmtDateSafe(o.date);
        const trading = o.is_trading !== false;
        return { date, isTrading: trading, session: trading ? "09:30-11:30 / 13:00-15:00" : "休市", note: String(o.note ?? "") };
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }
  return [];
}

export function normalizeSessionTimeline(raw: any): SessionTimeline {
  const d = data(raw) ?? {};
  // 新版：trade_stages: [{ trade_period, trade_ranges: [{begin_time, end_time}] }]
  if (Array.isArray(d.trade_stages)) {
    const out: { label: string; start: string; end: string; kind: string }[] = [];
    const periodLabel: Record<string, string> = { pre_market: "盘前集合竞价", intraday: "连续交易", post_market: "盘后", night: "夜盘", day: "日盘" };
    for (const st of d.trade_stages) {
      for (const r of rows(st.trade_ranges)) {
        const b = toMs(r.begin_time);
        const e = toMs(r.end_time);
        out.push({
          label: periodLabel[String(st.trade_period)] ?? String(st.trade_period ?? "交易时段"),
          start: b ? new Date(b + 8 * 3600_000).toISOString().slice(11, 16) : String(r.start_time ?? ""),
          end: e ? new Date(e + 8 * 3600_000).toISOString().slice(11, 16) : String(r.end_time ?? ""),
          kind: String(st.trade_period ?? ""),
        });
      }
    }
    return { thscode: String(d.thscode ?? ""), name: String(d.name ?? ""), sessions: out };
  }
  return { thscode: String(d.thscode ?? ""), name: String(d.name ?? ""), sessions: [] };
}

export function normalizeTurnoverPrediction(raw: any): { time: number; actual: number; predicted: number; upper: number; lower: number }[] {
  return rows(data(raw)).map((o: any) => ({
    time: toMs(pick(o, ["timestamp", "date_ms", "time"], 0)),
    actual: num(pick(o, ["actual", "actual_amount"], 0), 0),
    predicted: num(pick(o, ["predicted", "predict_amount"], 0), 0),
    upper: num(pick(o, ["upper", "upper_bound"], 0), 0),
    lower: num(pick(o, ["lower", "lower_bound"], 0), 0),
  }));
}

export function normalizeAuction(raw: any): Quote[] {
  return rows(data(raw)).map((o: any): Quote => {
    const prev = num(pick(o, ["pre_close_price", "prev_price"], 0), 0);
    const pct = num(pick(o, ["auction_pct"], 0), 0);
    const price = num(pick(o, ["auction_price", "open_price", "last_price"], prev), prev);
    return {
      thscode: String(pick(o, ["thscode"], "")),
      ticker: String(pick(o, ["ticker"], "")),
      name: String(pick(o, ["name"], "")),
      last: r2(price),
      change: r2(price - prev),
      changePct: r2(pct),
      open: r2(price),
      high: r2(price),
      low: r2(price),
      prevClose: r2(prev),
      volume: Math.round(num(pick(o, ["auction_volume"], 0)) / 100),
      amount: num(pick(o, ["auction_amount"], 0), 0),
      turnover: r2(pick(o, ["auction_turnover_pct"], 0)),
      amplitude: 0,
      pe: null, pb: null, marketCap: null, circCap: nullableNum(pick(o, ["float_market_cap"])),
      limitUp: null, limitDown: null, high52w: null, low52w: null,
      raw: o,
    };
  });
}

/* ---------------- 基金回测与热榜走势 ---------------- */

export function normalizeBacktest(raw: any): BacktestData {
  const d = data(raw) ?? {};
  const m = d.metrics ?? {};
  const curve: { time: number; value: number }[] = [];
  for (const pt of rows(d.curve_points)) {
    if (pt && typeof pt === "object") {
      const [k, v] = Object.entries(pt)[0] ?? [];
      const t = k ? toMs(k) : 0;
      if (t) curve.push({ time: t, value: Math.round(num(v, 0) * 10000) / 100 });
    }
  }
  curve.sort((a, b) => a.time - b.time);
  return {
    startDate: String(d.start_date ?? ""),
    endDate: String(d.end_date ?? ""),
    strategyReturn: m.strategy_return != null ? r2(num(m.strategy_return) * 100) : null,
    fundReturn: m.fund_return != null ? r2(num(m.fund_return) * 100) : null,
    excessReturn: m.excess_return != null ? r2(num(m.excess_return) * 100) : null,
    winRate: m.win_rate != null ? r2(num(m.win_rate) * (num(m.win_rate) <= 1 ? 100 : 1)) : null,
    maxDrawdown: m.max_drawdown != null ? r2(num(m.max_drawdown) * 100) : null,
    tradeCount: num(d.trade_count, 0),
    curve,
    trades: rows(d.trades).slice(0, 50).map((t: any) => ({
      date: String(t.trade_date ?? ""),
      type: String(t.type ?? ""),
      price: num(t.price, 0),
      amount: num(t.amount, 0),
      shares: num(t.shares, 0),
      profit: nullableNum(t.profit),
    })),
  };
}

export function normalizeHotRankTrend(raw: any): { time: number; date: string; rank: number }[] {
  return rows(data(raw))
    .map((o: any) => ({ time: toMs(o.date_ms ?? o.date), date: String(o.date ?? fmtDateSafe(o.date_ms)), rank: num(o.rank, 0) }))
    .filter((x) => x.time > 0)
    .sort((a, b) => a.time - b.time);
}

/* 通用兜底 */
export function normalizeAny(raw: any): Record<string, unknown> {
  const d = data(raw);
  return (d && typeof d === "object" ? d : { value: d }) as Record<string, unknown>;
}
