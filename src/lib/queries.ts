"use client";

// 页面级数据 hooks：真实接口 + 演示兜底 + 归一化
import { useLive, type LiveState } from "@/hooks/useLive";
import * as N from "./normalize";
import * as M from "./mock";
import type { LiveState as _LS } from "@/hooks/useLive";

export interface Opts {
  refreshMs?: number;
  enabled?: boolean;
}

const AX_CODES = ["600519.SH", "300750.SZ", "000858.SZ", "601318.SH", "000001.SZ", "600036.SH", "002594.SZ", "688981.SH", "600030.SH", "000333.SZ"];

/* ---------- 元数据 ---------- */
export function useTickerSearch(q: string): LiveState<{ thscode: string; ticker: string; name: string; asset_type: string; exchange: string | null }[]> {
  const fallback = M.STOCKS.filter((s) => !q || s.name.includes(q) || s.ticker.includes(q) || s.code.includes(q.toUpperCase()))
    .map((s) => ({ thscode: s.code, ticker: s.ticker, name: s.name, asset_type: "stock", exchange: s.code.split(".")[1] }));
  return useLive(
    q ? "/api/meta/tickers/search" : null,
    { q, limit: 20 },
    fallback,
    (raw) => {
      const items = (raw?.data?.item ?? []) as any[];
      return items.map((o) => ({
        thscode: String(o.thscode ?? ""),
        ticker: String(o.ticker ?? ""),
        name: String(o.name ?? ""),
        asset_type: String(o.asset_type ?? ""),
        exchange: o.exchange ?? null,
      }));
    },
  );
}

export function useIndexQuotes(opts?: Opts): LiveState<ReturnType<typeof N.normalizeSnapshot>> {
  const codes = M.INDICES.map((i) => i.code).join(",");
  return useLive("/api/a-share-index/prices/snapshot", { thscodes: codes }, M.mockIndexQuotes(), N.normalizeSnapshot, opts);
}

export function useStockQuotes(codes: string[], opts?: Opts): LiveState<ReturnType<typeof N.normalizeSnapshot>> {
  const key = codes.join(",");
  return useLive(
    codes.length ? "/api/a-share/prices/snapshot" : null,
    { thscodes: key },
    M.mockQuotes(codes),
    N.normalizeSnapshot,
    opts,
  );
}

export function useMarketOverview(opts?: Opts) {
  return {
    index: useIndexQuotes(opts),
    limitStats: useLimitStats(opts),
    hot: useHotList("day", opts),
    limitUp: useLimitUpPool(opts),
    dragonTiger: useDragonTiger("all", opts),
    flash: useNewsFlash(21103, opts),
  };
}

/* ---------- 个股 ---------- */
export function useStockDetail(code: string, opts?: Opts) {
  const q = { thscodes: code };
  return {
    quote: useLive("/api/a-share/prices/snapshot", q, M.mockQuote(code), (r: any) => N.normalizeSnapshot(r)[0] ?? M.mockQuote(code), opts),
    kline: useLive("/api/a-share/prices/historical", { thscode: code, interval: "1d", start: Date.now() - 365 * 86400_000, end: Date.now() }, M.mockKline(code, 250), N.normalizeKline, opts),
    valuation: useLive("/api/a-share/valuations/snapshot", { thscodes: code }, M.mockValuations([code]), N.normalizeValuations, opts),
    flow: useLive("/api/a-share/capital-flow/intraday", { thscode: code, interval: "1m", start: Date.now() - 7 * 86400_000, end: Date.now() }, M.mockFlow(code), N.normalizeFlow, opts),
    adjust: useLive("/api/a-share/corporate-actions/adjustment-factors", { thscode: code }, M.mockAdjust(code), N.normalizeAdjust, opts),
    auction: useLive("/api/a-share/auction/snapshot", { thscodes: code }, M.mockAuction([code]), N.normalizeAuction, opts),
    notices: useLive("/api/news/notice/list", { thscode: code, ctime: "0", limit: 20 }, M.mockNotices(code), N.normalizeNotices, opts),
    timeline: useLive("/api/news/stock/timeline-list", { thscode: code, offset: "first", size: 20 }, M.mockNewsFlash(21103, 12), N.normalizeNewsFlash, opts),
    abnormal: useLive("/api/a-share/special-data/anomaly-analysis-stock", { thscodes: code }, M.mockAbnormal(6), N.normalizeAbnormal, opts),
    institution: useLive("/api/a-share/special-data/dragon-tiger-stock-institution", { thscode: code, date: new Date().toISOString().slice(0, 10) }, M.mockDragonTiger(8), N.normalizeDragonTiger, opts),
  };
}

