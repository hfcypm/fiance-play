# 金融终端 · 项目架构文档

> 版本：v1.0　|　最后更新：2026-12-26　|　代码仓库：`hfcypm/fiance-play`

## 1. 项目定位

一个基于 **Next.js App Router + React 19 + Tailwind CSS v4** 的全栈金融行情终端，数据来自第三方金融数据 REST API。核心设计目标：

1. **全链路真实数据**：所有业务页面均对接真实接口，接口失败或无权限时明确展示原因，不用假数据兜底。
2. **密钥不出服务端**：浏览器只访问站内 `/proxy/*` 代理，真实 API Key 仅存于服务端环境变量。
3. **100% 接口覆盖**：官方清单 127 个 GET 端点全部登记在目录中，其中 114 个有业务页面承载或可在 API 浏览器一键调用，13 个受上游权限限制的接口如实标注。
4. **零重型依赖**：图表全部为自研 SVG 组件，运行时依赖仅 `next / react / react-dom / lucide-react`。

## 2. 技术栈

| 层 | 选型 | 说明 |
| --- | --- | --- |
| 框架 | Next.js 16.5（App Router, Turbopack） | 服务端路由 + 客户端交互组件混合 |
| UI | React 19 + TypeScript 5.9（strict） | 函数组件 + Hooks，无全局状态库 |
| 样式 | Tailwind CSS v4（`@theme` CSS 变量） | 深色/浅色双主题，全局字号缩放 |
| 图标 | lucide-react | 按需引入 |
| 图表 | 自研 SVG（`charts.tsx`） | K 线、折线、环形、条形、迷你走势 |
| 数据获取 | 原生 `fetch` + 自研 `useLive` Hook | 轮询、竞态取消、错误中文映射 |
| 运行环境 | Node.js（服务端代理与聚合路由） | 生产：`next build && next start` |

## 3. 总体架构

```
┌──────────────────────────────────────────────────────────────────────┐
│                        Browser (Client Components)                   │
│                                                                      │
│  页面 (app/**/page.tsx)                                              │
│    └─ 业务 Hook (lib/queries.ts, 121 个)                             │
│         └─ useLive(path, params, fallback, map, opts)                │
│              ├─ 状态机：data / status / error / loading / fresh       │
│              ├─ map：lib/normalize.ts 归一化为视图模型               │
│              └─ client.ts: proxyGet() → fetch('/proxy/<path>')       │
│                                                                      │
│  偏好与本地状态                                                      │
│    ├─ useTheme (terminal_theme)                                      │
│    ├─ useFontSize (terminal_font_size)                               │
│    ├─ useWatchlist (terminal_watchlist)                              │
│    └─ 客户端 API Key 覆盖 (finance_api_key)                          │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ HTTP GET /proxy/...
┌───────────────────────────────▼──────────────────────────────────────┐
│                     Next.js Server (Node runtime)                    │
│                                                                      │
│  /proxy/[...path]/route.ts        /api/stock-board/route.ts          │
│    ├─ 注入 x-api-key（客户端键优先，否则环境变量）                    │
│    ├─ 45s 超时转发上游 GET          ├─ 并行分页拉全市场快照            │
│    ├─ no-store                     ├─ 合并中文名称目录                 │
│    └─ 透传 JSON + 状态码            └─ 内存缓存（行情 15s / 目录 12h）  │
└───────────────────────────────┬──────────────────────────────────────┘
                                │ x-api-key
┌───────────────────────────────▼──────────────────────────────────────┐
│                 上游金融数据 REST API（127 个 GET 端点）              │
└──────────────────────────────────────────────────────────────────────┘
```

## 4. 目录结构

