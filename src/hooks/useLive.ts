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
  /** 当前 data 是否由当前 path/params 的真实请求成功返回 */
  fresh: boolean;
  refresh: () => void;
}

export function friendlyApiError(code: number | null, message: string | null | undefined): string {
  const msg = (message || "").trim();
  if (code === 2004 || msg.includes("AI客户端专用") || msg.includes("AI 客户端专用")) {
    return "该数据为上游 AI 客户端专用接口，当前 API Key 未开通此权限";
  }
  if (code === 4001 || msg.includes("rate_limited")) {
    return "触发接口频率限制（429），请稍后点击刷新重试";
  }
  if (code === 4001 || msg.includes("daily_limited")) {
    return "已达到接口今日调用额度上限，请明日再试";
  }
  if (code === 2001 || msg.includes("api_key")) {
    return "API Key 无效或缺失，请检查 .env.local 或设置页密钥配置";
  }
  if (code === 3001) return `标的不存在或合约已到期：${msg}`;
  if (msg) return msg;
  return "接口请求失败";
}

/**
 * 先渲染 fallback 保证类型完整，再尝试真实接口；
 * fresh 字段标识 data 是否已替换为当前参数的真实数据，避免切换参数时误把旧数据/演示数据当成真实数据。
 */
export function useLive<T>(
  path: string | null,
  params: Record<string, unknown>,
  fallback: T,
  map?: (raw: any) => T,
  opts?: { refreshMs?: number; enabled?: boolean },
): LiveState<T> {
  const [state, setState] = useState<{ data: T; status: LiveStatus; error: string | null; updatedAt: number | null; loadedKey: string | null }>({
    data: fallback,
    status: "mock",
    error: null,
    updatedAt: null,
    loadedKey: null,
  });
  const [loading, setLoading] = useState(false);
  const seq = useRef(0);
  const mapRef = useRef(map);
  mapRef.current = map;
  const fallbackRef = useRef(fallback);
  fallbackRef.current = fallback;

  const paramsKey = JSON.stringify(params);
  const enabled = opts?.enabled !== false;
  const requestKey = `${path ?? ""}|${paramsKey}|${enabled}`;

  const load = useCallback(async () => {
    if (!path || !enabled) return;
    const id = ++seq.current;
    setLoading(true);
    try {
      const res = await proxyGet(path, JSON.parse(paramsKey));
      if (!res.ok) {
        throw new Error(friendlyApiError(res.code, res.message || `HTTP ${res.status}`));
      }
      const next = mapRef.current ? mapRef.current(res.raw) : (res.data as T);
      if (id === seq.current) {
        setState({
          data: next,
          status: "live",
          error: null,
          updatedAt: Date.now(),
          loadedKey: requestKey,
        });
      }
    } catch (e) {
      if (id === seq.current) {
        setState((prev) => ({
          ...prev,
          status: prev.loadedKey === requestKey ? "live" : "error",
          error: (e as Error).message || "请求失败",
        }));
      }
    } finally {
      if (id === seq.current) setLoading(false);
    }
  }, [path, paramsKey, enabled, requestKey]);

  useEffect(() => {
    load();
  }, [load]);

  useEffect(() => {
    if (!opts?.refreshMs || !path || !enabled) return;
    const t = window.setInterval(load, opts.refreshMs);
    return () => window.clearInterval(t);
  }, [load, opts?.refreshMs, path, enabled]);

  const fresh = state.loadedKey === requestKey && state.status === "live";

  return { data: state.data, status: state.status, error: state.error, loading, updatedAt: state.updatedAt, fresh, refresh: load };
}

/** 简单布尔状态 hook：用于一次性触发的动作 */
export function useMounted() {
  const [m, setM] = useState(false);
  useEffect(() => setM(true), []);
  return m;
}