export function useFinIndicators(code: string, report: string, opts?: Opts) {
  return useLive(
    "/api/a-share/financials/indicators",
    { thscode: code, report },
    M.mockFinIndicators(code),
    N.normalizeFinIndicators,
    opts,
  );
}

export function useStatements(code: string, kind: "income-statements" | "balance-sheets" | "cash-flow-statements", opts?: Opts) {
  return useLive(
    `/api/a-share/financials/${kind}`,
    { thscode: code, period: "quarterly", limit: 8 },
    M.mockStatements(code),
    N.normalizeStatements,
    opts,
  );
}

export function useHighFrequency(code: string, opts?: Opts) {
  return useLive(
    "/api/a-share/high-frequency/historical",
    { thscode: code, interval: "1d", start: Date.now() - 30 * 86400_000, end: Date.now() },
    M.mockKline(code, 30),
    N.normalizeKline,
    opts,
  );
}

/* ---------- 特色数据 ---------- */
export function useLimitStats(opts?: Opts) {
  return useLive("/api/a-share/special-data/limit-up-statistics", {}, M.mockLimitStats(), N.normalizeLimitStats, opts);
}
export function useLimitUpPool(opts?: Opts) {
  return useLive("/api/a-share/special-data/limit-up-pool", { page: 1, size: 50, sort_field: "last_price", sort_dir: "desc" }, M.mockPool("up", 30), (r) => N.normalizePool(r, "up"), opts);
}
export function useLimitDownPool(opts?: Opts) {
  return useLive("/api/a-share/special-data/limit-down-pool", { page: 1, size: 50 }, M.mockPool("down", 20), (r) => N.normalizePool(r, "down"), opts);
}
export function useLimitBreakPool(opts?: Opts) {
  return useLive("/api/a-share/special-data/limit-break-pool", { page: 1, size: 50 }, M.mockPool("break", 20), (r) => N.normalizePool(r, "break"), opts);
}
export function useLimitLadder(opts?: Opts) {
  return useLive("/api/a-share/special-data/limit-up-ladder", { length: 10 }, M.mockLimitLadder(12), N.normalizeLadder, opts);
}
export function useDragonTiger(boardType = "all", opts?: Opts) {
  return useLive("/api/a-share/special-data/dragon-tiger-list", { board_type: boardType }, M.mockDragonTiger(24), N.normalizeDragonTiger, opts);
}
export function useHotList(period = "day", opts?: Opts) {
  return useLive("/api/a-share/special-data/hot-stock-list", { period, limit: 30 }, M.mockHotList(12), N.normalizeHot, opts);
}
export function useSkyrocket(opts?: Opts) {
  return useLive("/api/a-share/special-data/skyrocket-list", { limit: 30 }, M.mockHotList(12).map((r, i) => ({ ...r, rank: i + 1 })), N.normalizeHot, opts);
}
export function useAbnormalMonitor(opts?: Opts) {
  return useLive("/api/a-share/special-data/abnormal-monitor-list", { state: "current", page: 1, size: 30 }, M.mockAbnormal(24), N.normalizeAbnormal, opts);
}
export function useAnomalyList(opts?: Opts) {
  return useLive("/api/a-share/special-data/anomaly-analysis-list", { page: 1, size: 20 }, M.mockAbnormal(20), N.normalizeAbnormal, opts);
}
export function useAuctionSnapshot(codes: string[], opts?: Opts) {
  return useLive(codes.length ? "/api/a-share/auction/snapshot" : null, { thscodes: codes.join(","), stage: "final" }, M.mockAuction(codes), N.normalizeAuction, opts);
}
export function useAuctionBenchmark(opts?: Opts) {
  return useLive("/api/a-share/auction/short-term-benchmark", { date: new Date().toISOString().slice(0, 10) }, M.mockHotList(8).map((r) => ({ ...r, changePct: r.changePct })), N.normalizeHot, opts);
}
export function useAuctionOpportunities(opts?: Opts) {
  return useLive("/api/a-share/special-data/auction-stock-opportunities", { page: 1, size: 20, market: "a_share" }, M.mockAuctionOpportunities(20), N.normalizeAbnormal, opts);
}
export function useChipShape(opts?: Opts) {
  return useLive("/api/a-share/special-data/chip-shape-stocks", { shape: "double_peak", page: 1, size: 20 }, M.mockAbnormal(10).map((r, i) => ({ ...r, monitorLabel: ["双峰密集", "高位密集", "低位密集", "低位锁定"][i % 4] ?? "密集异动" })), N.normalizeAbnormal, opts);
}
export function useTurnoverPrediction(opts?: Opts) {
  return useLive("/api/a-share/special-data/turnover-prediction-snapshot", {}, M.mockTurnoverPrediction(), N.normalizeTurnoverPrediction, opts);
}
export function useDragonTigerDepartments(opts?: Opts) {
  return useLive("/api/a-share/special-data/dragon-tiger-department-history", { department_id: "demo", page: 1, size: 30 }, M.mockDragonTiger(18), N.normalizeDragonTiger, opts);
}

