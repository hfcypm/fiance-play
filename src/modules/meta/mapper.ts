import type { CalendarDay } from "@/lib/types";
import { rows, data, fmtDateSafe } from "@/core/http/fields";

export function normalizeCalendar(raw: any): CalendarDay[] {
  const d = data(raw);
  // 期货交易日程：trade_dates 字符串数组
  if (d && Array.isArray(d.trade_dates)) {
    return (d.trade_dates as string[])
      .map(fmtDateSafe).filter(date => date !== "--")
      .sort()
      .map((date) => ({ date, isTrading: true, session: "交易日", note: "" }));
  }
  const items = rows(d?.item ?? d?.days ?? d).filter(o => o != null);
  if (items.length) {
    return items
      .map((o: any): CalendarDay => {
        const date = fmtDateSafe(typeof o === "object" ? o.date_ms ?? o.date : o);
        const trading = ![false, 0, "0", "false"].includes(o.is_trading);
        return { date, isTrading: trading, session: trading ? "09:30-11:30 / 13:00-15:00" : "休市", note: String(o.note ?? "") };
      })
      .filter(day => day.date !== "--")
      .sort((a, b) => a.date.localeCompare(b.date));
  }
  return [];
}
export function normalizeAny(raw: any): Record<string, unknown> {
  const d = data(raw);
  return (d && typeof d === "object" ? d : { value: d }) as Record<string, unknown>;
}