```
fiance-play/
├─ src/
│  ├─ app/                        # 路由与页面（App Router）
│  │  ├─ layout.tsx               # 根布局：元信息 + 主题/字号首屏脚本
│  │  ├─ globals.css              # Tailwind 主题变量 + 浅色主题 + 字号缩放
│  │  ├─ page.tsx                 # 工作台（首页）
│  │  ├─ market/page.tsx          # 行情中心（全市场 A 股）
│  │  ├─ stock/[code]/page.tsx    # 个股详情
│  │  ├─ watchlist/page.tsx       # 自选股
│  │  ├─ indices/                 # 指数与板块（列表 + 详情）
│  │  ├─ fund/                    # 公募基金（列表 + 9 Tab 详情）
│  │  ├─ futures/                 # 期货（品种/合约 + 合约详情）
│  │  ├─ options/                 # 期权（品种/合约 + 合约详情）
│  │  ├─ specials/page.tsx        # 特色数据（涨停池/龙虎榜/热股榜/营业部…）
│  │  ├─ news/page.tsx            # 资讯中心（快讯/专题/事件/异动）
│  │  ├─ ipo/page.tsx             # 新股申购
│  │  ├─ hk/page.tsx              # 港股新股
│  │  ├─ api/page.tsx             # API 浏览器（127 端点调试台）
│  │  ├─ settings/page.tsx        # 设置（密钥/连通性/主题/字号/权限说明）
│  │  ├─ proxy/[...path]/route.ts # 服务端代理（核心通道）
│  │  └─ api/stock-board/route.ts # 全市场聚合路由（服务端缓存）
│  ├─ components/
│  │  ├─ shell.tsx                # 侧边栏、顶栏、全局搜索、AppShell
│  │  ├─ ui.tsx                   # Card/SectionHeader/Badge/LiveGate/Stat/Tabs…
│  │  ├─ charts.tsx               # CandleChart/LineChart/Donut/BarList/NavChart
│  │  └─ tables.tsx               # QuoteTable/PoolTable/HotTable/NewsList…
│  ├─ hooks/
│  │  ├─ useLive.ts               # 真实数据请求 Hook + 错误中文映射
│  │  ├─ useTheme.ts              # 深/浅主题
│  │  ├─ useFontSize.ts           # 全局字号
│  │  └─ useWatchlist.ts          # 自选股
│  └─ lib/
│     ├─ config.ts                # 服务端环境变量读取
│     ├─ client.ts                # 浏览器端 fetch 封装（proxyGet）
│     ├─ endpoints.ts             # 127 端点目录 + 8 域元数据
│     ├─ queries.ts               # 121 个业务 Hook
│     ├─ normalize.ts             # 69 个响应归一化函数
│     ├─ types.ts                 # 视图模型类型定义
│     ├─ format.ts                # 价格/涨跌/金额/时间格式化
│     ├─ cn.ts                    # className 合并
│     └─ mock.ts                  # 历史演示数据（已无引用，可删除）
├─ .env.example                   # 环境变量模板
├─ README.md                      # 使用说明
└─ docs/ARCHITECTURE.md           # 本文档
```

## 5. 请求链路（一次数据加载的完整过程）

```
页面组件挂载
  → useXXX()（queries.ts）
      → useLive(path, params, fallback, map, opts)
          → proxyGet(path, params)
              → GET /proxy/api/...?...
                  → 服务端代理：拼上游 URL + x-api-key（客户端键 > 环境变量）
                      → 上游 API（45s 超时）
                  ← 透传 { code, message, data }
              ← 解析 ok / code / message / data
          ← ok=false：抛出 friendlyApiError(code, message)
          ← ok=true ：map(raw) → 归一化视图模型
      ← 返回 { data, status, error, loading, fresh, refresh }
  → <LiveGate state={hook}> 渲染
```

### 关键设计点

- **`fresh` 标记**：`useLive` 记录 `loadedKey = path|params|enabled`，只有当前参数对应的真实请求成功时 `fresh` 才为 `true`。切换参数（如换股票、换日期）期间不会把旧数据当作新数据展示。
- **竞态处理**：每次请求自增 `seq`，只有最新一次请求的结果会写入状态。
- **轮询**：`opts.refreshMs` 定时重新请求（如快讯 15s、行情快照按页面需要）。
- **错误保留**：请求失败时若之前已有同参数成功数据，保留数据并附带 `error`；否则 `status = "error"`。
- **fallback**：类型完整的空值，仅用于首屏渲染骨架，不代表真实数据。

## 6. 核心模块说明

### 6.1 `lib/config.ts`（服务端配置）

```ts
API_BASE = process.env.FINANCE_API_BASE_URL
API_KEY  = process.env.FINANCE_API_KEY
CLIENT_KEY_STORAGE = "finance_api_key"
```

仅服务端路由引用；客户端组件不导入 `API_BASE/API_KEY`，避免密钥进入浏览器产物。

### 6.2 服务端代理 `app/proxy/[...path]/route.ts`

