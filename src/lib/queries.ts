"use client";

// 页面级数据 hooks：真实接口 + 真实字段归一化；失败时通过 LiveGate 展示原因，不以演示数据冒充。
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { proxyGet } from "@/lib/client";
import { useLive, friendlyApiError, type LiveState } from "@/hooks/useLive";
import * as N from "./normalize";
import type {
  Quote, FundProfile, AuctionOppRow, DeptClassicInfo, StockInstitutionRow,
  ContractInfo, BacktestData,
} from "./types";

export interface Opts {
  refreshMs?: number;
  enabled?: boolean;
}

export function isoDate(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86400_000 + 8 * 3600_000);
  return d.toISOString().slice(0, 10);
}

/** 最近的工作日（周末回退到周五），用于持仓等必填交易日的查询初值 */
export function recentWeekday(offsetDays = 0): string {
  let d = new Date(Date.now() + offsetDays * 86400_000 + 8 * 3600_000);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) {
    d = new Date(d.getTime() - 86400_000);
  }
  return d.toISOString().slice(0, 10);
}

export function dateToShanghaiMs(yyyyMmDd: string): number {
  return Date.parse(`${yyyyMmDd}T00:00:00+08:00`);
}

/** 财务指标最新报告期：yyyy-1 一季报 / yyyy-2 中报 / yyyy-3 三季报 / yyyy-4 年报 */
export function latestReportPeriod(offsetQuarters = 0): string {
  const now = new Date(Date.now() + 8 * 3600_000);
  let y = now.getUTCFullYear();
  const m = now.getUTCMonth() + 1;
  let q = m >= 10 ? 3 : m >= 8 ? 2 : m >= 4 ? 1 : -1; // q=-1 表示去年年报(4)
  q += offsetQuarters;
  while (q > 4) { q -= 4; y += 1; }
  while (q < 1) { q += 4; y -= 1; }
  return `${y}-${q}`;
}

export function reportOptions(count = 8): { value: string; label: string }[] {
  const names: Record<string, string> = { "1": "一季报", "2": "中报", "3": "三季报", "4": "年报" };
  const out: { value: string; label: string }[] = [];
  for (let i = 0; i < count; i++) {
    const v = latestReportPeriod(-i);
    const [y, q] = v.split("-");
    out.push({ value: v, label: `${y} ${names[q] ?? q}` });
  }
  return out;
}

const emptyQuote = (code = ""): Quote => N.normalizeSnapshot({ data: { item: [{ thscode: code }] } })[0];

/** 通用自定义异步请求 hook（用于多接口聚合或自有服务端路由） */
export function useAsyncData<T>(
  key: string,
  fetcher: (() => Promise<T>) | null,
  initial: T,
  refreshMs?: number,
): LiveState<T> {
  const [data, setData] = useState<T>(initial);
  const [status, setStatus] = useState<LiveState<T>["status"]>("mock");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const seq = useRef(0);
  const fnRef = useRef(fetcher);
  fnRef.current = fetcher;

  const load = useCallback(async () => {
    if (!fetcher || !fnRef.current) return;
    const id = ++seq.current;
    setLoading(true);
    try {
      const res = await fnRef.current();
      if (id !== seq.current) return;
      setData(res);
      setStatus("live");
      setError(null);
      setUpdatedAt(Date.now());
      setLoadedKey(key);
    } catch (e) {
      if (id !== seq.current) return;
      setStatus("error");
      setError(e instanceof Error ? e.message : "请求失败");
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [key, Boolean(fetcher)]);

  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!refreshMs || !fetcher) return;
    const t = window.setInterval(load, refreshMs);
    return () => window.clearInterval(t);
  }, [load, refreshMs, Boolean(fetcher)]);

  return { data, status, error, loading, updatedAt, fresh: loadedKey === key && status === "live", refresh: load };
}

async function fetchNamesMap(): Promise<Record<string, string>> {
  const res = await fetch("/api/stock-board?mode=names", { cache: "force-cache" });
  const j = await res.json();
  const arr = j?.data?.item ?? [];
  const map: Record<string, string> = {};
  for (const o of arr) map[o.thscode] = o.name;
  return map;
}

let namesCachePromise: Promise<Record<string, string>> | null = null;
let namesCacheVal: Record<string, string> | null = null;

/** 全市场 A 股名称字典（客户端缓存 + 服务端缓存） */
export function useAshareNames(enabled = true): { names: Record<string, string>; loading: boolean } {
  const [names, setNames] = useState<Record<string, string>>(namesCacheVal ?? {});
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    if (!enabled || namesCacheVal) return;
    let cancelled = false;
    setLoading(true);
    if (!namesCachePromise) namesCachePromise = fetchNamesMap();
    namesCachePromise.then((m) => {
      namesCacheVal = m;
      if (!cancelled) setNames(m);
    }).catch(() => {}).finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [enabled]);
  return { names, loading };
}

/* ---------- 元数据 / 日历 ---------- */

export function useTickerSearch(q: string) {
  return useLive<{ thscode: string; ticker: string; name: string; asset_type: string; exchange: string | null }[]>(
    q.trim() ? "/api/meta/tickers/search" : null,
    { q: q.trim(), limit: 20 },
    [] as { thscode: string; ticker: string; name: string; asset_type: string; exchange: string | null }[],
    (raw) => (raw?.data?.item ?? []).map((o: any) => ({
      thscode: String(o.thscode ?? ""),
      ticker: String(o.ticker ?? ""),
      name: String(o.name ?? ""),
      asset_type: String(o.asset_type ?? ""),
      exchange: o.exchange ?? null,
    })),
  );
}

export function useTickerList(assetType: string, limit = 100, offset = 0, opts?: Opts) {
  return useLive<{ thscode: string; ticker: string; name: string; asset_type: string; exchange: string }[]>(
    `/api/meta/tickers/list`,
    { asset_type: assetType, limit, offset },
    [] as { thscode: string; ticker: string; name: string; asset_type: string; exchange: string }[],
    (raw) => (raw?.data?.item ?? []).map((o: any) => ({
      thscode: String(o.thscode ?? ""),
      ticker: String(o.ticker ?? ""),
      name: String(o.name ?? ""),
      asset_type: String(o.asset_type ?? ""),
      exchange: String(o.exchange ?? ""),
    })),
    opts,
  );
}

