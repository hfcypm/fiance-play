"use client";
import { useMemo } from "react";
import { isoDate, recentWeekday } from "@/domain/calendar";
import { useLive } from "@/hooks/useLive";
import type { Opts } from "@/hooks/useLive";
import type { ContractInfo } from "@/lib/types";
import type { CompanyPositionRow, ContractHistoryData, F10Indicator } from "./types";
import { normalizeBasis, normalizeBasisLatest, normalizeCompanyPositions, normalizeContractHistory, normalizeContracts, normalizeF10Indicators, normalizePositions, normalizeSessionTimeline, normalizeVarieties, normalizeWarehouse } from "./mapper";
import { normalizeCalendar } from "@/modules/meta/mapper";
import { normalizeIntraday, normalizeKline } from "@/modules/market/mapper";

/* ---------- 期货 / 期权 ---------- */

export function useFuturesVarieties(opts?: Opts) {
  return useLive("/api/futures/varieties/list", {}, [], normalizeVarieties, opts);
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
  }, [pos.data, pos.loading, pos.error, v]);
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
    const list = normalizeContracts(r);
    return variety ? list.filter((c) => c.variety === variety) : list;
  }, opts);
}

export function useFuturesDetail(code: string, opts?: Opts) {
  return useLive<ContractInfo | null>(code ? "/api/futures/contracts/detail" : null, { thscode: code }, null as ContractInfo | null, (r) => normalizeContracts({ data: { item: [r?.data ?? {}] } })[0] ?? null, opts);
}

export function useFuturesKline(code: string, opts?: Opts) {
  return useLive(code ? "/api/futures/prices/daily" : null, { thscode: code, time_period: "day_1" }, [], normalizeKline, { ...opts, rangeDays: 365 });
}

export function useFuturesIntraday(code: string, opts?: Opts) {
  return useLive(code ? "/api/futures/prices/intraday" : null, { thscode: code, session: "intraday" }, [], normalizeIntraday, opts);
}

export function useFuturesPositions(date?: string, opts?: Opts) {
  return useLive("/api/futures/positions/variety-daily", { date: date || recentWeekday() }, [], normalizePositions, opts);
}

export function useFuturesContractPositions(code: string, variety: string, date: string, opts?: Opts) {
  return useLive(code && variety && date ? "/api/futures/positions/contract-daily" : null, { thscode: code, variety, date }, [], normalizePositions, opts);
}

export function useFuturesCompanies(opts?: Opts) {
  return useLive<{ id: string; name: string }[]>("/api/futures/positions/company-list", {}, [], (r) => (r?.data?.item ?? []).map((x: any) => ({ id: String(x.company_id ?? ""), name: String(x.company_name ?? "") })), opts);
}

export function useFuturesCompanyVarietyPositions(varieties: string, date: string, opts?: Opts) {
  // company-variety-daily 必填参数为 varieties（1-5 个大写品种逗号分隔）与 date
  return useLive<CompanyPositionRow[]>(varieties && date ? "/api/futures/positions/company-variety-daily" : null, { varieties, date }, [], normalizeCompanyPositions, opts);
}

export function useFuturesContractHistorical(thscode: string, variety: string, company: string, startDate: string, opts?: Opts) {
  const enabled = Boolean(thscode && variety && company && startDate);
  return useLive<ContractHistoryData>(
    enabled ? "/api/futures/positions/contract-historical" : null,
    { thscode, variety, company, start_date: startDate },
    { startDate: "", endDate: "", positions: [], averages: [] },
    normalizeContractHistory,
    opts,
  );
}

export function useFuturesBasis(code: string, opts?: Opts) {
  return useLive(code ? "/api/futures/basis/historical" : null, { thscode: code }, [], normalizeBasis, opts);
}

export function useFuturesMainBasis(opts?: Opts) {
  return useLive<ReturnType<typeof normalizeBasisLatest>>("/api/futures/basis/main-continuous-latest", {}, [], (r) => {
    const list = normalizeBasisLatest(r);
    const seen = new Set<string>();
    return list.filter((x) => { if (seen.has(x.thscode)) return false; seen.add(x.thscode); return true; });
  }, opts);
}

export function useFuturesWarehouse(code: string, startDate?: string, endDate?: string, opts?: Opts) {
  return useLive(code ? "/api/futures/warehouse-receipts/historical" : null, { thscode: code, start_date: startDate ?? isoDate(-45), end_date: endDate ?? isoDate(0) }, [], normalizeWarehouse, opts);
}

export function useFuturesCalendar(code: string, opts?: Opts) {
  return useLive(code ? "/api/futures/calendar/trading-schedule" : null, { thscode: code, start_date: isoDate(0), end_date: isoDate(30) }, [], normalizeCalendar, opts);
}

export function useFuturesSessionTimeline(code: string, opts?: Opts) {
  return useLive(code ? "/api/futures/calendar/session-timeline" : null, { thscode: code }, { thscode: "", name: "", sessions: [] }, normalizeSessionTimeline, opts);
}

export function useFuturesF10(indicatorIds: string, startDate: string, endDate: string, opts?: Opts) {
  const enabled = Boolean(indicatorIds && startDate && endDate);
  return useLive<F10Indicator[]>(
    enabled ? "/api/futures/fundamentals/indicators-historical" : null,
    { indicator_ids: indicatorIds, start_date: startDate, end_date: endDate },
    [],
    normalizeF10Indicators,
    opts,
  );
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
  return useLive("/api/options/varieties/list", {}, [], normalizeVarieties, opts);
}

export function useOptionsContracts(opts?: Opts) {
  return useLive("/api/options/contracts/list", { limit: 1000, offset: 0 }, [], normalizeContracts, opts);
}

export function useOptionsContractDetail(code: string, opts?: Opts) {
  return useLive<ContractInfo | null>(code ? "/api/options/contracts/detail" : null, { thscode: code }, null as ContractInfo | null, (r) => normalizeContracts({ data: { item: [r?.data ?? {}] } })[0] ?? null, opts);
}

export function useOptionsKline(code: string, opts?: Opts) {
  return useLive(code ? "/api/options/prices/daily" : null, { thscode: code, time_period: "day_1" }, [], normalizeKline, { ...opts, rangeDays: 365 });
}

export function useOptionsIntraday(code: string, opts?: Opts) {
  return useLive(code ? "/api/options/prices/intraday" : null, { thscode: code, session: "intraday" }, [], normalizeIntraday, opts);
}

export function useOptionsSessionTimeline(code: string, opts?: Opts) {
  return useLive(code ? "/api/options/calendar/session-timeline" : null, { thscode: code }, { thscode: "", name: "", sessions: [] }, normalizeSessionTimeline, opts);
}