- 运行时 `nodejs`，`dynamic = "force-dynamic"`。
- 认证优先级：请求头 `x-api-key`（设置页本地覆盖键）→ 环境变量 `FINANCE_API_KEY`。
- 未配置 `API_BASE` 返回 `code 2002`；缺少 Key 返回 `2001`；网络/超时错误返回 `code -1` + HTTP 502。
- 超时 45s（基金在线回测约 20s，需留足时间）。
- 响应头 `cache-control: no-store`，并附加 `x-upstream-status` 便于排查。

### 6.3 聚合路由 `app/api/stock-board/route.ts`

上游行情快照分页上限 1000 条、不返回中文名，本路由在服务端做聚合：

| 模式 | 行为 | 缓存 |
| --- | --- | --- |
| 默认 `full` | 并行分页（3 并发）拉取全市场约 5589 只 A 股快照，合并 `/api/meta/tickers/list` 中文名，计算振幅 | 行情 15 秒、名称目录 12 小时 |
| `?mode=names` | 仅返回 `{thscode, ticker, name}` 全市场目录 | 12 小时 |

- 使用 `mapPool` 控制并发、`fetchUpstream` 对限流（`4001 / rate_limited`）做 3 次退避重试。
- 使用 inflight Promise 去重，避免并发冷启动重复拉取。
- 消费方：行情中心、首页市场宽度、个股名称补全、指数成分名映射。

### 6.4 浏览器端 `lib/client.ts`

- `proxyGet(path, params)` → `fetch('/proxy/' + path + buildQuery(params))`，50s 超时，`no-store`。
- 若 localStorage 存在 `finance_api_key`，附加 `x-api-key` 请求头。
- 统一返回 `ProxyResult { ok, status, code, message, requestId, data, raw }`，其中 `ok = HTTP 2xx && code === 0`。
- 仅 `raw` 供 `normalize` 使用（部分接口结构需读完整 envelope）。

### 6.5 `hooks/useLive.ts`

```ts
useLive<T>(
  path: string | null,
  params: Record<string, unknown>,
  fallback: T,
  map?: (raw: any) => T,
  opts?: { refreshMs?: number; enabled?: boolean },
): LiveState<T>
```

- `path = null` 或 `enabled = false` 时跳过请求（用于依赖参数未就绪的场景）。
- `friendlyApiError(code, message)` 将上游错误翻译为中文：
  - `2004` / 含「AI客户端专用」→ 权限未开通提示
  - `4001` / `rate_limited` → 频率限制；`daily_limited` → 日额度用尽
  - `2001` / `api_key` → Key 无效或缺失
  - `3001` → 标的不存在或合约已到期

### 6.6 `lib/queries.ts`（121 个业务 Hook）

按业务域分区组织：

| 分区 | 代表 Hook |
| --- | --- |
| 元数据 / 日历 | `useTickerSearch`、`useTickerList`、`useTradingCalendar`、`useLatestTradingDay` |
| A 股行情 / 批量 | `useStockQuotes`、`useFullMarketQuotes`、`useStockKline`、`useBatchKline` |
| 个股 | `useStockDetail`、`useStockSectors`、`useStockFinancials`、`useNoticeDetail`、`useStockInstitution` |
| 特色数据 | `useLimitUpPool`、`useLimitDownPool`、`useLimitStats`、`useLimitLadder`、`useDragonTiger`、`useHotList`、`useHotRankTrend`、`useAuctionBenchmark`、`useAuctionOpportunities`、`useDeptClassic`、`useDeptHistory`、`useStockAnomaly` |
| 指数与板块 | `useIndexCatalogWithQuotes`、`useIndexQuotes`、`useIndexDetail`、`useIndexConstituentQuotes` |
| 基金 | `useFundProfile`、`useFundNav`、`useFundHoldings`、`useFundManagers`、`useFundBacktest`、`useFundQuota`、`useFundDiagnostics` |
| 期货 / 期权 | `useFuturesVarietiesWithQuote`、`useFuturesContracts`、`useFuturesDetail`、`useFuturesPositions`、`useFuturesMainBasis`、`useOptionsVarieties`、`useOptionsContracts`、`useOptionsContractDetail` |
| 资讯 | `useNewsFlash`、`useTopics`、`useEvents`、`useAnomalyAnalysis`、`useArticle` |
| 港股 / 新股 | `useHkIpo`、`useHkIssueDetail`、`useHkApplication`、`useIpoCalendar` |

