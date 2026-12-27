import { afterEach, describe, it, expect, vi } from 'vitest';
import { mapQuote, normalizeSnapshot, marketBreadth } from '@/domain/quotes';
import { isoDate, latestReportPeriod, marketPhase, tradingDay, weekday } from '@/domain/calendar';
import { normalizeNewsFlash, normalizeKline, normalizeCalendar, normalizeTopics } from '@/lib/normalize';
import { fmtPct, fmtPrice } from '@/lib/format';
import { classifyError } from '@/core/http/errors';
import { allowAutoRefresh, resolveRange } from '@/core/query/policy';
import { buildQuery } from '@/lib/client';

afterEach(() => vi.useRealTimers());

describe('金融数据边界', () => {
  it('缺少现价，不能计算成跌停或平盘', () => {
    for (const last_price of [undefined, null, '', '-', false, 0, 'NaN']) {
      const quote = mapQuote({ prev_price: 10, last_price });
      expect([quote.last, quote.change, quote.changePct, quote.turnover, quote.amplitude]).toEqual([null, null, null, null, null]);
      expect(fmtPrice(quote.last)).toBe('--');
    }
  });
  it('保留真实的零与基金价格精度', () => {
    const [q] = normalizeSnapshot({ data: { item: [{ last_price: '1.234', prev_price: 1.234, turnover_ratio_pct: 0, volume: 0 }] } });
    expect(q.last).toBe(1.234);
    expect([q.change, q.changePct, q.volume, q.turnover]).toEqual([0, 0, 0, 0]);
    expect(fmtPct(q.turnover)).toBe('0.00%');
  });
  it('快照结构变化不能悄悄当空列表', () => {
    expect(() => normalizeSnapshot({ data: { records: [] } })).toThrow('格式异常');
    expect(normalizeSnapshot({ data: { item: [] } })).toEqual([]);
  });
  it('统计分母排除无报价，真实平盘单列', () => {
    const items = [11, 9, 10, null].map(last_price => mapQuote({ last_price, prev_price: 10 }));
    expect(marketBreadth(items)).toEqual({ up: 1, down: 1, flat: 1, unavailable: 1, total: 4 });
  });
  it('缺失开盘价的 K 线不绘制为 0', () => {
    expect(normalizeKline([{ time: '2026-04-01', high: 11, low: 9, close: 10 }])).toEqual([]);
  });
  it('快讯和专题不推测发布时间', () => {
    expect(normalizeNewsFlash({ data: { items: [{ title: '新闻' }] } })[0].time).toBeNull();
    expect(normalizeTopics({ data: { item: [{}] } })[0].time).toBeNull();
  });
});

describe('交易时间', () => {
  it('按上海日期切日且星期不偏移', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-01-04T16:00:00Z'));
    expect(isoDate()).toBe('2026-01-05');
    expect(weekday('2026-01-05')).toBe('一');
  });
  it('跨年报告期按季度回退', () => {
    vi.useFakeTimers(); vi.setSystemTime(new Date('2026-02-10T12:00:00+08:00'));
    expect(latestReportPeriod()).toBe('2025-4');
    expect(latestReportPeriod(-1)).toBe('2025-3');
  });
  it('过滤休市记录和未来日期', () => {
    const days = normalizeCalendar({ data: { item: [
      { date: '2026-01-02', is_trading: false }, { date: '2025-12-31', is_trading: true },
      { date: '2026-01-01', is_trading: 0 }, { date: '2026-01-05', is_trading: true },
    ] } });
    expect(tradingDay(days, '2026-01-02')).toBe('2025-12-31');
  });
});

describe('查询策略', () => {
  it('相同参数顺序不影响查询键', () => {
    expect(buildQuery({ b: 2, none: '', a: 0 })).toBe(buildQuery({ a: 0, b: 2 }));
    const { start, end } = resolveRange(120);
    expect(end - start).toBe(120 * 86400_000);
  });
  it('区分日额度和瞬时限流', () => {
    const daily = classifyError(4001, 'daily_limited');
    expect(daily.kind).toBe('quota');
    expect(allowAutoRefresh(daily)).toBe(false);
    expect(allowAutoRefresh(classifyError(4001, 'rate_limited'))).toBe(true);
    expect(allowAutoRefresh(classifyError(2004))).toBe(false);
  });
});

it('A 股非交易时段降频，快讯仍保持原周期', async () => {
  const { refreshInterval } = await import('@/core/query/policy');
  const time = (hour: string) => Date.parse(`2026-01-05T${hour}:00+08:00`);
  expect(refreshInterval('a-share:board', 30_000, time('10:00'))).toBe(30_000);
  expect(refreshInterval('a-share:board', 30_000, time('12:00'))).toBe(900_000);
  expect(refreshInterval('/api/news/flash/list', 15_000, time('12:00'))).toBe(15_000);
});

it('交易所状态按周末、节假日与北京时间时段判断', () => {
  const at = (iso: string) => Date.parse(iso);
  expect(marketPhase(at('2026-12-27T09:40:00+08:00'))).toEqual({ label: '周末休市', tone: 'flat' });
  expect(marketPhase(at('2026-12-28T10:00:00+08:00'), false)).toEqual({ label: '节假日休市', tone: 'flat' });
  expect(marketPhase(at('2026-12-28T10:00:00+08:00'), true)).toEqual({ label: '早盘交易中', tone: 'up' });
  expect(marketPhase(at('2026-12-28T12:00:00+08:00'), true).label).toBe('午间休市');
  expect(marketPhase(at('2026-12-28T15:30:00+08:00'), true).label).toBe('已收盘');
  expect(marketPhase(at('2026-12-28T09:20:00+08:00'), true).label).toBe('集合竞价');
});
