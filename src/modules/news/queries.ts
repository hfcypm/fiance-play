"use client";
import { isoDate } from "@/domain/calendar";
import { useLive } from "@/hooks/useLive";
import type { Opts } from "@/hooks/useLive";
import { normalizeArticle, normalizeEvents, normalizeNewsAnomaly, normalizeNewsFlash, normalizeNotices, normalizeTopics } from "./mapper";

/* ---------- 资讯 ---------- */

export function useNewsFlash(tagId = 21103, opts?: Opts) {
  return useLive("/api/news/flash/list", { tag_id: tagId, seq: "0" }, [], normalizeNewsFlash, opts);
}

export function useNewsFlashRefresh(tagId: number, seq: string, createTimeMs: number, enabled = false) {
  return useLive(enabled ? "/api/news/flash/refresh" : null, { tag_id: tagId, seq, create_time_ms: createTimeMs }, [], normalizeNewsFlash);
}

export function useNewsNotices(code: string, opts?: Opts) {
  return useLive(code ? "/api/news/notice/list" : null, { thscode: code, ctime: "0", limit: 30 }, [], normalizeNotices, opts);
}

export function useTopics(opts?: Opts) {
  return useLive("/api/news/topic/hot-list", { limit: 10 }, [], normalizeTopics, opts);
}

export function useAnomalyAnalysis(beginDate?: string, endDate?: string, opts?: Opts) {
  return useLive("/api/news/anomaly/analysis", { begin_date: beginDate || isoDate(-3), end_date: endDate || isoDate(0) }, [], normalizeNewsAnomaly, opts);
}

export function useEvents(opts?: Opts) {
  return useLive("/api/news/events/search", { size: 20 }, [], normalizeEvents, opts);
}

export function useArticle(encodedSeq: string, opts?: Opts) {
  return useLive(encodedSeq ? "/api/news/article/detail" : null, { client_type: "WEB", encoded_seq: encodedSeq }, { title: "", author: "", summary: "", content: "", source: "", publishTime: 0, isFlash: true }, normalizeArticle, opts);
}