约定：

- 所有 Hook 最后一个参数为 `opts?: { refreshMs?, enabled? }`。
- 含内联 `map` 且返回 `any` 的调用显式写泛型（如 `useLive<Quote[]>`），保证下游类型推断。
- 需要跨接口组合的 Hook 在内部串联多个 `useLive`（如 `useIndexCatalogWithQuotes` = 目录 + 前 150 个代码的快照）。

### 6.7 `lib/normalize.ts`（69 个归一化函数）

职责：把上游异构 JSON 映射为 `types.ts` 中的稳定视图模型，页面只依赖视图模型。

- 通用工具：`data(raw)` 解包 envelope、`rows()` 兼容 `item/items/数组`、`pick()` 多字段兼容、`num()` 安全数值。
- 单位换算：比率小数 → 百分数（如龙虎榜 `change`、基金经理年化收益、回测收益率/净值曲线）。
- 时间统一：毫秒时间戳；`YYYY-MM-DD` 字符串按北京时间解析；日期输出统一 `YYYY-MM-DD`。
- 结构差异处理：`item[0]` 解包（基金概况/公司）、嵌套 `boards`（连板天梯）、平铺报表行、`option_type` 中英文兼容、交易所后缀推断（`.SH → SSE`）等。
- 每个函数都有明确对应的上游端点，新增字段时只改归一化层，不动页面。

### 6.8 `lib/types.ts`（视图模型）

主要类型：`Quote`、`Candle`、`TickPoint`、`FlowPoint`、`LimitStats`、`PoolRow`、`HotRow`、`DragonTigerRow`、`IndexInfo`、`FundProfile`、`NavPoint`、`HoldingRow`、`ManagerInfo`、`VarietyInfo`、`ContractInfo`、`PositionRow`、`BasisPoint`、`WRRow`、`NewsItem`、`TopicRow`、`AnomalyItem`、`EventRow`、`Article`、`OfferingRow`、`HkIpoRow`、`HkAppRow`、`CalendarDay`、`BacktestData` 等。

### 6.9 `lib/endpoints.ts`（接口目录）

```ts
interface EndpointInfo {
  domain: string;        // 8 个域之一
  path: string;          // 上游路径，如 /api/a-share/prices/snapshot
  title: string;
  page: string;          // 上游文档分组
  exampleQuery?: string; // 官方示例参数，供 API 浏览器一键填充
  restricted?: boolean;  // 当前 Key 返回 2004
}
```

8 个域与数量：A 股 41、公募基金 36、期货 19、指数与板块 8、资讯事件 9、公共基础数据 6、期权 5、港股新股 3，合计 **127**。

### 6.10 `lib/format.ts`

`fmtPrice / fmtPct / fmtNum / fmtMoney / fmtVolume / fmtDate / fmtDateTime / fmtTime / fmtAgo / trendOf` 等，统一处理北京时间（`+8h` 偏移）与缺失值占位符 `--`。

## 7. 组件层

| 文件 | 组件 | 说明 |
| --- | --- | --- |
| `ui.tsx` | `Card`、`SectionHeader`、`PageHeader`、`Badge`、`SourceBadge`、`LiveGate`、`Stat`、`Tabs`、`Empty`、`KV`、`JsonView`、`Sparkline`、`ProgressBar`、`RefreshButton` | 基础 UI 与数据守卫 |
| `charts.tsx` | `CandleChart`、`LineChart`、`Donut`、`BarList`、`NavChart` | 纯 SVG，颜色取 CSS 变量以适配双主题 |
| `tables.tsx` | `QuoteTable`、`PoolTable`、`HotTable`、`DragonTigerTable`、`NewsList`、`FundCard`、`OfferingTable`、`KVTable`、`WatchlistButton` | 行情与列表复用组件 |
| `shell.tsx` | `AppShell`、`Sidebar`、`Topbar`、`GlobalSearch`、`Logo` | 固定侧边栏 + 粘性顶栏；⌘K/Ctrl+K 唤起搜索，Esc 关闭；资产类型路由到对应详情页 |

### `LiveGate` 数据守卫

```tsx
<LiveGate state={hook} emptyCheck={(d) => d.length === 0} emptyTitle="暂无数据">
  {(data) => <YourView data={data} />}
</LiveGate>
```