export function useTradingCalendar(opts?: Opts) {
  return useLive(
    "/api/a-share/calendar/trading-days",
    { start_date: isoDate(-15).replace(/-/g, ""), end_date: isoDate(45).replace(/-/g, "") },
    [],
    N.normalizeCalendar,
    opts,
  );
}

/** 最近可用交易日日期（优先用交易日历中 <= 今天的最后一天，回退最近工作日） */
export function useLatestTradingDay(): string {
  const cal = useTradingCalendar();
  return useMemo(() => {
    const today = isoDate(0);
    const past = (cal.data || []).map((d) => d.date).filter((d) => d <= today).sort();
    return past[past.length - 1] ?? recentWeekday();
  }, [cal.data]);
}

/* ---------- A 股行情 / 批量行情 ---------- */

export function useIndexQuotes(opts?: Opts) {
  const codes = "000001.SH,399001.SZ,399006.SZ,000300.SH,000688.SH,000905.SZ,000016.SH,399001.SZ,899050.BJ";
  const base = useLive("/api/a-share-index/prices/snapshot", { thscodes: "000001.SH,399001.SZ,399006.SZ,000300.SH,000688.SH,000905.SZ,000016.SH,899050.BJ" }, [], N.normalizeSnapshot, opts);
  const names: Record<string, string> = {
    "000001.SH": "上证指数", "399001.SZ": "深证成指", "399006.SZ": "创业板指", "000300.SH": "沪深300",
    "000688.SH": "科创50", "000905.SZ": "中证500", "000016.SH": "上证50", "899050.BJ": "北证50",
  };
  void codes;
  return {
    ...base,
    data: base.data.map((q) => ({ ...q, name: names[q.thscode] ?? q.name })),
  };
}

export function useStockQuotes(codes: string[], opts?: Opts) {
  const key = codes.join(",");
  const base = useLive<Quote[]>(
    codes.length ? "/api/a-share/prices/snapshot" : null,
    { thscodes: key },
    [],
    N.normalizeSnapshot,
    opts,
  );
  const { names } = useAshareNames(base.status === "live");
  return {
    ...base,
    data: N.attachNames(base.data, names),
  };
}

/** 全市场 A 股实时行情（走服务端缓存聚合路由，一次返回全部股票含中文名） */
export function useFullMarketQuotes(opts?: Opts) {
  return useAsyncData<Quote[]>(
    "full-market-quotes",
    async () => {
      const res = await fetch("/api/stock-board", { cache: "no-store", signal: AbortSignal.timeout(60000) });
      const j = await res.json();
      if (j?.code !== 0) throw new Error(j?.message || "全市场行情获取失败");
      return N.normalizeSnapshot({ data: j.data });
    },
    [],
    opts?.refreshMs ?? 60000,
  );
}

/** 指定标的批量历史 K 线（用于多股走势对比） */
export function useBatchKline(codes: string[], kind: "stock" | "index" = "stock") {
  const key = codes.slice().sort().join(",");
  return useAsyncData<Record<string, { time: number; value: number }[]>>(
    `batch-kline:${kind}:${key}`,
    codes.length
      ? async () => {
          const path = kind === "index" ? "/api/a-share-index/prices/historical-batch" : "/api/a-share/prices/historical-batch";
          const res = await proxyGet(path, { thscodes: codes.join(","), interval: "1d", start: Date.now() - 180 * 86400_000, end: Date.now(), adjust: "forward" });
          if (!res.ok) throw new Error(friendlyApiError(res.code, res.message));
          const items = (res.data as any)?.item ?? [];
          const out: Record<string, { time: number; value: number }[]> = {};
          for (const it of items) {
            const series = N.normalizeKline({ data: { item: it.item ?? [] } });
            if (series.length) {
              const base = series[0].close || 1;
              out[it.thscode] = series.map((c) => ({ time: c.time, value: Math.round((c.close / base) * 10000) / 100 }));
            }
          }
          return out;
        }
      : null,
    {},
  );
}

/* ---------- 个股 ---------- */

export function useStockNameLookup(code: string) {
  return useLive(
    code ? "/api/meta/tickers/search" : null,
    { q: code.split(".")[0], limit: 10 },
    "",
    (raw: any) => {
      const items = raw?.data?.item ?? [];
      const hit = items.find((x: any) => String(x.thscode).toUpperCase() === code.toUpperCase()) ?? items[0];
      return hit ? String(hit.name ?? "") : "";
    },
  );
}

export function useStockDetail(code: string, opts?: Opts, adjust = "forward") {
  const q = { thscodes: code };
  return {
    quote: useLive("/api/a-share/prices/snapshot", q, emptyQuote(code), (r: any) => N.normalizeSnapshot(r)[0] ?? emptyQuote(code), opts),
    kline: useLive("/api/a-share/prices/historical", { thscode: code, interval: "1d", start: Date.now() - 365 * 86400_000, end: Date.now(), adjust }, [], N.normalizeKline, opts),
    valuation: useLive("/api/a-share/valuations/snapshot", { thscodes: code }, [], N.normalizeValuations, opts),
    flow: useLive("/api/a-share/capital-flow/intraday", { thscode: code, interval: "1m", start: Date.now() - 7 * 86400_000, end: Date.now() }, [], N.normalizeFlow, opts),
    adjust: useLive("/api/a-share/corporate-actions/adjustment-factors", { thscode: code }, [], N.normalizeAdjust, opts),
    auction: useLive("/api/a-share/auction/snapshot", { thscodes: code, stage: "final" }, [], N.normalizeAuction, opts),
    notices: useLive("/api/news/notice/list", { thscode: code, ctime: "0", limit: 20, classify: "all" }, [], N.normalizeNotices, opts),
    timeline: useLive("/api/news/stock/timeline-list", { thscode: code, offset: "first", size: 20 }, [], N.normalizeStockTimeline, opts),
    abnormal: useLive("/api/a-share/special-data/anomaly-analysis-stock", { thscodes: code }, [], N.normalizeStockAnomaly, opts),
    institution: useLive(code ? "/api/a-share/special-data/dragon-tiger-stock-institution" : null, { thscode: code }, [], N.normalizeStockInstitution, opts),
  };
}

