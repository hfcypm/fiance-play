import { NextRequest, NextResponse } from "next/server";
import { API_BASE, API_KEY } from "@/lib/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * 服务端代理：浏览器 → /proxy/<api-path> → 上游 API
 * 认证优先使用客户端在设置中保存的 Key，其次使用服务端环境变量。
 */
export async function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const { path } = await ctx.params;
  const url = new URL(req.url);
  if (!API_BASE) {
    return NextResponse.json(
      { code: 2002, message: "api_base_not_configured", request_id: null, data: null },
      { status: 500, headers: { "content-type": "application/json; charset=utf-8" } },
    );
  }
  const target = `${API_BASE.replace(/\/+$/, "")}/${path.join("/")}${url.search}`;
  const key = (req.headers.get("x-api-key") || API_KEY || "").trim();

  if (!key) {
    return NextResponse.json(
      { code: 2001, message: "missing_api_key", request_id: null, data: null },
      { status: 401, headers: { "content-type": "application/json; charset=utf-8" } },
    );
  }

  try {
    const upstream = await fetch(target, {
      method: "GET",
      headers: {
        "x-api-key": key,
        accept: "application/json",
        "user-agent": "finance-terminal/1.0",
      },
      signal: AbortSignal.timeout(45000),
      cache: "no-store",
    });
    const body = await upstream.text();
    return new NextResponse(body, {
      status: upstream.status,
      headers: {
        "content-type": "application/json; charset=utf-8",
        "cache-control": "no-store",
        "x-upstream-status": String(upstream.status),
      },
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "unknown";
    return NextResponse.json(
      { code: -1, message: `proxy_error: ${msg}`, request_id: null, data: null },
      { status: 502, headers: { "content-type": "application/json; charset=utf-8", "x-proxy-error": "1" } },
    );
  }
}
