import { afterEach, expect, it, vi } from 'vitest';
import { allPages, stockBoard } from '@/server/board';
import { credential, permitted, upstream } from '@/server/upstream';
import { ENDPOINTS } from '@/lib/endpoints';

const row = (i: number) => ({ thscode: String(i), prev_price: 10, last_price: 11 });
const auth = { key: 'test-key', scope: 'test-scope' };
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.restoreAllMocks(); });

it('原目录示例均可进入受控代理，不接受未登记路径或重复参数', () => {
  const rejected = ENDPOINTS.filter(e => !permitted(e.path, new URLSearchParams(e.exampleQuery)));
  expect(rejected.map(e => e.path)).toEqual([]);
  expect(ENDPOINTS).toHaveLength(130);
  expect(permitted('/api/dump/market-dumps/daily-k/download-url', new URLSearchParams())).toBe(true);
  expect(permitted('/not-registered', new URLSearchParams())).toBe(false);
  expect(permitted(ENDPOINTS[0].path, new URLSearchParams('limit=1&limit=2'))).toBe(false);
});
it('超过七页仍完整且并发不超过三路', async () => {
  let active = 0, peak = 0;
  const result = await allPages(async offset => {
    peak = Math.max(peak, ++active);
    await Promise.resolve(); active--;
    return { total: '17', item: [row(offset), row(offset + 1)].slice(0, 17 - offset) };
  }, 2);
  expect(peak).toBeLessThanOrEqual(3);
  expect(result).toEqual(Array.from({ length: 17 }, (_, i) => row(i)));
});
it('没有 total 时以短页结束', async () => {
  const result = await allPages(async offset => ({ item: offset ? [row(3)] : [row(1), row(2)] }), 2);
  expect(result).toHaveLength(3);
});
it('拒绝丢页、重复页以及格式错误的页', async () => {
  for (const second of [{ item: [] }, { item: [row(1)] }, { rows: [row(3)] }, { total: 4, item: [row(3)] }]) {
    await expect(allPages(async offset => offset ? second : { total: 3, item: [row(1), row(2)] }, 2)).rejects.toThrow('分页');
  }
});
it('同凭据并发合并，换凭据不复用旧快照，摘要不拉名称', async () => {
  vi.stubEnv('FINANCE_API_BASE_URL', 'https://offline.invalid');
  const fetcher = vi.fn(async () => Response.json({ code: 0, data: { item: [row(1)], total: 1 } }));
  vi.stubGlobal('fetch', fetcher);
  const values = await Promise.all([stockBoard(auth, 'breadth', 'a'), stockBoard(auth, 'breadth', 'b')]);
  expect(fetcher).toHaveBeenCalledTimes(1);
  expect(values[0]).toMatchObject({ up: 1, total: 1 });
  expect(values[0]).not.toHaveProperty('item');
  await stockBoard({ key: 'other', scope: 'other' }, 'breadth', 'c');
  expect(fetcher).toHaveBeenCalledTimes(2);
});
it('权限错误与日额度不自动重试', async () => {
  vi.stubEnv('FINANCE_API_BASE_URL', 'https://offline.invalid');
  vi.spyOn(console, 'info').mockImplementation(() => {});
  for (const body of [{ code: 2004 }, { code: 4001, message: 'daily_limited' }]) {
    const fetcher = vi.fn(async () => Response.json(body));
    vi.stubGlobal('fetch', fetcher);
    await upstream(auth, ENDPOINTS[0].path, new URLSearchParams(), new AbortController().signal, 'test');
    expect(fetcher).toHaveBeenCalledTimes(1);
  }
});
it('可关闭共享服务端 Key 回退', () => {
  vi.stubEnv('FINANCE_REQUIRE_CLIENT_KEY', '1'); vi.stubEnv('FINANCE_API_KEY', 'test');
  expect(() => credential(new Request('http://localhost'))).toThrow('API Key');
  expect(credential(new Request('http://localhost', { headers: { 'x-api-key': 'client' } })).key).toBe('client');
});