export function useFinIndicators(code: string, report: string, opts?: Opts) {
  return useLive("/api/a-share/financials/indicators", { thscode: code, report }, [], N.normalizeFinIndicators, opts);
}

export function useStatements(code: string, kind: "income-statements" | "balance-sheets" | "cash-flow-statements", opts?: Opts) {
  return useLive(`/api/a-share/financials/${kind}`, { thscode: code, period: "quarterly", limit: 8 }, [], N.normalizeStatements, opts);
}

export function useStockSectorMembership(code: string, opts?: Opts) {
  return useLive(code ? "/api/a-share-index/constituents/ths-index-list-by-stock" : null, { thscode: code }, [], N.normalizeStockSectors, opts);
}

export function useNoticeDetail(seq: string | null, opts?: Opts) {
  return useLive(seq ? "/api/news/notice/detail" : null, { seq: seq ?? "" }, { seq: "", title: "", reportPeriod: "", items: [], interpretation: "" }, N.normalizeNoticeDetail, opts);
}

export function useCapitalFlowSnapshot(codes: string[]) {
  return useLive(codes.length ? "/api/a-share/capital-flow/snapshot" : null, { thscodes: codes.join(",") }, [], N.normalizeFlow);
}

export function useHighFrequencyIntraday(code: string, date?: string, opts?: Opts) {
  return useLive(code ? "/api/a-share/high-frequency/intraday" : null, { thscode: code, date: date ?? recentWeekday() }, [], N.normalizeIntraday, opts);
}

export function useHighFrequencyHistorical(code: string, opts?: Opts) {
  return useLive("/api/a-share/high-frequency/historical", { thscode: code, interval: "1d", start: Date.now() - 30 * 86400_000, end: Date.now() }, [], N.normalizeKline, opts);
}

export function useCapitalFlowHistorical(code: string, opts?: Opts) {
  return useLive("/api/a-share/capital-flow/historical", { thscode: code, interval: "1d", start: Date.now() - 90 * 86400_000, end: Date.now() }, [], N.normalizeFlow, opts);
}

/* ---------- 特色数据 ---------- */

export function useLimitStats(date?: string, opts?: Opts) {
  return useLive("/api/a-share/special-data/limit-up-statistics", date ? { date } : {}, { date: "", limitUpCount: 0, openCount: 0, touchedCount: 0, sealRate: 0, levels: [], exactBoards: [] }, N.normalizeLimitStats, opts);
}

export function useLimitUpPool(dateMs?: number, opts?: Opts) {
  return useLive("/api/a-share/special-data/limit-up-pool", { page: 1, size: 100, sort_field: "continue_day_cnt", sort_dir: "desc", ...(dateMs ? { date_ms: dateMs } : {}) }, [], (r) => N.normalizePool(r, "up"), opts);
}
export function useLimitDownPool(dateMs?: number, opts?: Opts) {
  return useLive("/api/a-share/special-data/limit-down-pool", { page: 1, size: 100, sort_field: "last_limit_time", sort_dir: "desc", ...(dateMs ? { date_ms: dateMs } : {}) }, [], (r) => N.normalizePool(r, "down"), opts);
}
export function useLimitBreakPool(dateMs?: number, opts?: Opts) {
  return useLive("/api/a-share/special-data/limit-break-pool", { page: 1, size: 100, sort_field: "open_times", sort_dir: "desc", ...(dateMs ? { date_ms: dateMs } : {}) }, [], (r) => N.normalizePool(r, "break"), opts);
}

export function useLimitLadder(opts?: Opts) {
  return useLive("/api/a-share/special-data/limit-up-ladder", {}, [], N.normalizeLadder, opts);
}

/** board_type 合法值：all / org / hot_money */
export function useDragonTiger(boardType = "all", opts?: Opts) {
  return useLive("/api/a-share/special-data/dragon-tiger-list", { board_type: boardType }, [], N.normalizeDragonTiger, opts);
}

export function useDragonTigerDepartments(departmentId: string, opts?: Opts) {
  return useLive(departmentId ? "/api/a-share/special-data/dragon-tiger-department-history" : null, { department_id: departmentId, page: 1, size: 30 }, [], N.normalizeDeptHistory, opts);
}

export function useDragonTigerClassic(departmentId: string) {
  return useLive(departmentId ? "/api/a-share/special-data/dragon-tiger-department-classic-record" : null, { department_id: departmentId }, { departmentId: "", departmentName: "", thscode: "", stockName: "", boardPattern: "" } as DeptClassicInfo, N.normalizeDeptClassic);
}

export function useHotList(period = "day", opts?: Opts) {
  return useLive("/api/a-share/special-data/hot-stock-list", { period, limit: 50 }, [], N.normalizeHot, opts);
}

export function useHotListHistory(date: string, opts?: Opts) {
  return useLive(date ? "/api/a-share/special-data/hot-stock-list-history" : null, { date }, [], N.normalizeHot, opts);
}

export function useHotRankTrend(thscode: string, startDate?: string, endDate?: string) {
  return useLive(
    thscode ? "/api/a-share/special-data/hot-stock-rank-trend" : null,
    { thscode, start_date: startDate ?? isoDate(-14), end_date: endDate ?? isoDate(0) },
    [],
    N.normalizeHotRankTrend,
  );
}

export function useSkyrocket(period = "hour", opts?: Opts) {
  return useLive("/api/a-share/special-data/skyrocket-list", { period, limit: 50 }, [], N.normalizeHot, opts);
}

export function useAbnormalMonitor(state: string = "current", opts?: Opts) {
  return useLive("/api/a-share/special-data/abnormal-monitor-list", { state, page: 1, size: 30 }, [], N.normalizeAbnormal, opts);
}

