"use client";
import React from "react";
import { proxyGet } from "@/lib/client";
import { normalizeNewsFlash } from "./mapper";
import { friendlyApiError } from "@/core/http/errors";
import type { NewsItem } from "./types";

const FLASH_PAGE_SIZE = 20;

const TZ8 = 8 * 3600_000;
const WEEKDAYS = ["周日", "周一", "周二", "周三", "周四", "周五", "周六"];

/** 北京时间日期键 YYYY-MM-DD */
export const dayKeyOf = (ms: number | null) => ms == null ? "unknown" : new Date(ms + TZ8).toISOString().slice(0, 10);

/** 日期分隔标签：今天 / 昨天 / MM-DD */
export function dayHeader(ms: number | null, todayKey: string, yesterdayKey: string) {
  if (ms == null) return { key: "unknown", tag: "时间未知", sub: "", isToday: false };
  const key = dayKeyOf(ms);
  const wd = WEEKDAYS[new Date(ms + TZ8).getUTCDay()];
  const md = key.slice(5);
  if (key === todayKey) return { key, tag: "今天", sub: `${md} ${wd}`, isToday: true };
  if (key === yesterdayKey) return { key, tag: "昨天", sub: `${md} ${wd}`, isToday: false };
  return { key, tag: md, sub: wd, isToday: false };
}

export function useFlashFeed(channel: number, current: NewsItem[]) {
  // 通过 seq 游标向更早的历史快讯翻页，追加在首屏数据之后
  const [history, setHistory] = React.useState<{ channel: number; rows: NewsItem[] }>({ channel, rows: [] });
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [moreError, setMoreError] = React.useState<string | null>(null);
  const [hasMore, setHasMore] = React.useState(true);
  const pagination = React.useRef<AbortController | null>(null);
  React.useEffect(() => {
    setLoadingMore(false);
    setHistory({ channel, rows: [] });
    setHasMore(true);
    setMoreError(null);
    return () => { pagination.current?.abort(); };
  }, [channel]);

  const feed = React.useMemo(() => {
    const map = new Map<string, NewsItem>();
    if (channel === history.channel) for (const n of history.rows) map.set(n.seq || n.id, n);
    for (const n of current) map.set(n.seq || n.id, n);
    return Array.from(map.values()).sort((a, b) => (b.time ?? 0) - (a.time ?? 0));
  }, [current, channel, history]);

  // 按自然日（北京时间）分组，便于区分今天 / 昨天 / 更早的资讯
  const todayKey = dayKeyOf(Date.now());
  const yesterdayKey = dayKeyOf(Date.now() - 86400_000);
  const groups = React.useMemo(() => {
    const out: { key: string; items: NewsItem[] }[] = [];
    for (const n of feed) {
      const key = dayKeyOf(n.time);
      const last = out[out.length - 1];
      if (last && last.key === key) last.items.push(n);
      else out.push({ key, items: [n] });
    }
    return out;
  }, [feed]);

  const loadMoreFlash = async () => {
    if (loadingMore) return;
    const pageItems = history.channel === channel && history.rows.length ? history.rows : current;
    const cursor = pageItems.at(-1)?.seq ?? "";
    if (!cursor) {
      setHasMore(false);
      return;
    }
    const controller = new AbortController();
    pagination.current?.abort();
    pagination.current = controller;
    setLoadingMore(true);
    setMoreError(null);
    try {
      const res = await proxyGet("/api/news/flash/list", { tag_id: channel, seq: cursor }, controller.signal);
      if (controller.signal.aborted) return;
      if (!res.ok) {
        setMoreError(friendlyApiError(res.code, res.message));
        return;
      }
      const page = normalizeNewsFlash(res.raw);
      const known = new Set(feed.map((n) => n.seq || n.id));
      const added = page.filter((n) => !known.has(n.seq || n.id));
      if (!page.length || !added.length) {
        setHasMore(false);
        return;
      }
      setHistory(prev => prev.channel === channel ? { channel, rows: [...prev.rows, ...added] } : prev);
      if (page.length < FLASH_PAGE_SIZE) setHasMore(false);
    } catch (e) {
      if (controller.signal.aborted) return;
      setMoreError(e instanceof Error ? e.message : "加载更多失败，请重试");
    } finally {
      if (!controller.signal.aborted) setLoadingMore(false);
    }
  };

  return { groups, feed, todayKey, yesterdayKey, hasMore, loadingMore, loadMoreFlash, moreError, cancelPage: () => pagination.current?.abort() };
}
