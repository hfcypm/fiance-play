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