- `loading`：显示「努力加载中....」骨架。
- `error`：区分权限受限（显示锁图标 + 上游 AI 客户端专用说明）与普通错误（原因 + 重试按钮）。
- 空数据：展示 `emptyTitle / emptyHint`。
- 仅当 `status === "live" && fresh` 时渲染业务内容。

## 8. 页面与路由矩阵

| 路由 | 页面 | 主要数据来源 |
| --- | --- | --- |
| `/` | 工作台 | 指数快照、涨停/炸板/跌停池、涨停统计、`/api/stock-board` 宽度、成交额预测（2004）、热股榜、龙虎榜、快讯、专题 |
| `/market` | 行情中心 | `/api/stock-board`、行业目录与成分、批量 K 线对比、自选快照 |
| `/stock/[code]` | 个股详情 | 快照、日 K（前/后/不复权）、分时、三大报表、财务指标、估值、除权、板块归属与成分、公告与详情、机构席位 |
| `/watchlist` | 自选股 | 本地自选 + 快照行情 |
| `/indices` `/indices/[code]` | 指数与板块 | 指数目录（四类标签）+ 快照合并、主要指数、新上概念（2004）、成分股行情、K 线、资金流（2004） |
| `/fund` `/fund/[code]` | 公募基金 | 目录分页、全市场搜索、净值、QDII 额度、概况/费率/持仓/持有人/分红/经理/财务诊断/在线回测 |
| `/futures` `/futures/[code]` | 期货 | 品种主力行情、五种合约目录、K 线/分时、基差、仓单、持仓、交易日程 |
| `/options` `/options/[code]` | 期权 | 品种与合约分页、合约要素、日 K/分时、交易时段 |
| `/specials` | 特色数据 | 涨停/跌停/炸板池、连板天梯、涨停统计、龙虎榜、热股榜与趋势、飙升榜、竞价风向/机会、营业部、异动监控与分析、筹码与成交额预测（2004） |
| `/news` | 资讯中心 | 快讯六栏目 + seq 游标分页、按日分组时间轴、文章正文弹层、专题、事件库（2004）、异动分析日期范围 |
| `/ipo` | 新股申购 | `sh_sz / bj` 市场 × `subscribable / upcoming / awaiting_listing` 状态、交易日历 |
| `/hk` | 港股新股 | 认购中/待上市日历、发行详情、递表记录分页 |
| `/api` | API 浏览器 | 127 端点目录、示例参数一键填入、真实调用与 JSON 展示 |
| `/settings` | 设置 | Key 管理、连通性测试、主题、字号、权限边界说明 |

## 9. 主题、字号与本地状态

| 偏好 | Hook | localStorage 键 | 生效方式 |
| --- | --- | --- | --- |
| 深/浅主题 | `useTheme` | `terminal_theme` | `html[data-theme="light"]` + CSS 变量覆盖 |
| 全局字号 | `useFontSize` | `terminal_font_size` | `html[data-font="sm|md|lg|xl"]` + `--font-scale` |
| 自选股 | `useWatchlist` | `terminal_watchlist` | 代码数组 JSON |
| 客户端 API Key | 设置页直接读写 | `finance_api_key` | 作为 `x-api-key` 头传给 `/proxy` |

- 主题与字号均在 `layout.tsx` 内联脚本中于首屏渲染前应用，避免闪烁。
- 主题切换：顶栏太阳/月亮按钮 + 设置页「外观主题」卡片。
- 字号切换：设置页「界面字号」卡片（90% / 100% / 110% / 120%），`globals.css` 通过 `html[data-font] .text-\[Npx\]` 覆盖全部 21 种 px 字号类与 4 种 rem 字号类。
- 主题切换通过自定义事件 + `storage` 事件在组件间同步。

## 10. 错误处理与权限边界

| 上游 code | 含义 | 前端表现 |
| --- | --- | --- |
| `0` | 成功 | 渲染真实数据 |
| `2004` | 上游 AI 客户端专用权限 | `LiveGate` 显示锁图标 + 「上游 AI 客户端专用数据，当前 API Key 未开通此权限」 |
| `4001` | 频率限制 / 日额度 | 中文提示 + 重试按钮 |
| `2001` | Key 缺失或无效 | 提示检查 `.env.local` 或设置页 |
| `3001` | 标的不存在 / 合约到期 | 透传上游说明 |
| `5003` | 上游数值解析异常（如港股待上市） | 如实展示错误 + 重试 |
| `-1 / 502` | 代理网络或超时 | 显示代理错误信息 |

