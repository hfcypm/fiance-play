import { z } from 'zod';
import { ApiError, classifyError } from '@/core/http/errors';
import { CLIENT_KEY_STORAGE } from './config';

export interface ProxyResult {
  ok: boolean;
  status: number;
  code: number | null;
  message: string | null;
  requestId: string | null;
  data: unknown;
  raw: unknown;
}

const envelope = z.object({ code: z.number(), message: z.string().nullish(), data: z.unknown().optional(), request_id: z.string().nullish() });

function clientKey() {
  if (typeof window === 'undefined') return null;
  try { return window.sessionStorage.getItem(CLIENT_KEY_STORAGE); } catch { return null; }
}

export function buildQuery(params: Record<string, unknown>): string {
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  }
  qs.sort();
  return qs.size ? `?${qs}` : '';
}

async function read(url: string, signal?: AbortSignal): Promise<ProxyResult> {
  const key = clientKey();
  const deadline = AbortSignal.timeout(50_000);
  try {
    const res = await fetch(url, {
      headers: key ? { 'x-api-key': key } : {}, cache: 'no-store',
      signal: signal ? AbortSignal.any([signal, deadline]) : deadline,
    });
    const text = await res.text();
    let raw: unknown;
    try { raw = JSON.parse(text); } catch { raw = text; }
    const parsed = envelope.safeParse(raw);
    const body = parsed.data;
    const valid = body && (body.code !== 0 || 'data' in body);
    return {
      ok: !!valid && res.ok && body.code === 0,
      status: res.status, code: body?.code ?? null,
      message: valid ? body.message ?? null : res.ok ? '接口响应结构异常' : `HTTP ${res.status}`,
      requestId: body?.request_id ?? res.headers.get('x-request-id'), data: body?.data ?? null, raw,
    };
  } catch (err) {
    if (signal?.aborted) throw err;
    throw deadline.aborted ? new ApiError('timeout', '接口请求超时') : new ApiError('network', '网络请求失败，请检查连接');
  }
}

export function proxyGet(path: string, params: Record<string, unknown> = {}, signal?: AbortSignal) {
  return read(`/proxy/${path.replace(/^\/+/, '')}${buildQuery(params)}`, signal);
}

export function checked(res: ProxyResult) {
  if (!res.ok) throw classifyError(res.code, res.message, res.status, res.requestId);
  return res;
}

export async function boardGet(mode: 'full' | 'names' | 'breadth', signal: AbortSignal) {
  return checked(await read(`/api/stock-board?mode=${mode}`, signal)).data;
}
