// 浏览器端：统一走 /proxy 通道，由服务端注入 X-api-key
import { CLIENT_KEY_STORAGE } from "./config";

export interface ProxyResult {
  ok: boolean;
  status: number;
  code: number | null;
  message: string | null;
  requestId: string | null;
  data: unknown;
  raw: unknown;
}

function clientKey(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(CLIENT_KEY_STORAGE);
  } catch {
    return null;
  }
}

export function buildQuery(params: Record<string, unknown>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v === undefined || v === null || v === "") continue;
    qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `?${s}` : "";
}

export async function proxyGet(
  path: string,
  params: Record<string, unknown> = {},
): Promise<ProxyResult> {
  const clean = path.replace(/^\/+/, "");
  const res = await fetch(`/proxy/${clean}${buildQuery(params)}`, {
    headers: clientKey() ? { "x-api-key": clientKey() as string } : {},
    cache: "no-store",
    signal: AbortSignal.timeout(50000),
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = null;
  }
  const code = typeof json?.code === "number" ? json.code : null;
  return {
    ok: res.ok && code === 0,
    status: res.status,
    code,
    message: json?.message ?? (res.ok ? null : `HTTP ${res.status}`),
    requestId: json?.request_id ?? null,
    data: json?.data ?? null,
    raw: json ?? text,
  };
}
