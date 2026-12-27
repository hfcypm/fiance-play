"use client";
import { z } from "zod";
import { resolveRange } from "@/core/query/policy";
import { checked, proxyGet, boardGet } from "@/lib/client";
import { useLive, useAsyncData } from "@/hooks/useLive";
import type { Opts } from "@/hooks/useLive";
import type { Quote } from "@/lib/types";
import { attachValuation } from "@/domain/quotes";
import { normalizeValuations } from "@/modules/stock/mapper";
import { attachNames, normalizeKline, normalizeSnapshot } from "./mapper";

export function useIndexQuotes(opts?: Opts) {
  const base = useLive("/api/a-share-index/prices/snapshot", { thscodes: "000001.SH,399001.SZ,399006.SZ,000300.SH,000688.SH,000905.SZ,000016.SH,899050.BJ" }, [], normalizeSnapshot, opts);
  const names: Record<string, string> = {
    "000001.SH": "上证指数", "399001.SZ": "深证成指", "399006.SZ": "创业板指", "000300.SH": "沪深300",
    "000688.SH": "科创50", "000905.SZ": "中证500", "000016.SH": "上证50", "899050.BJ": "北证50",
  };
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
    normalizeSnapshot,
    opts,
  );
  const { names } = useAshareNames(base.data.some(q => !q.name));
  return {
    ...base,
    data: attachNames(base.data, names),
  };
}
/** 指定标的批量历史 K 线（用于多股走势对比） */
export function useBatchKline(codes: string[], kind: "stock" | "index" = "stock") {
  const key = codes.slice().sort().join(",");
  return useAsyncData<Record<string, { time: number; value: number }[]>>(
    `batch-kline:${kind}:${key}`,
    codes.length
      ? async (signal) => {
          const path = kind === "index" ? "/api/a-share-index/prices/historical-batch" : "/api/a-share/prices/historical-batch";
          const res = await proxyGet(path, { thscodes: codes.join(","), interval: "1d", ...resolveRange(180), adjust: "forward" }, signal);
          checked(res);
          const items = (res.data as any)?.item ?? [];
          const out: Record<string, { time: number; value: number }[]> = {};
          for (const it of items) {
            const series = normalizeKline({ data: { item: it.item ?? [] } });
            if (series.length) {
              const base = series[0].close;
              if (!base) continue;
              out[it.thscode] = series.map((c) => ({ time: c.time, value: Math.round((c.close / base) * 10000) / 100 }));
            }
          }
          return out;
        }
      : null,
    {},
  );
}
export function useWatchlistQuotes(codes: string[], opts?: Opts) {
  return useStockQuotes(codes, opts);
}

/** 自选列表：行情快照 + 估值快照，补齐市盈率；换手率和总市值上游未提供。 */
export function useWatchlistQuotesWithValuation(codes: string[], opts?: Opts) {
  const base = useStockQuotes(codes, opts);
  const valuation = useLive(
    codes.length && opts?.enabled !== false ? "/api/a-share/valuations/snapshot" : null,
    { thscodes: codes.join(",") },
    [],
    normalizeValuations,
  );
  return { ...base, data: attachValuation(base.data, valuation.data) };
}

export const AX_CODES = ["600519.SH", "300750.SZ", "000858.SZ", "601318.SH", "000001.SZ", "600036.SH", "002594.SZ", "688981.SH", "600030.SH", "000333.SZ"];

const namesSchema = z.object({ item: z.array(z.object({ thscode: z.string(), name: z.string() })) });
const counts = z.number().int().nonnegative();
const breadthSchema = z.object({ up: counts, down: counts, flat: counts, unavailable: counts, total: counts, fetchedAt: counts });

export function useAshareNames(enabled = true) {
  const query = useAsyncData<Record<string, string>>("a-share:names", enabled ? async signal => {
    const { item } = namesSchema.parse(await boardGet("names", signal));
    return Object.fromEntries(item.map(n => [n.thscode, n.name]));
  } : null, {}, undefined, 12 * 3600_000);
  return { names: query.data, loading: query.loading };
}

export function useFullMarketQuotes(opts?: Opts) {
  return useAsyncData<Quote[]>("a-share:board", opts?.enabled === false ? null : async signal =>
    normalizeSnapshot(await boardGet("full", signal)), [], opts?.refreshMs ?? 60_000);
}

export function useMarketBreadth() {
  return useAsyncData("a-share:breadth", async signal => breadthSchema.parse(await boardGet("breadth", signal)),
    { up: 0, down: 0, flat: 0, unavailable: 0, total: 0, fetchedAt: 0 }, 60_000);
}
