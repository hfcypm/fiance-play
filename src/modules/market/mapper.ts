import { mapQuote } from "@/domain/quotes";
export { normalizeSnapshot } from "@/domain/quotes";
import type { Quote, Candle, FlowPoint, TickPoint } from "@/lib/types";
import { pick, rows, data, r2, toMs } from "@/core/http/fields";
import { num } from "@/lib/format";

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
      open: num(pick(o, ["open_price", "open"]), NaN),
      high: num(pick(o, ["high_price", "high"]), NaN),
      low: num(pick(o, ["low_price", "low"]), NaN),
      close: num(pick(o, ["close_price", "close", "last_price"]), NaN),
      volume: num(pick(o, ["volume"], 0)),
      amount: num(pick(o, ["turnover", "amount"], 0)),
    }))
    .filter((c) => c.time > 0 && [c.open, c.high, c.low, c.close].every(Number.isFinite))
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

export function normalizeAuction(raw: unknown): Quote[] {
  return rows(data(raw)).map(o => mapQuote({
    thscode: o.thscode, ticker: o.ticker, name: o.name,
    last_price: o.auction_price ?? o.open_price ?? o.last_price,
    prev_price: o.pre_close_price ?? o.prev_price, price_change_ratio_pct: o.auction_pct,
    volume: o.auction_volume, turnover: o.auction_amount, turnover_ratio_pct: o.auction_turnover_pct,
  }));
}
