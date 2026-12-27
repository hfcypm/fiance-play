import { afterEach, describe, it, expect, vi } from 'vitest';
import { mapQuote, normalizeSnapshot, marketBreadth } from '@/domain/quotes';
import { isoDate, latestReportPeriod, marketPhase, tradingDay, weekday } from '@/domain/calendar';
import { normalizeNewsFlash, normalizeNoticeDetail, normalizeKline, normalizeCalendar, normalizeTopics, normalizeReportDates, normalizeNavVolatility, normalizeFundKlineGroups, normalizeStatementGroups, normalizeCapitalFlowSnapshot, normalizeCompanyPositions, normalizeContractHistory, normalizeF10Indicators, latestFlashCursor, mergeFlashItems } from '@/lib/normalize';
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

describe('新增接口映射', () => {
  it('报告期按结束日倒序并忽略缺失日期', () => {
    const dates = normalizeReportDates({ data: { item: [
      { start_date_ms: 1, end_date_ms: 1640966400000 },
      { start_date_ms: 2, end_date_ms: 0 },
      { start_date_ms: 3, end_date_ms: 1735660800000 },
    ] } });
    expect(dates.map((d) => d.endDate)).toEqual(['2025-01-01', '2022-01-01']);
    expect(dates[0].label).toBe('2025-01-01 报告期');
  });
  it('净值波动只保留有 rsi 的基金且不做换算', () => {
    expect(normalizeNavVolatility({ data: { item: [{ thscode: '510300.SH', rsi: 0.2005 }, { thscode: '158001.SZ' }, { thscode: '000001.OF', rsi: null }] } }))
      .toEqual([{ thscode: '510300.SH', rsi: 0.2005 }]);
  });
  it('批量基金 K 线按代码分组并丢弃空组', () => {
    const groups = normalizeFundKlineGroups({ data: { item: [
      { thscode: '510300.SH', item: [{ date_ms: 1735747200000, open_price: 1, high_price: 2, low_price: 0.5, close_price: 1.5 }] },
      { thscode: '159915.SZ', item: [] },
    ] } });
    expect(groups).toHaveLength(1);
    expect(groups[0].thscode).toBe('510300.SH');
    expect(groups[0].candles[0].close).toBe(1.5);
  });
  it('批量财报按标的分组，空组保留但无报表行', () => {
    const groups = normalizeStatementGroups({ data: { item: [
      { thscode: '600519.SH', item: [{ fiscal_year: 2024, fiscal_period: 'FY', operating_income: 100 }] },
      { thscode: '000858.SZ', item: [] },
    ] } });
    expect(groups.map((g) => [g.thscode, g.rows.length])).toEqual([['600519.SH', 1], ['000858.SZ', 0]]);
    expect(groups[0].rows[0].items[0]).toEqual({ name: '营业收入', value: 100 });
  });
  it('资金流快照保留缺失档位为 null，无档位字段视为无数据', () => {
    const snap = normalizeCapitalFlowSnapshot({ data: { timestamp: 1756742400000, super_large: { inflow_amount: 10, outflow_amount: 4, net_amount: 6 }, large: {} } });
    expect(snap).toMatchObject({ time: 1756742400000, superLarge: { inflow: 10, outflow: 4, net: 6 }, large: { inflow: null, outflow: null, net: null } });
    expect(normalizeCapitalFlowSnapshot({ data: { item: [] } })).toBeNull();
  });
  it('期货公司持仓与合约历史持仓分别解析持仓和均价序列', () => {
    const rows = normalizeCompanyPositions({ data: { item: [{ date: '2026-12-25', variety_code: 'CU', company_name: 'A期货', volume: 100, long_position: 50, short_position: 30, net_position: 20, day_profit: -1.5, max_funds: 1000 }] } });
    expect(rows[0]).toMatchObject({ varietyCode: 'CU', companyName: 'A期货', longPosition: 50, netPosition: 20, dayProfit: -1.5, yearProfit: null });
    const hist = normalizeContractHistory({ data: { start_date: '2026-11-01', end_date: '2026-12-27', position_item: [{ date: '2026-12-25', company_name: 'A期货', long_position: 10, short_position: 5 }], average_item: [{ date: '2026-12-25', company_long_avg: 100.5, company_short_avg: null }] } });
    expect(hist.positions[0].longPosition).toBe(10);
    expect(hist.averages).toEqual([{ date: '2026-12-25', longAvg: 100.5, shortAvg: null }]);
  });
  it('期货 F10 按指标聚合观察值', () => {
    expect(normalizeF10Indicators({ data: { item: [{ indicator_id: '2825232', observations: [{ date: '2026-08-28', value: 50 }, { date: '2026-08-29', value: null }] }] } }))
      .toEqual([{ indicatorId: '2825232', observations: [{ date: '2026-08-28', value: 50 }, { date: '2026-08-29', value: null }] }]);
  });
  it('快讯增量游标必须取同一条且时间可被 1000 整除，合并按 seq 去重', () => {
    const base = { title: 't', summary: '', source: '', time: 1000, tag: '快讯', isFlash: true };
    const items = [
      { ...base, id: 'a', seq: '100', createTimeMs: 1798336925500 },
      { ...base, id: 'b', seq: '101', createTimeMs: 1798336925000 },
      { ...base, id: 'c', seq: '99', createTimeMs: 1798336925000 },
    ];
    expect(latestFlashCursor(items)).toEqual({ seq: '101', createTimeMs: 1798336925000 });
    expect(latestFlashCursor([items[0]])).toBeNull();
    const merged = mergeFlashItems([{ ...base, id: 'x', seq: '1', time: 2000 }], [{ ...base, id: 'y', seq: '1', time: 2000 }, { ...base, id: 'z', seq: '2', time: 3000 }]);
    expect(merged.map((n) => n.seq)).toEqual(['2', '1']);
  });
});

describe('公告详情解读', () => {
  it('非财报公告 summary 为 null 时返回空解读，不编造内容', () => {
    const d = normalizeNoticeDetail({ data: { seq: '60979725', title: '楚天龙：股票交易异常波动公告', report_period: null, summary: null, monthly_report_interpretation: null } });
    expect(d).toEqual({ seq: '60979725', title: '楚天龙：股票交易异常波动公告', reportPeriod: '', items: [], interpretation: '' });
  });
  it('财报公告解析结构化解读项', () => {
    const d = normalizeNoticeDetail({ data: { seq: '60384175', title: '贵州茅台：2026年第三季度报告', report_period: '2026Q3', summary: { notice_type: 'FINANCIAL_REPORT', items: [{ title: '主业持续发力', content: '营业收入提升。' }, { title: '现金流改善明显', content: '经营现金流增长。' }] }, monthly_report_interpretation: null } });
    expect(d.reportPeriod).toBe('2026Q3');
    expect(d.items).toHaveLength(2);
    expect(d.items[0]).toEqual({ title: '主业持续发力', content: '营业收入提升。' });
    expect(d.interpretation).toBe('');
  });
  it('月度解读对象转为可读纯文本，不展示 JSON 或 HTML 标签', () => {
    const d = normalizeNoticeDetail({ data: { seq: '1', title: '月度公告', summary: null, monthly_report_interpretation: { notice_type: 'MONTHLY', has_findings: true, summary_html: '<p>本月经营<strong>稳健</strong>。</p>', findings: [{ title: '收入增长', blocks: [{ sub_title: '主营业务', content_html: '<p>收入同比增长 12%&amp; 利润改善</p><br/>' }] }] } } });
    expect(d.interpretation).toBe('本月经营稳健。\n\n收入增长\n主营业务：收入同比增长 12%& 利润改善');
  });
});
