// 通用格式化工具（A 股口径：红涨绿跌、人民币、上海时区）

export const Dash = "--";

export function isNum(v: unknown): v is number {
  return typeof v === "number" && Number.isFinite(v);
}

export function num(v: unknown, fallback = 0): number {
  if (isNum(v)) return v;
  if (typeof v === "string" && v.trim() !== "" && Number.isFinite(Number(v))) return Number(v);
  return fallback;
}

/** 价格，保留 2 位 */
export function fmtPrice(v: unknown, digits = 2): string {
  if (!isNum(v) && typeof v !== "string") return Dash;
  const n = num(v, NaN);
  if (!Number.isFinite(n)) return Dash;
  return n.toFixed(digits);
}

/** 带符号百分比 */
export function fmtPct(v: unknown, digits = 2, signed = true): string {
  if (!isNum(v) && typeof v !== "string") return Dash;
  const n = num(v, NaN);
  if (!Number.isFinite(n)) return Dash;
  return `${signed && n > 0 ? "+" : ""}${n.toFixed(digits)}%`;
}

/** 数值 + 千分位 */
export function fmtNum(v: unknown, digits = 2): string {
  const n = num(v, NaN);
  if (!Number.isFinite(n)) return Dash;
  return n.toLocaleString("zh-CN", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** 中文金额：万 / 亿 / 万亿 */
export function fmtMoney(v: unknown, digits = 2): string {
  const n = num(v, NaN);
  if (!Number.isFinite(n)) return Dash;
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (abs >= 1e12) return `${sign}${(abs / 1e12).toFixed(2)} 万亿`;
  if (abs >= 1e8) return `${sign}${(abs / 1e8).toFixed(2)} 亿`;
  if (abs >= 1e4) return `${sign}${(abs / 1e4).toFixed(2)} 万`;
  return `${sign}${abs.toFixed(digits)}`;
}

/** 成交量（手）→ 万手 / 亿手 */
export function fmtVolume(v: unknown): string {
  const n = num(v, NaN);
  if (!Number.isFinite(n)) return Dash;
  const abs = Math.abs(n);
  if (abs >= 1e8) return `${(n / 1e8).toFixed(2)} 亿手`;
  if (abs >= 1e4) return `${(n / 1e4).toFixed(2)} 万手`;
  return `${fmtNum(n, 0)} 手`;
}

export function fmtPctRaw(v: unknown, digits = 2): string {
  const n = num(v, NaN);
  if (!Number.isFinite(n)) return Dash;
  return `${n.toFixed(digits)}%`;
}

const tz8 = 8 * 3600_000;

/** 毫秒 → YYYY-MM-DD */
export function fmtDate(ms: unknown): string {
  const n = num(ms, NaN);
  if (!Number.isFinite(n)) return Dash;
  const d = new Date(n + tz8);
  return isNaN(d.getTime()) ? Dash : d.toISOString().slice(0, 10);
}

/** 毫秒 → YYYY-MM-DD HH:mm */
export function fmtDateTime(ms: unknown): string {
  const n = num(ms, NaN);
  if (!Number.isFinite(n)) return Dash;
  const d = new Date(n + tz8);
  if (isNaN(d.getTime())) return Dash;
  const p = (x: number) => String(x).padStart(2, "0");
  return `${d.toISOString().slice(0, 10)} ${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

/** 毫秒 → HH:mm */
export function fmtTime(ms: unknown): string {
  const n = num(ms, NaN);
  if (!Number.isFinite(n)) return Dash;
  const d = new Date(n + tz8);
  if (isNaN(d.getTime())) return Dash;
  const p = (x: number) => String(x).padStart(2, "0");
  return `${p(d.getUTCHours())}:${p(d.getUTCMinutes())}`;
}

/** 相对时间 */
export function fmtAgo(ms: unknown): string {
  const n = num(ms, NaN);
  if (!Number.isFinite(n)) return Dash;
  const diff = Date.now() - n;
  if (diff < 0) return "刚刚";
  const m = Math.floor(diff / 60000);
  if (m < 1) return "刚刚";
  if (m < 60) return `${m} 分钟前`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h} 小时前`;
  const d = Math.floor(h / 24);
  return `${d} 天前`;
}

export type Trend = "up" | "down" | "flat";

export function trendOf(v: unknown): Trend {
  const n = num(v, NaN);
  if (!Number.isFinite(n) || n === 0) return "flat";
  return n > 0 ? "up" : "down";
}

export function trendTextCls(t: Trend): string {
  return t === "up" ? "text-up" : t === "down" ? "text-down" : "text-flat";
}

export function trendBgCls(t: Trend): string {
  return t === "up" ? "bg-up-soft text-up" : t === "down" ? "bg-down-soft text-down" : "bg-white/5 text-flat";
}

export function sign(n: number): string {
  return n > 0 ? "+" : "";
}

/** 生成指定范围的毫秒时间戳（上海时区当日 00:00） */
export function dayMs(y: number, m: number, d: number): number {
  return Date.UTC(y, m - 1, d) - tz8;
}

export function todayMs(): number {
  return Date.now();
}

export function daysAgoMs(n: number): number {
  return Date.now() - n * 86400_000;
}

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function uid(): string {
  return Math.random().toString(36).slice(2, 10);
}
