"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { proxyGet } from "@/lib/client";

export type LiveStatus = "mock" | "live" | "error";

export interface LiveState<T> {
  data: T;
  status: LiveStatus;
  error: string | null;
  loading: boolean;
  updatedAt: number | null;
  refresh: () => void;
}

/**
 * 先渲染 fallback（演示数据）保证首屏，再尝试真实接口；
 * 真实数据就绪后自动替换，并通过 status 暴露数据来源。
 */
export function useLive<T>(
  path: string | null,
  params: Record<string, unknown>,
  fallback: T,
  map?: (raw: any) => T,
  opts?: { refreshMs?: number; enabled?: boolean },
): LiveState<T> {
  const [data, setData] = useState<T>(fallback);
  const [status, setStatus] = useState<LiveStatus>("mock");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<number | null>(null);
  const seq = useRef(0);
  const mapRef = useRef(map);
  mapRef.current = map;
  const fallbackRef = useRef(fallback);
  fallbackRef.current = fallback;

  const paramsKey = JSON.stringify(params);
  const enabled = opts?.enabled !== false;

  const load = useCallback(async () => {
    if (!path || !enabled) return;
    const id = ++seq.current;
    setLoading(true);
    try {
      const res = await proxyGet(path, JSON.parse(paramsKey));
      if (!res.ok) {
        throw new Error(res.message || `HTTP ${res.status}`);
      }
      const next = mapRef.current ? mapRef.current(res.raw) : (res.data as T);
      if (id === seq.current) {
        setData(next);
        setStatus("live");
        setError(null);
        setUpdatedAt(Date.now());
      }
    } catch (e) {
      if (id === seq.current) {
        setStatus((prev) => (prev === "live" ? prev : "error"));
        setError((e as Error).message);
      }
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [path, paramsKey, enabled]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!opts?.refreshMs || !path || !enabled) return;
    const t = window.setInterval(load, opts.refreshMs);
    return () => window.clearInterval(t);
  }, [load, opts?.refreshMs, path, enabled]);

  return { data, status, error, loading, updatedAt, refresh: load };
}

/** 简单布尔状态 hook：用于一次性触发的动作 */
export function useMounted() {
  const [m, setM] = useState(false);
  useEffect(() => setM(true), []);
  return m;
}