/* ---------- 指数与板块 ---------- */
export function useIndexCatalog(tag = "cn_concept", opts?: Opts) {
  return useLive("/api/a-share-index/catalog/ths-index-list", { tag }, M.mockIndexCatalog(), N.normalizeIndexCatalog, opts);
}
export function useIndexDetail(code: string, opts?: Opts) {
  return {
    quote: useLive("/api/a-share-index/prices/snapshot", { thscodes: code }, M.mockQuote(code), (r: any) => N.normalizeSnapshot(r)[0] ?? M.mockQuote(code), opts),
    kline: useLive("/api/a-share-index/prices/historical", { thscode: code, interval: "1d", start: Date.now() - 365 * 86400_000, end: Date.now() }, M.mockKline(code, 250), N.normalizeKline, opts),
    constituents: useLive("/api/a-share-index/constituents/ths-stock-list", { thscode: code, limit: 50 }, M.mockConstituents(code), N.normalizeSnapshot, opts),
    flow: useLive("/api/a-share-index/capital-flow/intraday", { thscode: code, interval: "1m", start: Date.now() - 86400_000, end: Date.now() }, M.mockFlow(code), N.normalizeFlow, opts),
  };
}
export function useNewConcepts(opts?: Opts) {
  return useLive("/api/a-share-index/baseinfo/new-concepts", { page: 1, size: 15 }, M.mockIndexCatalog().slice(8, 20), N.normalizeIndexCatalog, opts);
}

