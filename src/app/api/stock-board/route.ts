import type { NextRequest } from 'next/server';
import { stockBoard } from '@/server/board';
import { credential, failure, reply, responseId } from '@/server/upstream';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export async function GET(req: NextRequest) {
  const id = responseId();
  try {
    const data = await stockBoard(credential(req), req.nextUrl.searchParams.get('mode') ?? 'full', id);
    return reply(id, { code: 0, message: 'success', request_id: id, data });
  } catch (error) { return failure(id, error); }
}
