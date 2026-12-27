"use client";
import { useLive } from "@/hooks/useLive";
import type { Opts } from "@/hooks/useLive";
import { normalizeAshareIpo, normalizeHkApplication, normalizeHkIpo } from "./mapper";

/* ---------- 港股 / 新股 ---------- */

export function useHkIpo(status: "subscribable" | "awaiting_listing", opts?: Opts) {
  return useLive("/api/hk-share/ipo/calendar-list", { status }, [], normalizeHkIpo, opts);
}

export function useHkApplication(page = 1, opts?: Opts) {
  return useLive("/api/hk-share/ipo/application-list", { page }, [] as { companyName: string; applicationDate: string }[], normalizeHkApplication, opts);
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
  return useLive("/api/a-share/ipo/calendar-list", { market, status }, [], normalizeAshareIpo, opts);
}
