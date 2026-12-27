import { z } from 'zod';
import { ApiError, classifyError } from '@/core/http/errors';
import { mapQuote, marketBreadth } from '@/domain/quotes';
import { upstream, type Auth } from './upstream';

const pageSchema = z.object({
  item: z.array(z.looseObject({ thscode: z.string().trim().min(1) })),
  total: z.union([z.number(), z.string().regex(/^\d+$/).transform(Number)]).pipe(z.number().int().nonnegative()).nullish(),
});
type Row = z.infer<typeof pageSchema>['item'][number];
const incomplete = () => new ApiError('contract', '全市场分页缺失、重复或数据发生变动，请重新获取');

/** With a declared total use bounded parallelism. Otherwise require an explicit short final page. */
export async function allPages(read: (offset: number) => Promise<unknown>, size = 1000) {
  const maxPages = 64;
  async function page(index: number) {
    const result = pageSchema.safeParse(await read(index * size));
    if (!result.success || result.data.item.length > size) throw incomplete();
    return result.data;
  }
  const first = await page(0);
  const total = first.total;
  const pages = [first.item];
  if (total != null) {
    const count = Math.ceil(total / size);
    if (count > maxPages || first.item.length !== Math.min(size, total)) throw incomplete();
    let next = 1;
    async function worker() {
      while (next < count) {
        const index = next++;
        const current = await page(index);
        if ((current.total != null && current.total !== total) || current.item.length !== Math.min(size, total! - index * size)) throw incomplete();
        pages[index] = current.item;
      }
    }
    await Promise.all([worker(), worker(), worker()]);
  } else {
    while (pages.at(-1)?.length === size) {
      if (pages.length >= maxPages) throw incomplete();
      pages.push((await page(pages.length)).item);
    }
  }
  const items = pages.flat();
  if (!items.length || new Set(items.map(row => row.thscode)).size !== items.length) throw incomplete();
  return items;
}

type Snapshot = { items: Row[]; fetchedAt: number };
type Entry = { data?: Snapshot; pending?: Promise<Snapshot> };
const cache = new Map<string, Entry>();

/** A shared refresh is not cancelled when only one subscriber disconnects. */
async function snapshot(auth: Auth, names: boolean, id: string) {
  const key = auth.scope + (names ? ':names' : ':board');
  const hit = cache.get(key);
  if (hit?.data && Date.now() - hit.data.fetchedAt < (names ? 43_200_000 : 15_000)) return hit.data;
  if (hit?.pending) return hit.pending;
  if (!hit && cache.size >= 16) {
    const victim = [...cache].find(([, entry]) => !entry.pending);
    if (!victim) throw classifyError(4001);
    cache.delete(victim[0]);
  }
  const entry: Entry = hit ?? {};
  cache.set(key, entry);
  const controller = new AbortController();
  const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(44_000)]);
  const path = names ? '/api/meta/tickers/list' : '/api/a-share/prices/snapshot';
  entry.pending = allPages(async offset => {
    const params = new URLSearchParams({ limit: '1000', offset: String(offset) });
    if (names) params.set('asset_type', 'a-share');
    const { body, status } = await upstream(auth, path, params, signal, id);
    if (body.code !== 0 || status >= 400) throw classifyError(body.code, body.message, status, body.request_id);
    return body.data;
  }).then(rows => {
    const items = names ? rows.map(row => ({ thscode: row.thscode, ticker: String(row.ticker ?? row.thscode.split('.')[0]), name: String(row.name ?? '') })) : rows;
    entry.data = { items, fetchedAt: Date.now() };
    return entry.data;
  }).finally(() => {
    controller.abort();
    entry.pending = undefined;
    if (!entry.data) cache.delete(key);
  });
  return entry.pending;
}

export async function stockBoard(auth: Auth, mode: string, id: string) {
  if (!['full', 'breadth', 'names'].includes(mode)) throw new ApiError('request', '未知的聚合模式', 400);
  if (mode === 'breadth') {
    const { items, fetchedAt } = await snapshot(auth, false, id);
    return { ...marketBreadth(items.map(mapQuote)), fetchedAt };
  }
  if (mode === 'names') {
    const { items, fetchedAt } = await snapshot(auth, true, id);
    return { total: items.length, item: items, fetchedAt };
  }
  const [board, names] = await Promise.all([snapshot(auth, false, id), snapshot(auth, true, id)]);
  const lookup = new Map(names.items.map(row => [row.thscode, row.name]));
  return { total: board.items.length, fetchedAt: board.fetchedAt, item: board.items.map(row => ({
    ...row, name: lookup.get(row.thscode) || row.name || row.thscode.split('.')[0],
  })) };
}