export function useAnomalyList(tagCodes = "", opts?: Opts) {
  return useLive("/api/a-share/special-data/anomaly-analysis-list", tagCodes ? { tag_codes: tagCodes } : {}, [], N.normalizeStockAnomaly, opts);
}

export function useAuctionSnapshot(codes: string[], opts?: Opts) {
  return useLive(codes.length ? "/api/a-share/auction/snapshot" : null, { thscodes: codes.join(","), stage: "final" }, [], N.normalizeAuction, opts);
}

export function useAuctionBenchmark(opts?: Opts) {
  return useLive("/api/a-share/auction/short-term-benchmark", { date: recentWeekday() }, [], N.normalizeAuctionBenchmark, opts);
}

export function useAuctionOpportunityDates(opts?: Opts) {
  return useLive("/api/a-share/special-data/auction-opportunity-dates", {}, [] as string[], N.normalizeAuctionDates, opts);
}

export function useAuctionOpportunities(date?: string, opts?: Opts) {
  return useLive(
    "/api/a-share/special-data/auction-stock-opportunities",
    { ...(date ? { date } : {}), page: 1, size: 20, market: "a_share" },
    [] as AuctionOppRow[],
    N.normalizeAuctionOpportunities,
    opts,
  );
}

export function useChipShape(opts?: Opts) {
  return useLive("/api/a-share/special-data/chip-shape-stocks", { shape: "double_peak", page: 1, size: 20 }, [], N.normalizeAbnormal, opts);
}

export function useTurnoverPrediction(opts?: Opts) {
  return useLive("/api/a-share/special-data/turnover-prediction-snapshot", {}, [], N.normalizeTurnoverPrediction, opts);
}

/* ---------- 指数与板块 ---------- */

export function useIndexCatalog(tag = "cn_concept", opts?: Opts) {
  return useLive("/api/a-share-index/catalog/ths-index-list", { tag }, [], N.normalizeIndexCatalog, opts);
}

/** 板块目录合并指数快照涨跌幅（ths-index-list 只返回代码与名称，需另查 snapshot） */
export function useIndexCatalogWithQuotes(tag = "cn_concept", opts?: Opts) {
  const cat = useIndexCatalog(tag, opts);
  const codes = cat.data.map((c) => c.thscode).join(",");
  const snap = useLive<Quote[]>(codes ? "/api/a-share-index/prices/snapshot" : null, { thscodes: codes }, [], N.normalizeSnapshot, { ...opts, enabled: Boolean(codes) });
  return useMemo(() => ({
    ...cat,
    data: N.mergeIndexQuotes(cat.data, snap.data),
    quotesLoading: snap.loading,
    quotesError: snap.error,
  }), [cat, snap.data, snap.loading, snap.error]);
}

export function useIndexDetail(code: string, opts?: Opts) {
  return {
    quote: useLive("/api/a-share-index/prices/snapshot", { thscodes: code }, emptyQuote(code), (r: any) => {
      const q = N.normalizeSnapshot(r)[0];
      if (q) q.name = "";
      return q ?? emptyQuote(code);
    }, opts),
    kline: useLive("/api/a-share-index/prices/historical", { thscode: code, interval: "1d", start: Date.now() - 365 * 86400_000, end: Date.now(), adjust: "none" }, [], N.normalizeKline, opts),
    constituentsRaw: useLive<{ thscode: string; ticker: string; name: string }[]>("/api/a-share-index/constituents/ths-stock-list", { thscode: code }, [], (r: any) => (r?.data?.item ?? []).map((o: any) => ({ thscode: String(o.thscode ?? ""), ticker: String(o.ticker ?? ""), name: String(o.name ?? "") })), opts),
    flow: useLive("/api/a-share-index/capital-flow/intraday", { thscode: code, interval: "1m", start: Date.now() - 86400_000, end: Date.now() }, [], N.normalizeFlow, opts),
  };
}

export function useIndexConstituentQuotes(codes: string[], nameMap: Record<string, string>) {
  const key = codes.join(",");
  return useAsyncData<Quote[]>(
    `idx-const-quotes:${key}`,
    async () => {
      if (!codes.length) return [];
      const out: Quote[] = [];
      for (let i = 0; i < codes.length; i += 150) {
        const chunk = codes.slice(i, i + 150).join(",");
        const res = await proxyGet("/api/a-share/prices/snapshot", { thscodes: chunk });
        if (!res.ok) throw new Error(friendlyApiError(res.code, res.message));
        out.push(...N.normalizeSnapshot(res.raw));
      }
      return out.map((q) => ({ ...q, name: nameMap[q.thscode] || q.name }));
    },
    [],
    30000,
  );
}

export function useNewConcepts(opts?: Opts) {
  return useLive("/api/a-share-index/baseinfo/new-concepts", {}, [], N.normalizeIndexCatalog, opts);
}

/* ---------- 基金 ---------- */

export function useFundProfile(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/profile/detail" : null, { thscode: code }, {} as FundProfile, N.normalizeFundProfile, opts);
}

/** 批量拉取多只基金资料（基金卡片列表用） */
export function useFundProfilesBatch(codes: string[]) {
  const key = codes.join(",");
  return useAsyncData<Record<string, FundProfile>>(
    `fund-profiles:${key}`,
    codes.length
      ? async () => {
          const out: Record<string, FundProfile> = {};
          const pool = [...codes];
          async function worker() {
            while (pool.length) {
              const c = pool.shift()!;
              try {
                const res = await proxyGet("/api/fund/profile/detail", { thscode: c });
                if (res.ok) out[c] = N.normalizeFundProfile(res.raw);
              } catch { /* skip */ }
            }
          }
          await Promise.all([worker(), worker(), worker(), worker()]);
          return out;
        }
      : null,
    {},
  );
}

export function useFundNav(code: string, range = "year", opts?: Opts) {
  return useLive(code ? "/api/fund/performance/nav" : null, { thscode: code, range, nav_type: "unit,adj" }, [], N.normalizeFundNav, opts);
}

export function useFundNavSnapshot(codes: string[]) {
  return useLive(codes.length ? "/api/fund/performance/nav-snapshot" : null, { thscodes: codes.join(",") }, [], N.normalizeNavSnapshot);
}

