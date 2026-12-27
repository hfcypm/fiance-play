import { type NextRequest } from 'next/server';
import { credential, failure, reply, responseId, upstream } from '@/server/upstream';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest, ctx: { params: Promise<{ path: string[] }> }) {
  const id = responseId();
  try {
    const { path } = await ctx.params;
    const signal = AbortSignal.any([req.signal, AbortSignal.timeout(45_000)]);
    const { body, status } = await upstream(credential(req), '/' + path.join('/'), req.nextUrl.searchParams, signal, id);
    const response = reply(id, body, status);
    response.headers.set('x-upstream-status', String(status));
    return response;
  } catch (error) { return failure(id, error); }
}
