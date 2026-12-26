import { NextRequest, NextResponse } from "next/server";
import { API_BASE, API_KEY } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * 全市场 A 股行情与名称目录聚合（服务端内存缓存）
 * - mode=names：全部 A 股 {thscode, ticker, name} 目录（缓存 12 小时）
 * - 默认：全部 A 股快照行情合并中文名（行情缓存 15 秒，目录缓存 12 小时）
 * 上游单页 1000 条约 3~8 秒，并行分批拉取并自动退避重试限流请求。
 */

const PAGE = 1000;
let namesCache: { at: number; list: { thscode: string; ticker: string; name: string }[] } | null = null;
let namesInflight: Promise<{ thscode: string; ticker: string; name: string }[]> | null = null;

let boardCache: { at: number; items: any[] } | null = null;
let boardInflight: Promise<any[]> | null = null;

async function fetchUpstream(path: string, params: Record<string, string | number>, timeoutMs = 25000): Promise<any> {
  const qs = new URLSearchParams(Object.entries(params).map(([k, v]) => [k, String(v)])).toString();
  const url = `${API_BASE.replace(/\/+$/, "")}${path}?${qs}`;
  const key = (API_KEY || "").trim();

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const res = await fetch(url, {
        headers: { "x-api-key": key, accept: "application/json" },
        signal: AbortSignal.timeout(timeoutMs),
        cache: "no-store",
      });
      const body = await res.json();
      if (body?.code === 0) return body.data;
      const msg = String(body?.message ?? "");
      if ((body?.code === 4001 || msg.includes("rate_limited")) && attempt < 2) {
        await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)));
        continue;
      }
      throw new Error(msg || `upstream code=${body?.code}`);
    } catch (e) {
      if (attempt >= 2) throw e;
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
  return null;
}

async function mapPool<T, R>(arr: T[], concurrency: number, fn: (v: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(arr.length);
  let idx = 0;
  async function worker() {
    while (idx < arr.length) {
      const i = idx++;
      out[i] = await fn(arr[i]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, arr.length) }, () => worker()));
  return out;
}

async function getNames(): Promise<{ thscode: string; ticker: string; name: string }[]> {
  if (namesCache && Date.now() - namesCache.at < 12 * 3600_000) return namesCache.list;
  if (namesInflight) return namesInflight;
  namesInflight = (async () => {
    try {
      const offsets = [0, PAGE, 2 * PAGE, 3 * PAGE, 4 * PAGE, 5 * PAGE, 6 * PAGE];
      const pages = await mapPool(offsets, 3, async (offset) => {
        const d = await fetchUpstream("/api/meta/tickers/list", { asset_type: "a-share", limit: PAGE, offset });
        return Array.isArray(d?.item) ? (d.item as any[]) : [];
      });
      const list: { thscode: string; ticker: string; name: string }[] = [];
      const seen = new Set<string>();
      for (const p of pages) {
        for (const o of p) {
          const code = String(o.thscode ?? "");
          if (!code || seen.has(code)) continue;
          seen.add(code);
          list.push({ thscode: code, ticker: String(o.ticker ?? code.split(".")[0]), name: String(o.name ?? "") });
        }
      }
      if (list.length) namesCache = { at: Date.now(), list };
      return list;
    } finally {
      namesInflight = null;
    }
  })();
  return namesInflight;
}

async function getBoard(): Promise<any[]> {
  if (boardCache && Date.now() - boardCache.at < 15_000) return boardCache.items;
  if (boardInflight) return boardInflight;
  boardInflight = (async () => {
    try {
      // 名称目录与行情分页并行拉取，降低冷启动等待时间
      const namesPromise = getNames();
      const maxPages = Math.ceil(6000 / PAGE) + 1;
      const offsets = Array.from({ length: maxPages }, (_, i) => i * PAGE);
      const pagesPromise = mapPool(offsets, 3, async (offset) => {
        const d = await fetchUpstream("/api/a-share/prices/snapshot", { limit: PAGE, offset });
        return Array.isArray(d?.item) ? (d.item as any[]) : [];
      });
      const [names, pages] = await Promise.all([namesPromise, pagesPromise]);
      const nameMap = new Map(names.map((n) => [n.thscode, n.name]));
      const items: any[] = [];
      const seen = new Set<string>();
      for (const page of pages) {
        for (const o of page) {
          const code = String(o.thscode ?? "");
          if (!code || seen.has(code)) continue;
          seen.add(code);
          const last = Number(o.last_price ?? 0);
          const prev = Number(o.prev_price ?? 0);
          const high = Number(o.high_price ?? 0);
          const low = Number(o.low_price ?? 0);
          items.push({
            ...o,
            name: nameMap.get(code) || o.name || code.split(".")[0],
            amplitude: prev > 0 ? Math.round(((high - low) / prev) * 10000) / 100 : 0,
            last_price: last,
          });
        }
      }
      if (items.length) boardCache = { at: Date.now(), items };
      return items;
    } finally {
      boardInflight = null;
    }
  })();
  return boardInflight;
}

export async function GET(req: NextRequest) {
  const mode = req.nextUrl.searchParams.get("mode") || "full";
  try {
    if (mode === "names") {
      const list = await getNames();
      return NextResponse.json({ code: 0, message: "success", data: { total: list.length, item: list } }, { headers: { "cache-control": "no-store" } });
    }
    const items = await getBoard();
    return NextResponse.json({ code: 0, message: "success", data: { total: items.length, item: items } }, { headers: { "cache-control": "no-store" } });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "unknown";
    return NextResponse.json({ code: -1, message: msg, data: null }, { status: 502 });
  }
}