export function useFundReturns(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/performance/returns" : null, { thscode: code }, [], N.normalizeFundReturns, opts);
}

export function useFundDrawdowns(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/performance/drawdowns" : null, { thscode: code }, [], N.normalizeDrawdowns, opts);
}

export function useFundIndicatorsHistorical(code: string, opts?: Opts) {
  return useLive<any[]>(code ? "/api/fund/performance/indicators-historical" : null, { thscode: code, start: Date.now() - 365 * 86400_000, end: Date.now() }, [], (r) => r?.data?.item ?? [], opts);
}

export function useFundHoldings(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/portfolio/holdings" : null, { thscode: code }, [], N.normalizeHoldings, opts);
}

export function useFundStockReportDates(code: string) {
  return useLive<{ label: string; startMs: number; endMs: number; endDate: string }[]>(code ? "/api/fund/portfolio/stock-report-dates" : null, { thscode: code, report_type: "quarter" }, [], (r) => (r?.data?.item ?? []).map((x: any) => {
    const endDate = x.end_date_ms ? isoFromMs(Number(x.end_date_ms)) : "";
    return { label: `${endDate} 报告期`, startMs: x.start_date_ms, endMs: x.end_date_ms, endDate };
  }));
}

function isoFromMs(ms: number): string {
  return new Date(ms + 8 * 3600_000).toISOString().slice(0, 10);
}

export function useFundStockHistory(code: string, endDate: string) {
  return useLive(code && endDate ? "/api/fund/portfolio/stock-history" : null, { thscode: code, report_type: "quarter", end_date: endDate }, [], N.normalizeStockHistory);
}

export function useFundBondHistory(code: string, endDate: string) {
  return useLive(code && endDate ? "/api/fund/portfolio/bond-history" : null, { thscode: code, report_type: "quarter", end_date: endDate }, [], N.normalizeStockHistory);
}

export function useFundAlloc(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/portfolio/asset-allocation" : null, { thscode: code }, [], N.normalizeAlloc, opts);
}

export function useFundAllocHistory(code: string) {
  return useLive(code ? "/api/fund/portfolio/asset-allocation" : null, { thscode: code }, [], N.normalizeAllocHistory);
}

export function useFundIndustry(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/portfolio/industry-allocation" : null, { thscode: code }, [], N.normalizeAlloc, opts);
}

export function useFundManagerDetail(managerId: string) {
  return useLive(managerId ? "/api/fund/managers/detail" : null, { manager_id: managerId }, [], N.normalizeManagers);
}

export function useFundManagers(managerId: string, opts?: Opts) {
  return useFundManagerDetail(managerId);
}

export function useFundManagerExperience(managerId: string) {
  return useLive<{ awards: string[]; heavyAssets: { kind: string; name: string; scale?: number }[]; history: any[] }>(managerId ? "/api/fund/managers/experience" : null, { manager_id: managerId }, { awards: [] as string[], heavyAssets: [] as { kind: string; name: string; scale?: number }[], history: [] as any[] }, (r) => {
    const arr = r?.data?.item ?? [];
    const o = arr[0] ?? {};
    const heavy: { kind: string; name: string; scale?: number }[] = [];
    const ha = o.heavy_assets;
    if (ha && typeof ha === "object" && !Array.isArray(ha)) {
      const kindMap: Record<string, string> = { stock: "股票", bond: "债券", fund: "基金", noble_metal: "贵金属" };
      for (const [k, list] of Object.entries(ha)) {
        if (Array.isArray(list)) {
          for (const it of list.slice(0, 5) as any[]) heavy.push({ kind: kindMap[k] ?? k, name: String(it.trade_name ?? it.name ?? it.trade_code ?? ""), scale: Number(it.scale ?? it.rate ?? 0) || undefined });
        }
      }
    } else if (Array.isArray(ha)) {
      for (const it of ha) heavy.push(typeof it === "string" ? { kind: "资产", name: it } : { kind: "资产", name: String(it?.trade_name ?? JSON.stringify(it)) });
    }
    const ih = o.investment_history;
    const histList: any[] = ih && typeof ih === "object" && !Array.isArray(ih)
      ? Object.values(ih).map((it: any) => ({ name: String(it.name ?? ""), code: String(it.code ?? ""), type: String(it.type ?? ""), start: String(it.start ?? ""), end: String(it.end ?? ""), profit: it.sy_info?.sy != null ? `${it.sy_info.sy}%` : (it.sh_rate != null ? `${it.sh_rate}%` : "--") }))
      : Array.isArray(ih) ? ih.map((it: any) => ({ name: String(it.name ?? it.fund_name ?? ""), code: String(it.code ?? ""), type: String(it.type ?? ""), start: String(it.start ?? ""), end: String(it.end ?? ""), profit: String(it.sy_info?.sy ?? "--") })) : [];
    return {
      awards: Array.isArray(o.awards) ? o.awards.map((x: any) => typeof x === "string" ? x : JSON.stringify(x)) : [],
      heavyAssets: heavy,
      history: histList.slice(0, 30),
    };
  });
}

export function useFundManagerStyle(managerId: string) {
  return useLive<{ repFund: string; repFundCode: string; idea: string; scale: number; industries: { name: string; ratio?: number }[]; prefs: { reportTag: string; percent: number[]; scale: number | null }[] }>(managerId ? "/api/fund/managers/investment-style" : null, { manager_id: managerId }, { repFund: "", repFundCode: "", idea: "", scale: 0, industries: [] as { name: string; ratio?: number }[], prefs: [] as { reportTag: string; percent: number[]; scale: number | null }[] }, (r) => {
    const o = (r?.data?.item ?? [])[0] ?? {};
    const prefs = (Array.isArray(o.industry_preferences) ? o.industry_preferences : []).map((x: any) => ({ reportTag: String(x.report_tag ?? ""), percent: Array.isArray(x.percent) ? x.percent.map((n: any) => Number(n)) : [], scale: x.total_fund_scale != null ? Number(x.total_fund_scale) : null }));
    return {
      repFund: String(o.representative_fund_name ?? ""),
      repFundCode: String(o.representative_fund_thscode ?? ""),
      idea: String(o.investment_idea ?? ""),
      scale: Number(o.total_fund_scale ?? 0),
      industries: prefs.map((p: any) => ({ name: `${p.reportTag} 年行业配置规模`, ratio: undefined })),
      prefs,
    };
  });
}