/* ---------- 基金 ---------- */
export function useFundProfile(code: string, opts?: Opts) {
  return useLive("/api/fund/profile/detail", { thscode: code }, M.mockFundProfile(code), N.normalizeFundProfile, opts);
}
export function useFundNav(code: string, opts?: Opts) {
  return useLive("/api/fund/performance/nav", { thscode: code, range: "year", nav_type: "unit,adj" }, M.mockFundNav(code), N.normalizeFundNav, opts);
}
export function useFundReturns(code: string, opts?: Opts) {
  return useLive("/api/fund/performance/returns", { thscode: code }, M.mockFundReturns(code), N.normalizeFundReturns, opts);
}
export function useFundDrawdowns(code: string, opts?: Opts) {
  const fallback = M.mockFundReturns(code).map((r) => ({ ...r, value: -Math.abs(r.value) * 0.6 }));
  return useLive("/api/fund/performance/drawdowns", { thscode: code }, fallback, (r) => N.normalizeFundReturns(r), opts);
}
export function useFundHoldings(code: string, opts?: Opts) {
  return useLive("/api/fund/portfolio/holdings", { thscode: code }, M.mockFundHoldings(code), N.normalizeHoldings, opts);
}
export function useFundAlloc(code: string, opts?: Opts) {
  return useLive("/api/fund/portfolio/asset-allocation", { thscode: code }, M.mockAlloc(code), N.normalizeAlloc, opts);
}
export function useFundIndustry(code: string, opts?: Opts) {
  return useLive("/api/fund/portfolio/industry-allocation", { thscode: code }, M.mockIndustry(code), N.normalizeAlloc, opts);
}
export function useFundManagers(code: string, opts?: Opts) {
  return useLive("/api/fund/managers/detail", { manager_id: "demo" }, M.mockManagers(code), N.normalizeManagers, opts);
}
export function useFundHolders(code: string, opts?: Opts) {
  return useLive("/api/fund/holders/top", { thscode: code, limit: 10 }, M.mockHolders(code), N.normalizeHolders, opts);
}
export function useFundDividends(code: string, opts?: Opts) {
  return useLive("/api/fund/corporate-actions/dividends", { thscode: code }, M.mockDividends(code), N.normalizeDividends, opts);
}
export function useFundMarket(code: string, opts?: Opts) {
  return useLive("/api/fund/market/snapshot", { thscode: code }, M.mockQuotes([code]), N.normalizeSnapshot, opts);
}
export function useFundKline(code: string, opts?: Opts) {
  return useLive("/api/fund/market/historical", { thscode: code, interval: "1d", start: Date.now() - 365 * 86400_000, end: Date.now() }, M.mockKline(code, 250), N.normalizeKline, opts);
}
export function useFundFinancials(code: string, opts?: Opts) {
  return useLive("/api/fund/financials/indicators", { thscode: code }, M.mockFinIndicators(code).slice(0, 12), N.normalizeFinIndicators, opts);
}
export function useFundDiagnostics(code: string, opts?: Opts) {
  return useLive("/api/fund/diagnostics/detail", { thscode: code }, [{ name: "择时能力", value: 72 }, { name: "选股能力", value: 81 }, { name: "风控能力", value: 66 }] as any, (r) => (Array.isArray(r?.data?.item) ? (r.data.item as any[]) : (r?.data ? [r.data] : [])), opts);
}
export function useFundNews(code: string, opts?: Opts) {
  return useLive("/api/fund/news/article-list", { thscode: code, limit: 10 }, M.mockNewsFlash(21103, 8), N.normalizeNewsFlash, opts);
}
export function useFundOfferings(status: "active" | "upcoming", opts?: Opts) {
  return useLive("/api/fund/offerings/list", { subscribe: status }, M.mockOfferings(status), N.normalizeOfferings, opts);
}
export function useFundCompany(companyId: string, opts?: Opts) {
  return useLive("/api/fund/companies/detail", { company_id: companyId }, M.mockCompany(companyId), N.normalizeCompany, opts);
}
export function useFundQuota(tab: string, opts?: Opts) {
  // QDII 额度：总额度 / 已用 / 剩余
  const fallback = [
    { label: "总额度", value: "1200 亿", numeric: 1200 },
    { label: "已使用", value: "860 亿", numeric: 860 },
    { label: "剩余额度", value: "340 亿", numeric: 340 },
  ] as any;
  return useLive(
    "/api/fund/quota/list",
    { tab },
    fallback,
    (r) => {
      const items = Array.isArray(r?.data?.item) ? r.data.item : Array.isArray(r?.data) ? r.data : [];
      if (!items.length) return fallback;
      return items.map((o: any) => ({ label: String(o.label ?? o.name ?? o.item ?? ""), value: String(o.value ?? o.amount ?? "--"), numeric: Number(o.numeric ?? o.value ?? 0) }));
    },
    opts,
  );
}
export function useFundBacktestIndicators(opts?: Opts) {
  return useLive("/api/fund/backtest/indicators", {}, [{ indicator: "近一年收益率", type: "return" }, { indicator: "最大回撤", type: "drawdown" }, { indicator: "夏普比率", type: "sharpe" }] as any, (r) => r?.data ?? r, opts);
}
export function useFundBacktest(code: string, opts?: Opts) {
  return useLive("/api/fund/backtest/result", { thscode: code, buy_conditions: "{}", sell_conditions: "{}", buy_frequency_type: "month", max_buy_times: 12, per_buy_amount: 1000 }, { total_return: 42.6, annual_return: 18.2, max_drawdown: -12.4, win_rate: 63.5 } as any, (r) => r?.data ?? r, opts);
}
export function useEtfFlow(opts?: Opts) {
  return useLive("/api/fund/etf-flow/net-inflow-historical", {}, M.mockFlow("510300.SH", 30), N.normalizeFlow, opts);
}

