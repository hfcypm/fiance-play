import { setTimeout as wait } from 'node:timers/promises';
import { createHash, randomUUID } from 'node:crypto';
import { NextResponse } from 'next/server';
import { ENDPOINTS } from '@/lib/endpoints';
import { ApiError, classifyError } from '@/core/http/errors';

const paths = new Set(ENDPOINTS.map(e => e.path));
export function permitted(path: string, params: URLSearchParams) {
  if (!paths.has(path) || params.size > 40 || params.toString().length > 16_384) return false;
  for (const [name, value] of params) {
    if (!/^[a-zA-Z][\w-]{0,63}$/.test(name) || params.getAll(name).length !== 1 || /^(api[_-]?key|token|authorization)$/i.test(name)) return false;
    if (/^(limit|size|page_size)$/.test(name) && (!/^\d+$/.test(value) || +value < 1 || +value > 1000)) return false;
    if (/^(offset|page)$/.test(name) && !(path === '/api/news/stock/timeline-list' && name === 'offset' && value === 'first') && !/^\d{1,9}$/.test(value)) return false;
  }
  return true;
}

export function credential(req: Request) {
  const fallback = process.env.FINANCE_REQUIRE_CLIENT_KEY === '1' ? '' : process.env.FINANCE_API_KEY;
  const key = (req.headers.get('x-api-key') || fallback || '').trim();
  if (!key || key === 'your-api-key-here' || key.length > 1024) throw classifyError(2001);
  return { key, scope: createHash('sha256').update(key).digest('hex') };
}

const windows = new Map<string, { expires: number; count: number }>();
function takeBudget(scope: string) {
  const now = Date.now();
  const limit = Number(process.env.FINANCE_REQUESTS_PER_MINUTE) || 300;
  const existing = windows.get(scope);
  if (existing && existing.expires > now) {
    if (++existing.count > limit) throw new ApiError('rate', '服务端请求过于频繁，请稍后重试', 4001);
    return;
  }
  if (windows.size >= 512) {
    for (const [id, entry] of windows) if (entry.expires <= now) windows.delete(id);
    if (windows.size >= 512) throw classifyError(4001);
  }
  windows.set(scope, { expires: now + 60_000, count: 1 });
}

export type Auth = ReturnType<typeof credential>;
export async function upstream(auth: Auth, path: string, params: URLSearchParams, signal: AbortSignal, requestId: string) {
  if (!permitted(path, params)) throw new ApiError('request', '接口未登记或查询参数不合法', 400);
  const base = process.env.FINANCE_API_BASE_URL?.replace(/\/+$/, '');
  if (!base) throw new ApiError('request', '未配置行情服务地址', 2002);
  for (let attempt = 0; ; attempt++) {
    signal.throwIfAborted();
    takeBudget(auth.scope);
    const start = Date.now();
    let status = 0;
    let code: number | null = null;
    try {
      const response = await fetch(`${base}${path}?${params}`, {
        headers: { 'x-api-key': auth.key, accept: 'application/json' },
        signal, cache: 'no-store', redirect: 'error',
      });
      status = response.status;
      const body = await response.json().catch(() => null);
      code = typeof body?.code === 'number' ? body.code : null;
      if (code === null) {
        if (!response.ok) throw classifyError(null, null, status);
        throw new ApiError('contract', '行情服务返回了无效响应');
      }
      if (!response.ok || code !== 0) {
        const err = classifyError(code, body.message, status, body.request_id);
        if (err.retryable && attempt === 0) throw err;
      }
      return { body, status };
    } catch (cause) {
      if (signal.aborted) throw new ApiError('timeout', '行情请求已超时或取消');
      const error = cause instanceof ApiError ? cause : new ApiError('network', '行情服务暂不可用');
      if (attempt > 0 || !error.retryable) throw error;
      await wait(error.kind === 'rate' ? 1250 : 350, undefined, { signal });
    } finally {
      if (process.env.FINANCE_LOG_REQUESTS === '1' || status >= 400 || code !== 0) {
        console.info(JSON.stringify({ event: 'upstream', requestId, path, attempt, status, code, ms: Date.now() - start }));
      }
    }
  }
}

export function responseId() { return randomUUID(); }
export function reply(id: string, body: unknown, status = 200) {
  return NextResponse.json(body, { status, headers: { 'cache-control': 'private, no-store', 'x-request-id': id } });
}
export function failure(id: string, error: unknown) {
  const err = error instanceof ApiError ? error : new ApiError('network', '行情服务暂不可用');
  const status = err.kind === 'credentials' ? 401 : err.kind === 'restricted' ? 403 :
    err.kind === 'rate' || err.kind === 'quota' ? 429 : err.kind === 'timeout' ? 504 : err.code === 400 ? 400 : 502;
  return reply(id, { code: err.code ?? -1, message: err.message, request_id: id, data: null }, status);
}
