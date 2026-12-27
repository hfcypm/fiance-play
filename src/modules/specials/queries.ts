"use client";
import { isoDate, recentWeekday } from "@/domain/calendar";
import { useLive } from "@/hooks/useLive";
import type { Opts } from "@/hooks/useLive";
import type { AuctionOppRow, DeptClassicInfo } from "@/lib/types";
import { normalizeAbnormal, normalizeAuctionBenchmark, normalizeAuctionDates, normalizeAuctionOpportunities, normalizeDeptClassic, normalizeDeptHistory, normalizeDragonTiger, normalizeHot, normalizeHotRankTrend, normalizeLadder, normalizeLimitStats, normalizePool, normalizeStockAnomaly, normalizeTurnoverPrediction } from "./mapper";
import { normalizeAuction } from "@/modules/market/mapper";

/* ---------- 特色数据 ---------- */

export function useLimitStats(date?: string, opts?: Opts) {
  return useLive("/api/a-share/special-data/limit-up-statistics", date ? { date } : {}, { date: "", limitUpCount: 0, openCount: 0, touchedCount: 0, sealRate: 0, levels: [], exactBoards: [] }, normalizeLimitStats, opts);
}

export function useLimitUpPool(dateMs?: number, opts?: Opts) {
  return useLive("/api/a-share/special-data/limit-up-pool", { page: 1, size: 100, sort_field: "continue_day_cnt", sort_dir: "desc", ...(dateMs ? { date_ms: dateMs } : {}) }, [], (r) => normalizePool(r, "up"), opts);
}
export function useLimitDownPool(dateMs?: number, opts?: Opts) {
  return useLive("/api/a-share/special-data/limit-down-pool", { page: 1, size: 100, sort_field: "last_limit_time", sort_dir: "desc", ...(dateMs ? { date_ms: dateMs } : {}) }, [], (r) => normalizePool(r, "down"), opts);
}
export function useLimitBreakPool(dateMs?: number, opts?: Opts) {
  return useLive("/api/a-share/special-data/limit-break-pool", { page: 1, size: 100, sort_field: "open_times", sort_dir: "desc", ...(dateMs ? { date_ms: dateMs } : {}) }, [], (r) => normalizePool(r, "break"), opts);
}

export function useLimitLadder(opts?: Opts) {
  return useLive("/api/a-share/special-data/limit-up-ladder", {}, [], normalizeLadder, opts);
}

/** board_type 合法值：all / org / hot_money */
export function useDragonTiger(boardType = "all", opts?: Opts) {
  return useLive("/api/a-share/special-data/dragon-tiger-list", { board_type: boardType }, [], normalizeDragonTiger, opts);
}

export function useDragonTigerDepartments(departmentId: string, opts?: Opts) {
  return useLive(departmentId ? "/api/a-share/special-data/dragon-tiger-department-history" : null, { department_id: departmentId, page: 1, size: 30 }, [], normalizeDeptHistory, opts);
}

export function useDragonTigerClassic(departmentId: string) {
  return useLive(departmentId ? "/api/a-share/special-data/dragon-tiger-department-classic-record" : null, { department_id: departmentId }, { departmentId: "", departmentName: "", thscode: "", stockName: "", boardPattern: "" } as DeptClassicInfo, normalizeDeptClassic);
}

export function useHotList(period = "day", opts?: Opts) {
  return useLive("/api/a-share/special-data/hot-stock-list", { period, limit: 50 }, [], normalizeHot, opts);
}

export function useHotListHistory(date: string, opts?: Opts) {
  return useLive(date ? "/api/a-share/special-data/hot-stock-list-history" : null, { date }, [], normalizeHot, opts);
}

export function useHotRankTrend(thscode: string, startDate?: string, endDate?: string) {
  return useLive(
    thscode ? "/api/a-share/special-data/hot-stock-rank-trend" : null,
    { thscode, start_date: startDate ?? isoDate(-14), end_date: endDate ?? isoDate(0) },
    [],
    normalizeHotRankTrend,
  );
}

export function useSkyrocket(period = "hour", opts?: Opts) {
  return useLive("/api/a-share/special-data/skyrocket-list", { period, limit: 50 }, [], normalizeHot, opts);
}

export function useAbnormalMonitor(state: string = "current", opts?: Opts) {
  return useLive("/api/a-share/special-data/abnormal-monitor-list", { state, page: 1, size: 30 }, [], normalizeAbnormal, opts);
}

export function useAnomalyList(tagCodes = "", opts?: Opts) {
  return useLive("/api/a-share/special-data/anomaly-analysis-list", tagCodes ? { tag_codes: tagCodes } : {}, [], normalizeStockAnomaly, opts);
}

export function useAuctionSnapshot(codes: string[], opts?: Opts) {
  return useLive(codes.length ? "/api/a-share/auction/snapshot" : null, { thscodes: codes.join(","), stage: "final" }, [], normalizeAuction, opts);
}

export function useAuctionBenchmark(opts?: Opts) {
  return useLive("/api/a-share/auction/short-term-benchmark", { date: recentWeekday() }, [], normalizeAuctionBenchmark, opts);
}

export function useAuctionOpportunityDates(opts?: Opts) {
  return useLive("/api/a-share/special-data/auction-opportunity-dates", {}, [] as string[], normalizeAuctionDates, opts);
}

export function useAuctionOpportunities(date?: string, opts?: Opts) {
  return useLive(
    "/api/a-share/special-data/auction-stock-opportunities",
    { ...(date ? { date } : {}), page: 1, size: 20, market: "a_share" },
    [] as AuctionOppRow[],
    normalizeAuctionOpportunities,
    opts,
  );
}

export function useChipShape(shape = "double_peak", date?: string, opts?: Opts) {
  // chip-shape-dates 为 AI 客户端专用权限，日期默认由上游决定，不传 date
  return useLive("/api/a-share/special-data/chip-shape-stocks", { shape, ...(date ? { date } : {}), page: 1, size: 20 }, [], normalizeAbnormal, opts);
}

export function useTurnoverPrediction(opts?: Opts) {
  return useLive("/api/a-share/special-data/turnover-prediction-snapshot", {}, [], normalizeTurnoverPrediction, opts);
}