/* ---------- 期货 / 期权 ---------- */
export function useFuturesVarieties(opts?: Opts) {
  return useLive("/api/futures/varieties/list", {}, M.mockVarieties(), N.normalizeVarieties, opts);
}
export function useFuturesContracts(variety?: string, opts?: Opts) {
  return useLive("/api/futures/contracts/list", {}, M.mockContracts(variety), N.normalizeContracts, opts);
}
export function useFuturesDetail(code: string, opts?: Opts) {
  return useLive("/api/futures/contracts/detail", { thscode: code }, M.mockContracts(undefined, 1)[0] as any, (r) => r?.data ?? r, opts);
}
export function useFuturesKline(code: string, opts?: Opts) {
  return useLive("/api/futures/prices/daily", { thscode: code }, M.mockFuturesKline(code), N.normalizeKline, opts);
}
export function useFuturesIntraday(code: string, opts?: Opts) {
  return useLive("/api/futures/prices/intraday", { thscode: code }, M.mockIntraday(code), N.normalizeIntraday, opts);
}
export function useFuturesPositions(opts?: Opts) {
  return useLive("/api/futures/positions/variety-daily", { date: new Date().toISOString().slice(0, 10) }, M.mockPositions(20), N.normalizePositions, opts);
}
export function useFuturesBasis(code: string, opts?: Opts) {
  return useLive("/api/futures/basis/historical", { thscode: code }, M.mockBasis(code), N.normalizeBasis, opts);
}
export function useFuturesWarehouse(code: string, opts?: Opts) {
  return useLive("/api/futures/warehouse-receipts/historical", { thscode: code, start_date: new Date(Date.now() - 30 * 86400_000).toISOString().slice(0, 10), end_date: new Date().toISOString().slice(0, 10) }, M.mockWarehouse(code), N.normalizeWarehouse, opts);
}
export function useFuturesCalendar(code: string, opts?: Opts) {
  return useLive("/api/futures/calendar/trading-schedule", { thscode: code, start_date: new Date().toISOString().slice(0, 10), end_date: new Date(Date.now() + 30 * 86400_000).toISOString().slice(0, 10) }, M.mockCalendar(), N.normalizeCalendar, opts);
}
export function useOptionsVarieties(opts?: Opts) {
  return useLive("/api/options/varieties/list", {}, M.mockVarieties().slice(0, 8), N.normalizeVarieties, opts);
}
export function useOptionsContracts(opts?: Opts) {
  return useLive("/api/options/contracts/list", {}, M.mockContracts(undefined, 16), N.normalizeContracts, opts);
}
export function useOptionsKline(code: string, opts?: Opts) {
  return useLive("/api/options/prices/daily", { thscode: code }, M.mockFuturesKline(code), N.normalizeKline, opts);
}

/* ---------- 资讯 ---------- */
export function useNewsFlash(tagId = 21103, opts?: Opts) {
  return useLive("/api/news/flash/list", { tag_id: tagId, seq: "0" }, M.mockNewsFlash(tagId), N.normalizeNewsFlash, opts);
}
export function useNewsNotices(code: string, opts?: Opts) {
  return useLive("/api/news/notice/list", { thscode: code, ctime: "0", limit: 30 }, M.mockNotices(code), N.normalizeNotices, opts);
}
export function useTopics(opts?: Opts) {
  return useLive("/api/news/topic/hot-list", { limit: 10 }, M.mockTopics(), N.normalizeTopics, opts);
}
export function useAnomalyAnalysis(opts?: Opts) {
  return useLive("/api/news/anomaly/analysis", { begin_date: new Date(Date.now() - 3 * 86400_000).toISOString().slice(0, 10), end_date: new Date().toISOString().slice(0, 10) }, M.mockAnomaly(), N.normalizeAnomalyAnalysis, opts);
}
export function useEvents(opts?: Opts) {
  return useLive("/api/news/events/search", { size: 20 }, M.mockEvents(), N.normalizeEvents, opts);
}
export function useArticle(encodedSeq: string, opts?: Opts) {
  return useLive(
    encodedSeq ? "/api/news/article/detail" : null,
    { client_type: "WEB", encoded_seq: encodedSeq },
    M.mockArticle(encodedSeq || "demo"),
    N.normalizeArticle,
    opts,
  );
}

/* ---------- 港股 / 日历 ---------- */
export function useHkIpo(status: "subscribable" | "awaiting_listing", opts?: Opts) {
  return useLive("/api/hk-share/ipo/calendar-list", { status, page: 1 }, M.mockHkIpo(status), N.normalizeHkIpo, opts);
}
export function useHkApplication(opts?: Opts) {
  return useLive("/api/hk-share/ipo/application-list", { page: 1 }, M.mockHkIpo("subscribable"), N.normalizeHkIpo, opts);
}
export function useTradingCalendar(opts?: Opts) {
  return useLive("/api/a-share/calendar/trading-days", {}, M.mockCalendar(), N.normalizeCalendar, opts);
}
export function useIpoCalendar(market: string, status: string, opts?: Opts) {
  return useLive("/api/a-share/ipo/calendar-list", { market, status }, M.mockOfferings("active"), (r) => N.normalizeOfferings(r).slice(0, 8), opts);
}

