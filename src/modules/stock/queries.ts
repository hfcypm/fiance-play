"use client";
import { recentWeekday } from "@/domain/calendar";
import { useLive } from "@/hooks/useLive";
import type { Opts } from "@/hooks/useLive";
import type { Quote } from "@/lib/types";
import type { StatementGroup, CapitalFlowSnapshot } from "./types";
import { normalizeAdjust, normalizeCapitalFlowSnapshot, normalizeFinIndicators, normalizeStatementGroups, normalizeStatements, normalizeStockSectors, normalizeValuations } from "./mapper";
import { normalizeAuction, normalizeFlow, normalizeIntraday, normalizeKline, normalizeSnapshot } from "@/modules/market/mapper";
import { normalizeNoticeDetail, normalizeNotices, normalizeStockTimeline } from "@/modules/news/mapper";
import { normalizeStockAnomaly, normalizeStockInstitution } from "@/modules/specials/mapper";

const emptyQuote = (code = ""): Quote => normalizeSnapshot({ data: { item: [{ thscode: code }] } })[0];

/* ---------- 个股 ---------- */

export function useStockNameLookup(code: string) {
  return useLive(
    code ? "/api/meta/tickers/search" : null,
    { q: code.split(".")[0], limit: 10 },
    "",
    (raw: any) => {
      const items = raw?.data?.item ?? [];
      const hit = items.find((x: any) => String(x.thscode).toUpperCase() === code.toUpperCase());
      return hit ? String(hit.name ?? "") : "";
    },
  );
}

export function useStockDetail(code: string, opts?: Opts, adjust = "forward", panel?: string) {
  const q = { thscodes: code };
  const active = (name: string) => ({ ...opts, enabled: opts?.enabled !== false && (!panel || panel === name) });
  return {
    quote: useLive("/api/a-share/prices/snapshot", q, emptyQuote(code), (r: any) => normalizeSnapshot(r)[0] ?? emptyQuote(code), opts),
    kline: useLive("/api/a-share/prices/historical", { thscode: code, interval: "1d", adjust }, [], normalizeKline, { ...active("quote"), rangeDays: 365 }),
    valuation: useLive("/api/a-share/valuations/snapshot", { thscodes: code }, [], normalizeValuations, opts),
    flow: useLive("/api/a-share/capital-flow/intraday", { thscode: code, interval: "1m" }, [], normalizeFlow, { ...active("fund"), rangeDays: 7 }),
    adjust: useLive("/api/a-share/corporate-actions/adjustment-factors", { thscode: code }, [], normalizeAdjust, active("quote")),
    auction: useLive("/api/a-share/auction/snapshot", { thscodes: code, stage: "final" }, [], normalizeAuction, opts),
    notices: useLive("/api/news/notice/list", { thscode: code, ctime: "0", limit: 20, classify: "all" }, [], normalizeNotices, active("notice")),
    timeline: useLive("/api/news/stock/timeline-list", { thscode: code, offset: "first", size: 20 }, [], normalizeStockTimeline, active("notice")),
    abnormal: useLive("/api/a-share/special-data/anomaly-analysis-stock", { thscodes: code }, [], normalizeStockAnomaly, active("event")),
    institution: useLive(code ? "/api/a-share/special-data/dragon-tiger-stock-institution" : null, { thscode: code }, [], normalizeStockInstitution, active("event")),
  };
}

export function useFinIndicators(code: string, report: string, opts?: Opts) {
  return useLive("/api/a-share/financials/indicators", { thscode: code, report }, [], normalizeFinIndicators, opts);
}

export function useStatements(code: string, kind: "income-statements" | "balance-sheets" | "cash-flow-statements", opts?: Opts) {
  return useLive(`/api/a-share/financials/${kind}`, { thscode: code, period: "quarterly", limit: 8 }, [], normalizeStatements, opts);
}

export type StatementKind = "income-statements" | "balance-sheets" | "cash-flow-statements";

/** 多股财务报表对比：单次最多 10 只，所有标的共用报告期与取数模式 */
export function useStatementsBatch(codes: string[], kind: StatementKind, period: "annual" | "quarterly" = "annual", limit = 4, opts?: Opts) {
  return useLive<StatementGroup[]>(
    codes.length ? `/api/a-share/financials/${kind}-batch` : null,
    { thscodes: codes.join(","), period, limit },
    [],
    normalizeStatementGroups,
    opts,
  );
}

export function useStockSectorMembership(code: string, opts?: Opts) {
  return useLive(code ? "/api/a-share-index/constituents/ths-index-list-by-stock" : null, { thscode: code }, [], normalizeStockSectors, opts);
}

export function useNoticeDetail(seq: string | null, opts?: Opts) {
  return useLive(seq ? "/api/news/notice/detail" : null, { seq: seq ?? "" }, { seq: "", title: "", reportPeriod: "", items: [], interpretation: "" }, normalizeNoticeDetail, opts);
}

/** 资金流向实时快照（单只 A 股，AI 客户端专用权限） */
export function useCapitalFlowSnapshot(code: string, opts?: Opts) {
  return useLive<CapitalFlowSnapshot | null>(code ? "/api/a-share/capital-flow/snapshot" : null, { thscode: code }, null, normalizeCapitalFlowSnapshot, opts);
}

export function useHighFrequencyIntraday(code: string, date?: string, opts?: Opts) {
  return useLive(code ? "/api/a-share/high-frequency/intraday" : null, { thscode: code, date: date ?? recentWeekday() }, [], normalizeIntraday, opts);
}

export function useHighFrequencyHistorical(code: string, opts?: Opts) {
  return useLive("/api/a-share/high-frequency/historical", { thscode: code, interval: "1d" }, [], normalizeKline, { ...opts, rangeDays: 30 });
}

export function useCapitalFlowHistorical(code: string, opts?: Opts) {
  return useLive("/api/a-share/capital-flow/historical", { thscode: code, interval: "1d" }, [], normalizeFlow, { ...opts, rangeDays: 90 });
}
