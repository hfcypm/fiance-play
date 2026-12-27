"use client";
import React from "react";
import { proxyGet } from "@/lib/client";
import { latestFlashCursor, mergeFlashItems, normalizeNewsFlash } from "./mapper";
import { friendlyApiError } from "@/core/http/errors";
import type { NewsItem } from "./types";

const FLASH_PAGE_SIZE = 20;
const REFRESH_INTERVAL = 15_000;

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

export function useFlashFeed(channel: number, current: NewsItem[], active = true) {
  // 通过 seq 游标向更早的历史快讯翻页，追加在首屏数据之后
  const [history, setHistory] = React.useState<{ channel: number; rows: NewsItem[] }>({ channel, rows: [] });
  const [live, setLive] = React.useState<{ channel: number; rows: NewsItem[] }>({ channel, rows: [] });
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [moreError, setMoreError] = React.useState<string | null>(null);
  const [refreshError, setRefreshError] = React.useState<string | null>(null);
  const [hasMore, setHasMore] = React.useState(true);
  const pagination = React.useRef<AbortController | null>(null);
  React.useEffect(() => {
    setLoadingMore(false);
    setHistory({ channel, rows: [] });
    setLive({ channel, rows: [] });
    setHasMore(true);
    setMoreError(null);
    setRefreshError(null);
    return () => { pagination.current?.abort(); };
  }, [channel]);

  const feed = React.useMemo(() => {
    const historyRows = channel === history.channel ? history.rows : [];
    const liveRows = channel === live.channel ? live.rows : [];
    return mergeFlashItems(current, historyRows, liveRows);
  }, [current, channel, history, live]);

  const cursor = React.useMemo(() => latestFlashCursor(feed), [feed]);
  const cursorSeq = cursor?.seq ?? "";
  const cursorTime = cursor?.createTimeMs ?? 0;

  // 增量刷新：用最新已知记录的 seq + create_time_ms 拉取新快讯，替代全量轮询列表
  React.useEffect(() => {
    if (!active || !cursorSeq || !cursorTime) return;
    let stopped = false;
    let timer: number | undefined;
    let controller: AbortController | null = null;
    const tick = async () => {
      controller = new AbortController();
      try {
        const res = await proxyGet(
          "/api/news/flash/refresh",
          { tag_id: channel, seq: cursorSeq, create_time_ms: cursorTime },
          controller.signal,
        );
        if (stopped || controller.signal.aborted) return;
        if (!res.ok) {
          setRefreshError(friendlyApiError(res.code, res.message));
        } else {
          setRefreshError(null);
          const incoming = normalizeNewsFlash(res.raw);
          if (incoming.length) {
            setLive((prev) => {
              const rows = prev.channel === channel ? prev.rows : [];
              const known = new Set(rows.map((n) => n.seq || n.id));
              const added = incoming.filter((n) => !known.has(n.seq || n.id));
              return added.length ? { channel, rows: [...added, ...rows] } : prev;
            });
          }
        }
      } catch (err) {
        if (!stopped && !(err instanceof DOMException && err.name === "AbortError")) {
          setRefreshError(err instanceof Error ? err.message : "快讯增量刷新失败");
        }
      } finally {
        if (!stopped) timer = window.setTimeout(tick, REFRESH_INTERVAL);
      }
    };
    timer = window.setTimeout(tick, REFRESH_INTERVAL);
    return () => {
      stopped = true;
      if (timer) window.clearTimeout(timer);
      controller?.abort();
    };
  }, [active, channel, cursorSeq, cursorTime]);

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

  return { groups, feed, todayKey, yesterdayKey, hasMore, loadingMore, loadMoreFlash, moreError, refreshError, cancelPage: () => pagination.current?.abort() };
}
