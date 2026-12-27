export type ErrorKind = 'credentials' | 'restricted' | 'quota' | 'rate' | 'timeout' | 'network' | 'contract' | 'request';

export class ApiError extends Error {
  constructor(readonly kind: ErrorKind, message: string, readonly code: number | null = null, readonly requestId?: string | null) {
    super(message);
    this.name = 'ApiError';
  }
  get retryable() { return ['network', 'timeout', 'rate'].includes(this.kind); }
}

export function classifyError(code: number | null, message?: string | null, status = 0, id?: string | null) {
  const msg = String(message ?? '').trim();
  const error = (kind: ErrorKind, detail: string) => new ApiError(kind, detail, code, id);
  if (/daily_limited|今日调用额度/i.test(msg)) return error('quota', '已达到接口今日调用额度上限，请明日再试');
  if (code === 2004 || /AI\s*客户端专用/.test(msg) || status === 403) return error('restricted', '当前 API Key 未开通该接口权限');
  if (code === 2001 || status === 401 || /api_key/i.test(msg)) return error('credentials', 'API Key 无效或缺失，请检查服务端或设置页密钥配置');
  if (code === 4001 || status === 429 || /rate_limited/i.test(msg)) return error('rate', '触发接口频率限制，请稍后重试');
  if (code === 3001) return error('request', `标的不存在或合约已到期：${msg}`);
  if (status === 504 || /timeout/i.test(msg)) return error('timeout', '行情服务响应超时');
  if (status >= 500 && (code == null || code === -1)) return error('network', '行情服务暂不可用，请稍后重试');
  return error('request', msg || '接口请求失败');
}

export function friendlyApiError(code: number | null, message?: string | null) {
  return classifyError(code, message).message;
}
