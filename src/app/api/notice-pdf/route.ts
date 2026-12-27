import { randomUUID } from 'node:crypto';
import { type NextRequest, NextResponse } from 'next/server';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

/** 仅代理白名单内的公告原文 PDF；不做服务端解析或转图，由浏览器端 PDF.js 直接渲染 */
const ALLOWED_HOSTS = new Set(['news.10jqka.com.cn', 'notice.10jqka.com.cn', 'static.cninfo.com.cn']);
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const MAX_PDF_BYTES = 25 * 1024 * 1024;
const CACHE_TTL = 10 * 60;

function permitted(url: URL): boolean {
  return (url.protocol === 'http:' || url.protocol === 'https:') && ALLOWED_HOSTS.has(url.hostname);
}

function fail(id: string, message: string, status: number) {
  return NextResponse.json({ code: 5001, message, request_id: id, data: null }, { status });
}

async function fetchChecked(raw: string, signal: AbortSignal): Promise<Response> {
  let current = new URL(raw);
  for (let i = 0; i < 4; i++) {
    if (!permitted(current)) throw new Error('公告原文域名不在允许范围');
    const res = await fetch(current, {
      headers: { 'user-agent': UA, accept: '*/*' },
      signal,
      redirect: 'manual',
      cache: 'no-store',
    });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get('location');
      if (!location) throw new Error('公告原文跳转地址缺失');
      current = new URL(location, current);
      continue;
    }
    if (!res.ok) throw new Error(`公告原文请求失败（${res.status}）`);
    return res;
  }
  throw new Error('公告原文跳转次数过多');
}

function pickVar(html: string, name: string): string {
  const match = html.match(new RegExp(`var\\s+${name}\\s*=\\s*"([^"]+)"`));
  return match ? match[1].trim() : '';
}

/** 同花顺公告页是 GBK 编码外壳，正文 PDF 地址藏在脚本变量里；优先巨潮官方源，失败时回退同花顺源 */
async function resolvePdfCandidates(raw: string, signal: AbortSignal) {
  const res = await fetchChecked(raw, signal);
  const type = res.headers.get('content-type') ?? '';
  if (type.includes('application/pdf')) return { candidates: [] as string[], directPdf: res };
  const buf = Buffer.from(await res.arrayBuffer());
  let html = buf.toString('utf8');
  if (/charset\s*=\s*["']?(gbk|gb2312|gb18030)/i.test(type + html.slice(0, 512))) {
    try { html = new TextDecoder('gbk').decode(buf); } catch { /* 保留 UTF-8 解码结果 */ }
  }
  return {
    candidates: [pickVar(html, 'otherSource'), pickVar(html, 'pdfsource')].filter(Boolean),
    directPdf: null,
  };
}

export async function GET(req: NextRequest) {
  const id = randomUUID();
  const raw = req.nextUrl.searchParams.get('url') ?? '';
  let target: URL;
  try {
    target = new URL(raw);
  } catch {
    return fail(id, '公告原文地址无效', 400);
  }
  if (!permitted(target)) return fail(id, '公告原文地址不在允许范围', 400);

  const signal = AbortSignal.any([req.signal, AbortSignal.timeout(30_000)]);
  try {
    const { candidates, directPdf } = await resolvePdfCandidates(target.toString(), signal);
    if (!candidates.length && !directPdf) throw new Error('未在公告页面中找到 PDF 原文');

    const responses = directPdf ? [directPdf] : [];
    if (!directPdf) {
      for (const candidate of candidates) {
        try {
          responses.push(await fetchChecked(candidate, signal));
        } catch {
          // 逐个尝试候选 PDF 源
        }
      }
    }

    let lastError: Error = new Error('未获取到可用的公告 PDF 原文');
    for (let i = 0; i < responses.length; i++) {
      try {
        const bytes = Buffer.from(await responses[i].arrayBuffer());
        if (bytes.length < 5 || bytes.subarray(0, 5).toString('latin1') !== '%PDF-') {
          throw new Error('返回内容不是 PDF 文件');
        }
        if (bytes.length > MAX_PDF_BYTES) throw new Error('公告 PDF 超过大小限制');
        return new NextResponse(new Uint8Array(bytes), {
          status: 200,
          headers: {
            'content-type': 'application/pdf',
            'content-disposition': 'inline',
            'cache-control': `private, max-age=${CACHE_TTL}`,
            'x-request-id': id,
          },
        });
      } catch (error) {
        lastError = error instanceof Error ? error : lastError;
      }
    }
    throw lastError;
  } catch (error) {
    const message = signal.aborted
      ? '公告原文加载超时，请稍后重试'
      : error instanceof Error ? error.message : '公告原文加载失败';
    return fail(id, message, 502);
  }
}
