import { test, expect, type Page } from '@playwright/test';

// No external traffic or application credentials: provide deterministic HTTP responses.
async function simulate(page: Page) {
  const calls: URL[] = [];
  const errors: string[] = [];
  let failQuote = false;
  page.on('pageerror', e => errors.push(e.message));
  await page.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.hostname !== '127.0.0.1') return route.abort();
    const path = url.pathname;
    if (!path.startsWith('/proxy/') && path !== '/api/stock-board') return route.continue();
    calls.push(url);
    let data: unknown = { item: [] };
    let code = 0;
    let delay = 100;
    if (path.endsWith('/a-share/prices/snapshot')) {
      if (failQuote) code = -1;
      data = { item: [{ thscode: '600000.SH', last_price: 12.34, prev_price: 12, name: '测试股票' }] };
    }
    if (path.endsWith('/news/flash/list')) {
      const older = url.searchParams.get('seq') !== '0';
      const other = url.searchParams.get('tag_id') !== '21103';
      if (older) delay = 600;
      data = { items: [{ seq: older ? '1' : '2', title: older ? '旧频道翻页文章' : other ? '新频道快讯' : '初始快讯' }] };
    }
    if (path.endsWith('/fund/profile/detail')) data = { item: [{ thscode: '000001.OF', fund_name: '测试基金' }] };
    if (path.endsWith('/meta/tickers/search')) data = { item: [{ thscode: '600000.SH', ticker: '600000', name: '浦发银行', asset_type: 'stock' }] };
    if (path.endsWith('/valuations/snapshot')) data = { item: [{ thscode: '600000.SH', pe_ttm: 7.01, pe_mrq: 6.71 }] };
    if (path === '/api/stock-board' && url.searchParams.get('mode') === 'breadth') {
      data = { total: 5, up: 2, down: 1, flat: 1, unavailable: 1, fetchedAt: Date.now() };
    }
    await new Promise(resolve => setTimeout(resolve, delay));
    await route.fulfill({ json: { data, code, message: code ? 'offline' : 'success' }, status: code ? 502 : 200 });
  });
  return {
    calls, errors, count: (suffix: string) => calls.filter(u => u.pathname.endsWith(suffix)).length,
    disconnect: () => { failQuote = true; },
  };
}

for (const [url, expected] of [['/stock/600000.SH', 1], ['/fund/000001.OF', 0]] as const) {
  test(`两秒静置请求预算与按需加载 ${url}`, async ({ page }) => {
    const trace = await simulate(page);
    await page.goto(url, { waitUntil: 'domcontentloaded' });
    await expect.poll(() => trace.calls.length).toBeGreaterThan(0);
    await page.waitForTimeout(2000);
    console.log(url, '2s', trace.calls.length, 'requests', new Set(trace.calls.map(u => u.href)).size, 'distinct');
    expect(trace.count('/a-share/prices/historical')).toBe(expected);
    expect(trace.count('/capital-flow/historical')).toBe(0);
    expect(trace.count('/high-frequency/historical')).toBe(0);
    expect(trace.count('/portfolio/holdings')).toBe(0);
    expect(trace.count('/backtest/result')).toBe(0);
    if (url.startsWith('/stock')) {
      expect(trace.calls.length).toBeLessThanOrEqual(10);
      await page.getByRole('button', { name: '资金面', exact: true }).click();
      await expect.poll(() => trace.count('/capital-flow/historical')).toBe(1);
      await page.getByRole('button', { name: '行情', exact: true }).click();
      await page.waitForTimeout(200);
      expect(trace.count('/a-share/prices/historical')).toBe(1);
    } else {
      expect(trace.calls.length).toBeLessThanOrEqual(7);
      expect(trace.count('/calendar/trading-days')).toBe(1);
      await page.getByRole('button', { name: '资产配置', exact: true }).click();
      await expect.poll(() => trace.count('/portfolio/asset-allocation')).toBe(1);
      await page.waitForTimeout(300);
      expect(trace.count('/portfolio/asset-allocation')).toBe(1);
      await page.getByRole('button', { name: '策略回测' }).click();
      await expect.poll(() => trace.count('/backtest/indicators')).toBe(1);
      expect(trace.count('/backtest/result')).toBe(0);
    }
    expect(trace.errors).toEqual([]);
  });
}

test('首页只取宽度摘要；指数及日历合并请求', async ({ page }) => {
  const trace = await simulate(page);
  await page.goto('/');
  await expect(page.getByText('4 / 5 只')).toBeVisible();
  await page.waitForTimeout(400);
  expect(trace.calls.filter(u => u.pathname === '/api/stock-board').map(u => u.searchParams.get('mode'))).toEqual(['breadth']);
  expect(trace.count('/a-share-index/prices/historical')).toBe(4);
  expect(trace.count('/a-share-index/prices/snapshot')).toBe(1);
  expect(trace.count('/calendar/trading-days')).toBe(1);
  expect(trace.errors).toEqual([]);
});