/* ---------- 通用 ---------- */
export function useWatchlistQuotes(codes: string[], opts?: Opts) {
  return useStockQuotes(codes, opts);
}

export { AX_CODES };

/* ---------- 高频 (新增) ---------- */
export function useHighFrequencyIntraday(code: string, opts?: Opts) {
  const dayStart = new Date();
  dayStart.setUTCHours(0, 0, 0, 0);
  return useLive(
    "/api/a-share/high-frequency/intraday",
    { thscode: code, start: dayStart.getTime(), end: Date.now(), interval: "1m" },
    M.mockIntraday(code, 240),
    N.normalizeIntraday,
    opts,
  );
}

export function useOptionsIntraday(code: string, opts?: Opts) {
  return useLive("/api/options/prices/intraday", { thscode: code }, M.mockIntraday(code), N.normalizeIntraday, opts);
}

export function useHkIssueDetail(issueCode: string, opts?: Opts) {
  return useLive(
    issueCode ? "/api/hk-share/ipo/issue-detail" : null,
    { issue_code: issueCode },
    {
      issueCode: issueCode,
      ticker: issueCode,
      name: "港股新股",
      priceLow: 1.2,
      priceHigh: 1.6,
      lots: 100,
      listingDate: "",
      statusText: "认购中",
    },
    (r) => {
      const d = r?.data ?? r ?? {};
      return {
        issueCode: String(d.issue_code ?? d.issueCode ?? issueCode),
        ticker: String(d.ticker ?? ""),
        name: String(d.name ?? ""),
        priceLow: Number(d.price_low ?? d.priceLow ?? 0),
        priceHigh: Number(d.price_high ?? d.priceHigh ?? 0),
        lots: Number(d.lots ?? 0),
        statusText: String(d.status_text ?? d.statusText ?? ""),
        listingDate: String(d.listing_date ?? d.listingDate ?? ""),
      };
    },
    opts,
  );
}

export function useFuturesF10(variety: string, opts?: Opts) {
  // F10 宏观指标：国际油价/汇率/利率/原油产量等
  return useLive(
    variety ? "/api/futures/fundamentals/indicators-historical" : null,
    { variety, limit: 20 },
    [{ name: "国际油价", value: 78.4, unit: "USD/桶" }, { name: "美元/人民币", value: 7.12, unit: "" }, { name: "LME铜价", value: 9450, unit: "USD/吨" }, { name: "美元/日元", value: 151.8, unit: "" }],
    (r) => {
      const items = Array.isArray(r?.data?.item) ? r.data.item : Array.isArray(r?.data) ? r.data : [];
      return items.map((o: any) => ({
        name: String(o.name ?? o.symbol ?? ""),
        value: Number(o.value ?? o.price ?? 0),
        unit: String(o.unit ?? o.unit_name ?? ""),
        changePct: o.change_pct != null ? Number(o.change_pct) : undefined,
      }));
    },
    opts,
  );
}

export function useFuturesVarietyPlates(opts?: Opts) {
  return useLive(
    "/api/futures/variety-plates/list",
    {},
    [{ name: "农产品", count: 9 }, { name: "上期所", count: 11 }, { name: "能源", count: 5 }, { name: "贵金属", count: 3 }, { name: "有色", count: 7 }, { name: "金融", count: 2 }],
    (r) => {
      const items = Array.isArray(r?.data?.item) ? r.data.item : Array.isArray(r?.data) ? r.data : [];
      return items.map((o: any) => ({ name: String(o.name ?? o.plate_name ?? ""), count: Number(o.count ?? o.variety_count ?? 0) }));
    },
    opts,
  );
}

/* ---------- 资金流向历史 ---------- */
export function useCapitalFlowHistorical(code: string, opts?: Opts) {
  return useLive(
    "/api/a-share/capital-flow/historical",
    { thscode: code, report_date: new Date().toISOString().slice(0, 10) },
    M.mockFlow(code, 30),
    N.normalizeFlow,
    opts,
  );
}