export function useFundManagerPerformance(managerId: string) {
  return useLive<{ time: number; value: number }[]>(managerId ? "/api/fund/managers/performance" : null, { manager_id: managerId, range: "year" }, [], (r) => {
    return (r?.data?.item ?? []).map((o: any) => ({ time: Number(o.date_ms ?? 0), value: Math.round(Number(o.manager_return_pct ?? 0) * 100) / 100 })).filter((x: { time: number }) => x.time > 0).sort((a: { time: number }, b: { time: number }) => a.time - b.time);
  });
}

export function useFundHolders(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/holders/top" : null, { thscode: code, limit: 10 }, [], N.normalizeHolders, opts);
}

export function useFundHolderStructure(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/holders/detail" : null, { thscode: code, merge_scope: "all" }, [], N.normalizeHolderStructure, opts);
}

export function useFundDividends(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/corporate-actions/dividends" : null, { thscode: code }, [], N.normalizeDividends, opts);
}

export function useFundMarket(code: string, opts?: Opts) {
  return useLive<Quote[]>(code ? "/api/fund/market/snapshot" : null, { thscode: code }, [], (r) => N.normalizeSnapshot(r).map((q) => ({ ...q, name: code })), opts);
}

export function useFundMarketBatch(codes: string[]) {
  return useLive(codes.length ? "/api/fund/market/snapshot" : null, { thscode: codes.join(",") }, [], N.normalizeSnapshot);
}

export function useFundKline(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/market/historical" : null, { thscode: code, interval: "1d", start: Date.now() - 365 * 86400_000, end: Date.now() }, [], N.normalizeKline, opts);
}

export function useFundFinancials(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/financials/indicators" : null, { thscode: code }, [], (r) => N.normalizeFundFinTables(r, "indicators"), opts);
}

export function useFundFinTables(code: string, kind: "indicators" | "income" | "balance", opts?: Opts) {
  const path = kind === "indicators" ? "/api/fund/financials/indicators" : kind === "income" ? "/api/fund/financials/income-statements" : "/api/fund/financials/balance-sheets";
  return useLive(code ? path : null, { thscode: code }, [], (r) => N.normalizeFundFinTables(r, kind), opts);
}

export function useFundDiagnostics(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/diagnostics/detail" : null, { thscode: code }, [], N.normalizeFundDiagnostics, opts);
}

export function useFundNews(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/news/article-list" : null, { thscode: code, limit: 10 }, [], N.normalizeNewsFlash, opts);
}

export function useFundOfferings(status: "active" | "upcoming", opts?: Opts) {
  return useLive("/api/fund/offerings/list", { subscribe: status }, [], N.normalizeOfferings, opts);
}

export function useFundCompany(companyId: string, opts?: Opts) {
  return useLive<ReturnType<typeof N.normalizeCompany>>(companyId ? "/api/fund/companies/detail" : null, { company_id: companyId }, {} as any, N.normalizeCompany, opts);
}

export function useFundQuota(tab = '["remen"]', buy?: boolean, opts?: Opts) {
  return useLive<{ funds: { thscode: string; fundName: string; quota: string; year: string; group: string }[]; groups: string[] }>("/api/fund/quota/list", { tab, ...(buy !== undefined ? { buy } : {}) }, { funds: [] as { thscode: string; fundName: string; quota: string; year: string; group: string }[], groups: [] as string[] }, (r) => {
    const groups: string[] = [];
    const funds: { thscode: string; fundName: string; quota: string; year: string; group: string }[] = [];
    const arr = Array.isArray(r?.data) ? r.data : [];
    for (const g of arr) {
      for (const sub of g?.sub_tab ?? []) {
        const gname = `${g.name}/${sub.name}`;
        groups.push(gname);
        for (const f of sub?.fund_list ?? []) {
          funds.push({ thscode: String(f.thscode ?? ""), fundName: String(f.fund_name ?? ""), quota: String(f.quota ?? ""), year: String(f.year ?? ""), group: gname });
        }
      }
    }
    return { funds, groups };
  }, opts);
}

export function useFundQuotaSummary(tab = '["nazhi100"]', opts?: Opts) {
  return useLive<{ name: string; unlimited: string; totalLimit: string; total: string; buy: string }[]>("/api/fund/quota/summary", { tab }, [] as { name: string; unlimited: string; totalLimit: string; total: string; buy: string }[], (r) => {
    const arr = Array.isArray(r?.data) ? r.data : [];
    return arr.map((o: any) => ({ name: String(o.name ?? ""), unlimited: String(o.unlimited ?? ""), totalLimit: String(o.total_limit ?? ""), total: String(o.total ?? ""), buy: String(o.buy ?? "") }));
  }, opts);
}

export function useEtfFlow(opts?: Opts) {
  return useLive("/api/fund/etf-flow/net-inflow-historical", {}, [], N.normalizeFlow, opts);
}

export interface BacktestParams {
  thscode: string;
  buy_conditions: string;
  sell_conditions: string;
  buy_frequency_type: string;
  max_buy_times: number;
  per_buy_amount: number;
}

export function useFundBacktest(params: BacktestParams | null, opts?: Opts) {
  return useLive(params ? "/api/fund/backtest/result" : null, params ? { ...params } : {}, { startDate: "", endDate: "", strategyReturn: null, fundReturn: null, excessReturn: null, winRate: null, maxDrawdown: null, tradeCount: 0, curve: [], trades: [] } as BacktestData, N.normalizeBacktest, opts);
}