**13 个权限受限端点**（`restricted: true`）：A 股资金流（快照/历史/分时）、筹码形态日期/筛选、ETF 净流入历史、期货基本面指标历史、高频历史/分时、指数资金流分时、新上概念、事件库搜索、成交额预测。这些接口在 UI 上全部走 `LiveGate` 展示权限原因，不使用模拟数据。

其他上游口径约束：

- 行情快照不返回中文名与换手率 → 名称由 `/api/stock-board` 或 `meta/tickers/search` 补齐，换手率缺失显示 `--`。
- 涨跌停池默认按上海时区当日 0 点毫秒戳查询，周末需回退最近交易日（`useLatestTradingDay` + `dateToShanghaiMs`）。
- 资讯文章详情 `encoded_seq` 取 `encoded_url` 末段哈希；专题列表直接外链原文。
- 合约列表不返回最新价，最新价由 K 线/分时计算。

## 11. 构建、运行与部署

```bash
npm install
cp .env.example .env.local   # FINANCE_API_KEY / FINANCE_API_BASE_URL
npm run dev                  # 开发模式
npm run typecheck            # tsc --noEmit
npm run build && npm start   # 生产模式（默认 3000 端口）
```

环境变量：

| 变量 | 必填 | 说明 |
| --- | --- | --- |
| `FINANCE_API_KEY` | 是 | 上游 API Key，仅服务端读取 |
| `FINANCE_API_BASE_URL` | 是 | 上游 API 根地址 |

部署注意：

- `.env.local` 已被 `.gitignore` 忽略，部署时在平台环境变量中配置同名变量。
- 代理与聚合路由均为 Node runtime，需要 Node 服务器（Vercel / 自建 Node / Docker 均可，静态导出不支持）。
- `/api/stock-board` 使用进程内缓存，多实例部署时每个实例各自缓存（15s / 12h），可接受。
- 上游响应较慢的接口（基金回测约 20s）依赖 45s 代理超时与 50s 客户端超时。

## 12. 扩展指南

### 新增一个上游端点

1. 在 `src/lib/endpoints.ts` 的 `ENDPOINTS` 中添加条目（`domain / path / title / page / exampleQuery`，受限接口加 `restricted: true`），并更新 `DOMAINS` 中对应域的 `count`。
2. 在 `src/lib/types.ts` 定义或复用视图模型类型。
3. 在 `src/lib/normalize.ts` 编写 `normalizeXxx(raw)`，对齐真实返回字段（先用 `/api` 浏览器或 curl 观察原始 JSON）。
4. 在 `src/lib/queries.ts` 添加 `useXxx(params, opts?)`，内部调用 `useLive`，必要时写显式泛型。
5. 在页面中用 `<LiveGate state={hook}>` 包裹渲染。

### 新增一个页面

1. 在 `src/app/<route>/page.tsx` 创建 `"use client"` 页面（动态详情页用 `[code]` 目录）。
2. 复用 `PageHeader / Card / SectionHeader / LiveGate` 与图表、表格组件。
3. 在 `src/components/shell.tsx` 的 `NAV` 中登记导航项（如需要）。
4. 运行 `npm run typecheck && npm run build` 验证静态预渲染。

### 样式约定

- 颜色统一使用 `globals.css` 的语义变量（`text-up / text-down / text-accent / text-mute / text-faint / border-line` 等），避免写死色值，保证双主题一致。
- 数字使用 `tnum` 类（等宽数字），时间/价格对齐更整齐。
- A 股配色：涨红（`up`）、跌绿（`down`）。

## 13. 已知约束与技术债

- `src/lib/mock.ts` 为历史演示数据，现已无任何引用，可在后续清理。
- 部分上游接口返回结构不稳定（字段缺失/命名不一致），`normalize.ts` 已做多字段兼容，但仍建议以实测 JSON 为准。
- 13 个 2004 接口依赖更高权限的 API Key，当前仅能展示权限提示。
- 港股 `awaiting_listing` 上游偶发 `5003`，属于上游自身问题。
- 非交易日当日池子与异动为空属上游正常口径，页面默认已锁定最近交易日展示。
- 图表组件为简化版 SVG 实现，未做大数据量降采样与虚拟滚动；表格在极端条数下依赖浏览器渲染。
