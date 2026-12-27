"use client";
import { checked, proxyGet } from "@/lib/client";
import { useLive, useAsyncData } from "@/hooks/useLive";
import type { Opts } from "@/hooks/useLive";
import type { Quote } from "@/lib/types";
import { mergeIndexQuotes, normalizeIndexCatalog } from "./mapper";
import { normalizeFlow, normalizeKline, normalizeSnapshot } from "@/modules/market/mapper";

const emptyQuote = (code = ""): Quote => normalizeSnapshot({ data: { item: [{ thscode: code }] } })[0];

/* ---------- 指数与板块 ---------- */

export function useIndexCatalog(tag = "cn_concept", opts?: Opts) {
  return useLive("/api/a-share-index/catalog/ths-index-list", { tag }, [], normalizeIndexCatalog, opts);
}

/** 板块目录合并指数快照涨跌幅（ths-index-list 只返回代码与名称，需另查 snapshot） */
export function useIndexCatalogWithQuotes(tag = "cn_concept", opts?: Opts) {
  const cat = useIndexCatalog(tag, opts);
  const codes = cat.data.map((c) => c.thscode).join(",");
  const snap = useLive<Quote[]>(codes ? "/api/a-share-index/prices/snapshot" : null, { thscodes: codes }, [], normalizeSnapshot, { ...opts, enabled: opts?.enabled !== false && Boolean(codes) });
  return {
    ...cat,
    data: mergeIndexQuotes(cat.data, snap.data),
    quotesLoading: snap.loading,
    quotesError: snap.error,
  };
}

export function useIndexDetail(code: string, opts?: Opts) {
  return {
    quote: useLive("/api/a-share-index/prices/snapshot", { thscodes: code }, emptyQuote(code), (r: any) => {
      const q = normalizeSnapshot(r)[0];
      if (q) q.name = "";
      return q ?? emptyQuote(code);
    }, opts),
    kline: useLive("/api/a-share-index/prices/historical", { thscode: code, interval: "1d", adjust: "none" }, [], normalizeKline, { ...opts, rangeDays: 365 }),
    constituentsRaw: useLive<{ thscode: string; ticker: string; name: string }[]>("/api/a-share-index/constituents/ths-stock-list", { thscode: code }, [], (r: any) => (r?.data?.item ?? []).map((o: any) => ({ thscode: String(o.thscode ?? ""), ticker: String(o.ticker ?? ""), name: String(o.name ?? "") })), opts),
    flow: useLive("/api/a-share-index/capital-flow/intraday", { thscode: code, interval: "1m" }, [], normalizeFlow, { ...opts, rangeDays: 1 }),
  };
}

export function useIndexConstituentQuotes(codes: string[], nameMap: Record<string, string>) {
  const key = codes.join(",");
  return useAsyncData<Quote[]>(
    `idx-const-quotes:${key}`,
    async (signal) => {
      if (!codes.length) return [];
      const out: Quote[] = [];
      for (let i = 0; i < codes.length; i += 150) {
        const chunk = codes.slice(i, i + 150).join(",");
        const res = await proxyGet("/api/a-share/prices/snapshot", { thscodes: chunk }, signal);
        checked(res);
        out.push(...normalizeSnapshot(res.raw));
      }
      return out.map((q) => ({ ...q, name: nameMap[q.thscode] || q.name }));
    },
    [],
    30000,
  );
}

export function useNewConcepts(opts?: Opts) {
  return useLive("/api/a-share-index/baseinfo/new-concepts", {}, [], normalizeIndexCatalog, opts);
}
