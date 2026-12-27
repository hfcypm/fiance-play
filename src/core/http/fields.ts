import { num, fmtDate, fmtDateTime } from "@/lib/format";

export const pick = (o: any, keys: string[], d?: any) => {
  if (!o || typeof o !== "object") return d;
  for (const k of keys) {
    if (o[k] !== undefined && o[k] !== null && o[k] !== "") return o[k];
  }
  return d;
};

export const rows = (v: any): any[] => {
  if (Array.isArray(v)) return v;
  if (!v || typeof v !== "object") return [];
  if (Array.isArray(v.item)) return v.item;
  if (Array.isArray(v.items)) return v.items;
  if (Array.isArray(v.data)) return v.data;
  return [];
};

export const data = (raw: any) => raw?.data ?? raw;

/** data.item 数组首项或单对象解包（fund 域多为 item: [obj]） */
export const firstObj = (raw: any): any => {
  const d = data(raw);
  if (Array.isArray(d)) return d[0] ?? {};
  if (Array.isArray(d?.item)) return d.item[0] ?? {};
  return d && typeof d === "object" ? d : {};
};

export const r2 = (v: any) => {
  const n = num(v, NaN);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : 0;
};

export const nullableNum = (v: any): number | null => {
  const n = num(v, NaN);
  return Number.isFinite(n) ? n : null;
};

/** 支持毫秒时间戳、yyyy-MM-dd、yyyyMMdd 等 */
export function toMs(v: unknown): number {
  const n = num(v, NaN);
  if (Number.isFinite(n) && n > 10000000000) return n <= 8.64e15 ? n : 0;
  if (Number.isFinite(n) && n >= 1000000000 && n < 10000000000) return n * 1000;
  if (typeof v === "string" || typeof v === "number") {
    const s = String(v).trim();
    if (/^\d{4}-\d{2}-\d{2}T.*(?:Z|[+-]\d{2}:?\d{2})$/i.test(s)) return Date.parse(s);
    if (/^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}/.test(s)) return Date.parse(`${s.slice(0, 19).replace(" ", "T")}+08:00`);
    if (/^\d{4}-\d{2}-\d{2}/.test(s)) return Date.parse(`${s.slice(0, 10)}T00:00:00+08:00`);
    if (/^\d{8}$/.test(s)) return Date.parse(`${s.slice(0, 4)}-${s.slice(4, 6)}-${s.slice(6, 8)}T00:00:00+08:00`);
  }
  return 0;
}

export const fmtDateSafe = (v: unknown) => {
  const t = toMs(v);
  return t ? fmtDate(t) : "--";
};

export const fmtDateTimeSafe = (v: unknown) => {
  const t = toMs(v);
  return t ? fmtDateTime(t) : "--";
};
