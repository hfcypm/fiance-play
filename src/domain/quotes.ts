import { z } from 'zod';
import type { Quote } from '@/modules/market/types';
import { ApiError } from '@/core/http/errors';

const quoteRows = z.array(z.record(z.string(), z.unknown()));
const decimal = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:e[+-]?\d+)?$/i;
function read(row: Record<string, unknown>, ...keys: string[]) {
  for (const key of keys) {
    const value = row[key];
    if (value == null || value === '') continue;
    const n = typeof value === 'string' && decimal.test(value.trim()) ? Number(value) : value;
    return typeof n === 'number' && Number.isFinite(n) ? n : null;
  }
  return null;
}
function price(value: number | null) { return value !== null && value > 0 ? value : null; }
function round(value: number) { return Math.round(value * 10000) / 10000; }

export function mapQuote(o: Record<string, unknown>): Quote {
  const last = price(read(o, 'last_price', 'last', 'price', 'close_price'));
  const prevClose = price(read(o, 'prev_price', 'prev_close', 'pre_close_price', 'pre_close'));
  const high = price(read(o, 'high_price', 'high'));
  const low = price(read(o, 'low_price', 'low'));
  const volume = read(o, 'volume');
  const delta = last !== null && prevClose !== null ? last - prevClose : null;
  const thscode = String(o.thscode ?? '');
  return {
    thscode, ticker: String(o.ticker || thscode.split('.')[0]),
    name: String(o.name || o.stock_name || o.short_name || o.fund_name || ''),
    last, prevClose, open: price(read(o, 'open_price', 'open')), high, low,
    change: read(o, 'price_change', 'change') ?? (delta === null ? null : round(delta)),
    changePct: read(o, 'price_change_ratio_pct', 'change_pct', 'change_ratio_pct') ??
      (delta !== null && prevClose !== null ? round(delta * 100 / prevClose) : null),
    volume: volume === null ? null : Math.round(volume / 100), amount: read(o, 'turnover', 'amount'),
    turnover: read(o, 'turnover_ratio_pct', 'turnover_ratio', 'turnover_rate'),
    amplitude: read(o, 'price_amplitude_ratio_pct', 'amplitude') ??
      (prevClose && high && low && high >= low ? round((high - low) * 100 / prevClose) : null),
    pe: read(o, 'pe_ttm', 'pe', 'pe_mrq'), pb: read(o, 'pb_mrq', 'pb'),
    marketCap: read(o, 'total_market_cap', 'market_cap', 'total_value'),
    circCap: read(o, 'float_market_cap', 'circ_cap', 'circulating_market_cap'),
    limitUp: read(o, 'limit_up_price', 'limit_up'), limitDown: read(o, 'limit_down_price', 'limit_down'),
    high52w: read(o, 'high_52w', 'high52w'), low52w: read(o, 'low_52w', 'low52w'),
    sourceTime: price(read(o, 'quote_time_ms', 'timestamp_ms', 'time_ms', 'update_time_ms')),
  };
}

export function normalizeSnapshot(raw: unknown): Quote[] {
  const d = raw && typeof raw === 'object' && 'data' in raw ? raw.data : raw;
  const values = d && typeof d === 'object' && 'item' in d ? d.item : d && typeof d === 'object' && 'items' in d ? d.items : d;
  const parsed = quoteRows.safeParse(values);
  if (!parsed.success) throw new ApiError('contract', '行情快照格式异常');
  return parsed.data.map(mapQuote);
}

export function marketBreadth(quotes: Pick<Quote, 'last' | 'changePct'>[]) {
  const counts = { up: 0, down: 0, flat: 0, unavailable: 0, total: quotes.length };
  for (const { last, changePct } of quotes) {
    if (last == null || changePct == null || !Number.isFinite(changePct)) counts.unavailable++;
    else if (changePct > 0) counts.up++;
    else if (changePct < 0) counts.down++;
    else counts.flat++;
  }
  return counts;
}

/** 用估值快照补齐行情中的市盈率；上游行情快照本身不返回估值字段。 */
export function attachValuation(
  quotes: Quote[],
  valuations: { thscode: string; pe: number | null; peTtm: number | null }[],
): Quote[] {
  if (!valuations.length) return quotes;
  const map = new Map(valuations.map(v => [v.thscode, v]));
  return quotes.map(q => {
    const v = map.get(q.thscode);
    const pe = q.pe ?? v?.peTtm ?? v?.pe ?? null;
    return pe === q.pe ? q : { ...q, pe };
  });
}