export function useFundBacktestIndicators(opts?: Opts) {
  return useLive<{ code: string; name: string; operations: string }[]>("/api/fund/backtest/indicators", {}, [] as { code: string; name: string; operations: string }[], (r) => {
    const arr = Array.isArray(r?.data) ? r.data : r?.data?.item ?? [];
    return arr.map((o: any) => ({
      code: String(o.indicator_code ?? ""),
      name: String(o.indicator_name ?? o.indicator_code ?? ""),
      operations: String(o.support_operation ?? ">,<").replace(/[,\s]+/g, "/"),
    })).filter((x: any) => x.code);
  }, opts);
}

/* ---------- 期货 / 期权 ---------- */

export function useFuturesVarieties(opts?: Opts) {
  return useLive("/api/futures/varieties/list", {}, [], N.normalizeVarieties, opts);
}

/** 品种资料 + 品种日持仓（含主力收盘价与涨跌幅）合并真实行情 */
export function useFuturesVarietiesWithQuote(tradeDate: string, opts?: Opts) {
  const v = useFuturesVarieties(opts);
  const pos = useLive<any[]>(tradeDate ? "/api/futures/positions/variety-daily" : null, { date: tradeDate }, [], (r) => (r?.data?.item ?? []), { enabled: Boolean(tradeDate) });
  return useMemo(() => {
    const pmap = new Map<string, any>((pos.data as any[]).map((p: any) => [String(p.variety_code), p]));
    const data = v.data.map((item) => {
      const p = pmap.get(item.code);
      if (!p) return item;
      const close = Number(p.main_close_price ?? 0);
      const chg = Number(p.main_change_ratio ?? 0);
      return {
        ...item,
        last: close || item.last,
        changePct: Number.isFinite(chg) ? (Math.abs(chg) <= 1 && chg !== 0 ? Math.round(chg * 10000) / 100 : Math.round(chg * 100) / 100) : item.changePct,
        name: item.name || String(p.variety_name ?? ""),
      };
    });
    return { ...v, data, quoteLoading: pos.loading, quoteError: pos.error };
  }, [v.data, v.status, pos.data, pos.loading, pos.error, v]);
}

export type FuturesListMode = "main" | "secondary" | "continuous" | "list" | "commodity";

export function useFuturesContracts(mode: FuturesListMode = "main", variety?: string, opts?: Opts) {
  const path =
    mode === "main" ? "/api/futures/contracts/main-list" :
    mode === "secondary" ? "/api/futures/contracts/secondary-main-list" :
    mode === "continuous" ? "/api/futures/contracts/main-continuous-list" :
    mode === "commodity" ? "/api/futures/contracts/commodity-index-list" :
    "/api/futures/contracts/list";
  return useLive(path, mode === "list" ? { limit: 500, offset: 0 } : {}, [], (r) => {
    const list = N.normalizeContracts(r);
    return variety ? list.filter((c) => c.variety === variety) : list;
  }, opts);
}

export function useFuturesDetail(code: string, opts?: Opts) {
  return useLive<ContractInfo | null>(code ? "/api/futures/contracts/detail" : null, { thscode: code }, null as ContractInfo | null, (r) => N.normalizeContracts({ data: { item: [r?.data ?? {}] } })[0] ?? null, opts);
}

export function useFuturesKline(code: string, opts?: Opts) {
  return useLive(code ? "/api/futures/prices/daily" : null, { thscode: code, time_period: "day_1", start: Date.now() - 365 * 86400_000, end: Date.now() }, [], N.normalizeKline, opts);
}

export function useFuturesIntraday(code: string, opts?: Opts) {
  return useLive(code ? "/api/futures/prices/intraday" : null, { thscode: code, session: "intraday" }, [], N.normalizeIntraday, opts);
}

export function useFuturesPositions(date?: string, opts?: Opts) {
  return useLive("/api/futures/positions/variety-daily", { date: date || recentWeekday() }, [], N.normalizePositions, opts);
}

export function useFuturesContractPositions(code: string, variety: string, date: string, opts?: Opts) {
  return useLive(code && variety && date ? "/api/futures/positions/contract-daily" : null, { thscode: code, variety, date }, [], N.normalizePositions, opts);
}

export function useFuturesCompanies(opts?: Opts) {
  return useLive<{ id: string; name: string }[]>("/api/futures/positions/company-list", {}, [], (r) => (r?.data?.item ?? []).map((x: any) => ({ id: String(x.company_id ?? ""), name: String(x.company_name ?? "") })), opts);
}

export function useFuturesCompanyVarietyPositions(varieties: string, date: string, opts?: Opts) {
  // company-variety-daily 必填参数为 varieties（1-5 个大写品种逗号分隔）与 date
  return useLive(varieties && date ? "/api/futures/positions/company-variety-daily" : null, { varieties, date }, [], N.normalizePositions, opts);
}

export function useFuturesBasis(code: string, opts?: Opts) {
  return useLive(code ? "/api/futures/basis/historical" : null, { thscode: code }, [], N.normalizeBasis, opts);
}

export function useFuturesMainBasis(opts?: Opts) {
  return useLive<ReturnType<typeof N.normalizeBasisLatest>>("/api/futures/basis/main-continuous-latest", {}, [], (r) => {
    const list = N.normalizeBasisLatest(r);
    const seen = new Set<string>();
    return list.filter((x) => { if (seen.has(x.thscode)) return false; seen.add(x.thscode); return true; });
  }, opts);
}

export function useFuturesWarehouse(code: string, startDate?: string, endDate?: string, opts?: Opts) {
  return useLive(code ? "/api/futures/warehouse-receipts/historical" : null, { thscode: code, start_date: startDate ?? isoDate(-45), end_date: endDate ?? isoDate(0) }, [], N.normalizeWarehouse, opts);
}

export function useFuturesCalendar(code: string, opts?: Opts) {
  return useLive(code ? "/api/futures/calendar/trading-schedule" : null, { thscode: code, start_date: isoDate(0), end_date: isoDate(30) }, [], N.normalizeCalendar, opts);
}

export function useFuturesSessionTimeline(code: string, opts?: Opts) {
  return useLive(code ? "/api/futures/calendar/session-timeline" : null, { thscode: code }, { thscode: "", name: "", sessions: [] }, N.normalizeSessionTimeline, opts);
}

