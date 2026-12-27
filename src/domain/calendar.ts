export function shanghaiDate(now = Date.now()): string {
  return new Date(now + 8 * 3600_000).toISOString().slice(0, 10);
}

export function isoDate(offsetDays = 0): string {
  const d = new Date(Date.now() + offsetDays * 86400_000 + 8 * 3600_000);
  return d.toISOString().slice(0, 10);
}

/** 最近的工作日（周末回退到周五），用于持仓等必填交易日的查询初值 */
export function recentWeekday(offsetDays = 0): string {
  let d = new Date(Date.now() + offsetDays * 86400_000 + 8 * 3600_000);
  while (d.getUTCDay() === 0 || d.getUTCDay() === 6) {
    d = new Date(d.getTime() - 86400_000);
  }
  return d.toISOString().slice(0, 10);
}

export function dateToShanghaiMs(yyyyMmDd: string): number {
  return Date.parse(`${yyyyMmDd}T00:00:00+08:00`);
}

/** 财务指标最新报告期：yyyy-1 一季报 / yyyy-2 中报 / yyyy-3 三季报 / yyyy-4 年报 */
export function latestReportPeriod(offsetQuarters = 0): string {
  const now = new Date(Date.now() + 8 * 3600_000);
  let y = now.getUTCFullYear();
  const m = now.getUTCMonth() + 1;
  let q = m >= 10 ? 3 : m >= 8 ? 2 : m >= 4 ? 1 : 0; // 0 跨年归一化为上一年度第 4 季度，仅作报告期初值
  q += offsetQuarters;
  while (q > 4) { q -= 4; y += 1; }
  while (q < 1) { q += 4; y -= 1; }
  return `${y}-${q}`;
}

export function reportOptions(count = 8): { value: string; label: string }[] {
  const names: Record<string, string> = { "1": "一季报", "2": "中报", "3": "三季报", "4": "年报" };
  const out: { value: string; label: string }[] = [];
  for (let i = 0; i < count; i++) {
    const v = latestReportPeriod(-i);
    const [y, q] = v.split("-");
    out.push({ value: v, label: `${y} ${names[q] ?? q}` });
  }
  return out;
}

export function weekday(date: string) {
  return "日一二三四五六"[new Date(`${date}T00:00:00Z`).getUTCDay()] ?? "--";
}

export function tradingDay(days: { date: string; isTrading: boolean }[], today: string) {
  return days.filter(day => day.isTrading && /^\d{4}-\d{2}-\d{2}$/.test(day.date) && day.date <= today)
    .reduce((latest, day) => day.date > latest ? day.date : latest, "");
}

export type MarketPhaseTone = "up" | "down" | "flat" | "accent";
export interface MarketPhase {
  label: string;
  tone: MarketPhaseTone;
}

/**
 * A 股常规交易时段状态。isTradingDay 来自交易日历：
 * true/false 表示已确认当日是否开市，null 表示日历不可用，退化为工作日估算。
 */
export function marketPhase(now: number, isTradingDay: boolean | null = null): MarketPhase {
  const d = new Date(now + 8 * 3600_000);
  const dow = d.getUTCDay();
  if (dow === 0 || dow === 6) return { label: "周末休市", tone: "flat" };
  if (isTradingDay === false) return { label: "节假日休市", tone: "flat" };
  const mins = d.getUTCHours() * 60 + d.getUTCMinutes();
  if (mins < 9 * 60 + 15) return { label: "盘前", tone: "flat" };
  if (mins < 9 * 60 + 25) return { label: "集合竞价", tone: "accent" };
  if (mins < 9 * 60 + 30) return { label: "竞价结束", tone: "flat" };
  if (mins < 11 * 60 + 30) return { label: "早盘交易中", tone: "up" };
  if (mins < 13 * 60) return { label: "午间休市", tone: "flat" };
  if (mins < 15 * 60) return { label: "午盘交易中", tone: "up" };
  return { label: "已收盘", tone: "flat" };
}