test('刷新失败明确标记旧行情，并保留同一标的价格', async ({ page }) => {
  const trace = await simulate(page);
  await page.goto('/stock/600000.SH');
  await expect(page.getByText('12.34', { exact: true }).first()).toBeVisible();
  trace.disconnect();
  await page.locator('button[title="刷新"]').first().click();
  await expect(page.getByText(/刷新失败 · 上次成功/).first()).toBeVisible();
  await expect(page.getByText('12.34', { exact: true }).first()).toBeVisible();
  expect(trace.errors).toEqual([]);
});

test('快讯时间未知，切换频道拒绝旧分页回填', async ({ page }) => {
  const trace = await simulate(page);
  await page.goto('/news');
  await expect(page.getByText('时间未知').first()).toBeVisible();
  await page.getByRole('button', { name: '加载更多' }).click();
  await expect.poll(() => trace.count('/news/flash/list')).toBe(2);
  await page.getByRole('button', { name: '公告', exact: true }).click();
  await expect(page.getByText('新频道快讯').first()).toBeVisible();
  await page.waitForTimeout(700);
  await expect(page.getByText('旧频道翻页文章')).toHaveCount(0);
  expect(trace.errors).toEqual([]);
});

test('详情页切换复权只重新加载对应历史曲线', async ({ page }) => {
  const trace = await simulate(page);
  await page.goto('/stock/600000.SH');
  await expect(page.getByText('12.34', { exact: true }).first()).toBeVisible();
  await page.getByRole('button', { name: '行情', exact: true }).click();
  await page.locator('select').first().selectOption('backward');
  await expect.poll(() => trace.count('/a-share/prices/historical')).toBe(2);
  await page.waitForTimeout(300);
  expect(trace.calls.filter(u => u.pathname.endsWith('/a-share/prices/historical')).map(u => u.searchParams.get('adjust'))).toEqual(['forward', 'backward']);
  expect(trace.count('/a-share/prices/snapshot')).toBe(1);
  expect(trace.errors).toEqual([]);
});

test('其他业务页以空数据挂载及路由切换不抛异常', async ({ page }) => {
  const trace = await simulate(page);
  for (const path of ['/market', '/indices', '/indices/000001.SH', '/specials', '/fund', '/futures', '/futures/CU2701.SHF', '/options', '/options/10012163.SH', '/hk', '/ipo', '/watchlist', '/dump', '/api', '/settings']) {
    const response = await page.goto(path);
    expect(response?.status(), path).toBe(200);
    await page.waitForTimeout(320);
    expect(trace.errors, path).toEqual([]);
    await expect(page.locator('main')).toBeVisible();
  }
});

test('移动端资讯详情弹窗居中且不超出视口', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const trace = await simulate(page);
  await page.goto('/news');
  await page.getByRole('button', { name: /初始快讯/ }).click();
  const dialog = page.getByRole('dialog', { name: '资讯详情' });
  await expect(dialog).toBeVisible();
  const box = await dialog.boundingBox();
  expect(box).not.toBeNull();
  expect(Math.abs(box!.x + box!.width / 2 - 195)).toBeLessThan(2);
  expect(Math.abs(box!.y + box!.height / 2 - 422)).toBeLessThan(2);
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
  expect(box!.y).toBeGreaterThanOrEqual(0);
  expect(box!.y + box!.height).toBeLessThanOrEqual(844);
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).overflow)).toBe('hidden');
  await page.getByRole('button', { name: '关闭资讯详情' }).click();
  await expect(dialog).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.body).overflow)).not.toBe('hidden');
  expect(trace.errors).toEqual([]);
});

test('自选页可直接搜索添加，个股页显示加入自选按钮', async ({ page }) => {
  const trace = await simulate(page);
  await page.goto('/watchlist');
  const input = page.getByLabel('搜索股票并添加自选');
  await input.fill('600000');
  const addButton = page.getByRole('button', { name: '添加 浦发银行 到自选' });
  await expect(addButton).toBeVisible();
  await addButton.click();
  await expect(page.getByText('浦发银行').first()).toBeVisible();
  await expect(page.getByText('7.01').first()).toBeVisible();
  await expect.poll(() => page.evaluate(() => localStorage.getItem('terminal_watchlist'))).toContain('600000.SH');

  await page.goto('/stock/600000.SH');
  const watchButton = page.getByRole('button', { name: /已自选/ });
  await expect(watchButton).toBeVisible();
  await watchButton.click();
  await expect(page.getByRole('button', { name: /加入自选/ })).toBeVisible();
  expect(trace.errors).toEqual([]);
});