export function useFuturesF10(variety: string, opts?: Opts) {
  return useLive(variety ? "/api/futures/fundamentals/indicators-historical" : null, { variety, limit: 20 }, [] as any[], (r) => r?.data?.item ?? [], opts);
}

export function useFuturesVarietyPlates(opts?: Opts) {
  return useLive("/api/futures/variety-plates/list", {}, [] as { name: string; count: number; varieties: string[] }[], (r) => {
    const arr = r?.data?.item ?? [];
    const m = new Map<string, string[]>();
    for (const o of arr) {
      const p = String(o.plate_name ?? "");
      if (!p) continue;
      if (!m.has(p)) m.set(p, []);
      m.get(p)!.push(String(o.variety_code ?? ""));
    }
    return Array.from(m.entries()).map(([name, vars]) => ({ name, count: new Set(vars).size, varieties: Array.from(new Set(vars)) }));
  }, opts);
}

export function useOptionsVarieties(opts?: Opts) {
  return useLive("/api/options/varieties/list", {}, [], N.normalizeVarieties, opts);
}

export function useOptionsContracts(opts?: Opts) {
  return useLive("/api/options/contracts/list", { limit: 1000, offset: 0 }, [], N.normalizeContracts, opts);
}

export function useOptionsContractDetail(code: string, opts?: Opts) {
  return useLive<ContractInfo | null>(code ? "/api/options/contracts/detail" : null, { thscode: code }, null as ContractInfo | null, (r) => N.normalizeContracts({ data: { item: [r?.data ?? {}] } })[0] ?? null, opts);
}

export function useOptionsKline(code: string, opts?: Opts) {
  return useLive(code ? "/api/options/prices/daily" : null, { thscode: code, time_period: "day_1", start: Date.now() - 365 * 86400_000, end: Date.now() }, [], N.normalizeKline, opts);
}

export function useOptionsIntraday(code: string, opts?: Opts) {
  return useLive(code ? "/api/options/prices/intraday" : null, { thscode: code, session: "intraday" }, [], N.normalizeIntraday, opts);
}

export function useOptionsSessionTimeline(code: string, opts?: Opts) {
  return useLive(code ? "/api/options/calendar/session-timeline" : null, { thscode: code }, { thscode: "", name: "", sessions: [] }, N.normalizeSessionTimeline, opts);
}

/* ---------- 资讯 ---------- */

export function useNewsFlash(tagId = 21103, opts?: Opts) {
  return useLive("/api/news/flash/list", { tag_id: tagId, seq: "0" }, [], N.normalizeNewsFlash, opts);
}

export function useNewsFlashRefresh(tagId: number, seq: string, createTimeMs: number, enabled = false) {
  return useLive(enabled ? "/api/news/flash/refresh" : null, { tag_id: tagId, seq, create_time_ms: createTimeMs }, [], N.normalizeNewsFlash);
}

export function useNewsNotices(code: string, opts?: Opts) {
  return useLive(code ? "/api/news/notice/list" : null, { thscode: code, ctime: "0", limit: 30 }, [], N.normalizeNotices, opts);
}

export function useTopics(opts?: Opts) {
  return useLive("/api/news/topic/hot-list", { limit: 10 }, [], N.normalizeTopics, opts);
}

export function useAnomalyAnalysis(beginDate?: string, endDate?: string, opts?: Opts) {
  return useLive("/api/news/anomaly/analysis", { begin_date: beginDate || isoDate(-3), end_date: endDate || isoDate(0) }, [], N.normalizeNewsAnomaly, opts);
}

export function useEvents(opts?: Opts) {
  return useLive("/api/news/events/search", { size: 20 }, [], N.normalizeEvents, opts);
}

export function useArticle(encodedSeq: string, opts?: Opts) {
  return useLive(encodedSeq ? "/api/news/article/detail" : null, { client_type: "WEB", encoded_seq: encodedSeq }, { title: "", author: "", summary: "", content: "", source: "", publishTime: 0, isFlash: true }, N.normalizeArticle, opts);
}

/* ---------- 港股 / 新股 ---------- */

export function useHkIpo(status: "subscribable" | "awaiting_listing", opts?: Opts) {
  return useLive("/api/hk-share/ipo/calendar-list", { status }, [], N.normalizeHkIpo, opts);
}

export function useHkApplication(page = 1, opts?: Opts) {
  return useLive("/api/hk-share/ipo/application-list", { page }, [] as { companyName: string; applicationDate: string }[], N.normalizeHkApplication, opts);
}

export function useHkIssueDetail(issueCode: string, opts?: Opts) {
  return useLive(
    issueCode ? "/api/hk-share/ipo/issue-detail" : null,
    { issue_code: issueCode },
    { issueCode: "", ticker: "", currency: "HKD", name: "", priceLow: 0, priceHigh: 0, lots: 0, entryFee: 0, listingDate: "", statusText: "" },
    (r) => {
      const d = r?.data ?? {};
      const range = d.issue_price_range ?? {};
      return {
        issueCode: String(d.issue_code ?? issueCode),
        ticker: String(d.issue_code ?? ""),
        currency: String(d.currency ?? "HKD"),
        name: "",
        priceLow: Number(range.lower ?? 0),
        priceHigh: Number(range.upper ?? 0),
        lots: Number(d.lot_size ?? 0),
        entryFee: Number(d.entry_fee ?? 0),
        statusText: String(d.currency ?? "HKD"),
        listingDate: "",
      };
    },
    opts,
  );
}

export function useIpoCalendar(market: "sh_sz" | "bj", status: "upcoming" | "subscribable" | "awaiting_listing", opts?: Opts) {
  return useLive("/api/a-share/ipo/calendar-list", { market, status }, [], N.normalizeAshareIpo, opts);
}

export function useWatchlistQuotes(codes: string[], opts?: Opts) {
  return useStockQuotes(codes, opts);
}

export const AX_CODES = ["600519.SH", "300750.SZ", "000858.SZ", "601318.SH", "000001.SZ", "600036.SH", "002594.SZ", "688981.SH", "600030.SH", "000333.SZ"];
