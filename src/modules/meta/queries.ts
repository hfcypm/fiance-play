"use client";
import { isoDate, recentWeekday, tradingDay } from "@/domain/calendar";
import { useLive } from "@/hooks/useLive";
import type { Opts } from "@/hooks/useLive";
import { normalizeCalendar } from "./mapper";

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
    normalizeCalendar,
    opts,
  );
}

export function useLatestTradingDay(): string {
  const cal = useTradingCalendar();
  return tradingDay(cal.data, isoDate()) || recentWeekday();
}
