import type { Quote, IndexInfo } from "@/lib/types";
import { pick, rows, data, nullableNum } from "@/core/http/fields";

export function normalizeIndexCatalog(raw: any): IndexInfo[] {
  return rows(data(raw)).map((o: any): IndexInfo => ({
    thscode: String(pick(o, ["thscode"], "")),
    ticker: String(pick(o, ["ticker"], String(o.thscode ?? "").split(".")[0])),
    name: String(pick(o, ["name", "index_name"], "")),
    tag: String(pick(o, ["tag"], "")),
    last: nullableNum(pick(o, ["last_price", "last"])),
    change: nullableNum(pick(o, ["price_change", "change"])),
    changePct: nullableNum(pick(o, ["price_change_ratio_pct", "change_pct"])),
    volume: nullableNum(pick(o, ["volume"])),
    amount: nullableNum(pick(o, ["turnover"])),
    raw: o,
  }));
}

export function mergeIndexQuotes(cat: IndexInfo[], quotes: Quote[]): IndexInfo[] {
  const m = new Map(quotes.map((q) => [q.thscode, q]));
  return cat.map((c) => {
    const q = m.get(c.thscode);
    return q ? { ...c, last: q.last, change: q.change, changePct: q.changePct, volume: q.volume, amount: q.amount } : c;
  });
}
