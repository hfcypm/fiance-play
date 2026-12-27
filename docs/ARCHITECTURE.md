# 金融终端 · 架构与维护手册

> v2.1 · 模块化单体 + 服务端 BFF。一个 Next.js 16 应用、一次部署；浏览器不接触环境变量中的密钥。
> 技术栈：Next.js 16.5.3（App Router）、React 19、TypeScript strict、TanStack Query 5、Zod 4、Tailwind CSS 4。
> 本文与仓库当前代码对应；修改目录、接口契约、环境变量或运行方式时，请同步更新本手册。

## 0. 设计原则

1. **金融数据正确性优先**：缺失值用 `null` 表达，不用 `0` 代替；宁可显示 `--`、`时间未知`、`刷新失败`，不展示推算出来的假数据。
2. **每次请求都有明确业务原因**：查询键由业务参数决定，滚动时间窗口只在真正发请求时计算；未激活的标签、隐藏的页面不盲目轮询。
3. **页面组合、模块自治**：页面负责布局与交互，业务规则归 `domain/` 和 `mapper.ts`，网络归查询层，凭据只留在服务端。
4. **渐进式重构**：保留现有页面、路由和视觉，先修正确性与性能问题，再拆边界；不引入当前不需要的微服务、数据库或分布式缓存。
5. **改动有回归兜底**：类型检查、ESLint、Vitest、Playwright 隔离浏览器回归和 CI 全部可重复执行。

## 1. 目录与依赖边界

```text
src/
├─ app/                         # 页面路由、代理与聚合路由
│  ├─ proxy/[...path]/route.ts  # 受控上游代理
│  └─ api/stock-board/route.ts  # 全市场快照聚合
├─ modules/                     # 9 个业务域：queries / mapper / types
│  ├─ market/ stock/ indices/ fund/ derivatives/
│  ├─ specials/ news/ ipo/ meta/
│  ├─ stock/components/         # FinancialPanel、HighFrequencyPanel
│  ├─ fund/components/          # AllocationPanel、BacktestPanel、FundFinancePanel、HoldersPanel
│  ├─ specials/components/      # LimitPanel
│  └─ news/useFlashFeed.ts      # 快讯分页、日期分组与频道切换取消
├─ domain/                      # calendar.ts、quotes.ts：纯业务规则
├─ core/
│  ├─ http/errors.ts fields.ts  # 错误模型、公共字段解析
│  └─ query/Provider.tsx policy.ts # QueryClient、缓存/轮询/重试策略
├─ server/                      # upstream.ts、board.ts：仅服务端使用
├─ hooks/                       # useLive、useTheme、useFontSize、useWatchlist
├─ components/                  # ui、charts、tables、shell
└─ lib/                         # client、config、endpoints、format 及兼容出口
tests/                          # Vitest 单测/集成测试 + Playwright 浏览器回归
```

| 位置 | 责任与约束 |
| --- | --- |
| `src/app` | 页面组合、URL 状态、用户选择。页面不直接解释上游原始字段，也不发起无界请求。 |
| `src/modules` | 九个业务域，各自维护 `queries.ts`、`mapper.ts`、`types.ts`；复杂面板放 `components/`。模块划分不必与上游 8 类目录一一对应。 |
| `src/domain` | 交易日、默认报告期、报价映射与涨跌宽度。无 React、路由、网络依赖。 |
| `src/core` | 请求错误分类、公共字段解析、查询缓存/轮询策略和 QueryClient 生命周期。 |
| `src/server` | 接口登记校验、凭据、上游预算、重试、分页合并与缓存。禁止从客户端组件导入。 |
| `src/components`、`src/hooks` | 通用展示、查询适配、主题与字号、本地自选。自选只有一个跨标签页监听器，清空只写一次。 |
| `src/lib/{queries,normalize,types}.ts` | 历史导入路径的兼容出口，转发到各模块；新代码应直接引用模块内实现。 |
| `src/lib/{client,endpoints,format,config}.ts` | 客户端请求封装、130 个上游端点目录、格式化函数和客户端存储键名。 |

### 模块依赖规则

| 层 | 可以依赖 | 不应依赖 |
| --- | --- | --- |
| `app` | `modules`、`components`、`hooks`、`lib`、`core` | `server`、上游原始响应结构 |
| `modules/*/queries.ts` | `hooks/useLive`、`lib/client`、`domain`、`core`、纯 `mapper` | `server`、其他模块的内部状态 |
| `modules/*/mapper.ts`、`domain/*` | 纯 TypeScript、`core/http/fields`、`lib/format` | React、Next.js、`hooks`、`lib/queries`、`app`、`server` |
| `core` | 通用工具与 React Query 客户端适配 | 具体金融业务 |
| `server` | `core`、`domain`、`lib/endpoints` | 浏览器 API、React Hook |
| `components`、`hooks` | `core`、`domain`、`lib`、共享类型 | `server` |

- `eslint.config.mjs` 已对 `src/domain/**/*.ts` 和 `src/modules/**/mapper.ts` 启用 `no-restricted-imports`，禁止引入 `react`、`next/*`、`@/hooks/*`、`@/lib/queries`、`@/app/*`、`@/server/*`。其他层边界靠约定和代码审查维持。
- 当前存在少量跨模块的纯 mapper 引用：`stock/queries.ts` 引用 `news`、`specials` 的 mapper；`fund/queries.ts` 引用 `news` 的 mapper；`derivatives/queries.ts` 引用 `meta` 的 mapper。纯映射函数可以复用；如果共享逻辑继续增加，应下沉到 `domain/` 或公共解析层，而不是让模块相互依赖查询实现。

### 九个业务模块

| 模块 | 主要职责 | 查询与面板 |
| --- | --- | --- |
| `market` | 行情快照、K 线、分时、资金流、竞价、涨跌宽度、指数/自选批量行情 | `useIndexQuotes`、`useStockQuotes`、`useBatchKline`、`useWatchlistQuotes`、`useAshareNames`、`useFullMarketQuotes`、`useMarketBreadth`；`normalizeSnapshot` 复用 `domain/quotes` |
| `stock` | 个股详情、估值、除权、板块归属、公告/资讯、异动与机构、财务指标、三大报表与多股批量对比、资金流历史与实时快照、高频 | `useStockDetail`、`useFinIndicators`、`useStatements`、`useStatementsBatch`、`useCapitalFlowHistorical`、`useCapitalFlowSnapshot`、`useHighFrequencyHistorical`；`FinancialPanel`、`HighFrequencyPanel` |
| `indices` | 指数目录、快照合并、指数详情、成分股行情、新上概念 | `useIndexCatalog`、`useIndexCatalogWithQuotes`、`useIndexDetail`、`useIndexConstituentQuotes`、`useNewConcepts` |
| `fund` | 基金概况、净值、收益/回撤、净值波动、场内 K 线与批量对比、股票/债券独立报告期持仓、资产配置、持有人、分红、经理、公司、财务诊断、回测 | `useFundProfile`、`useFundNav`、`useFundNavVolatility`、`useFundKline`、`useFundKlineBatch`、`useFundBondReportDates`、`useFundHoldings`、`useFundBacktest` 等；`AllocationPanel`、`BacktestPanel`、`FundFinancePanel`、`HoldersPanel` |
| `derivatives` | 期货/期权品种、合约、K 线、分时、品种/公司持仓、公司合约历史持仓、F10 指标、基差、仓单、交易日程 | `useFutures*`、`useOptions*` 系列钩子；含 `useFuturesCompanies`、`useFuturesCompanyVarietyPositions`、`useFuturesContractHistorical`、`useFuturesF10` |
| `specials` | 涨停统计与涨跌停池、连板天梯、龙虎榜、热股榜、异动监控、竞价、筹码形态切换、成交额预测、飙升榜、营业部 | `useLimitStats`、`useDragonTiger`、`useHotList`、`useAuctionSnapshot`、`useChipShape` 等；`LimitPanel` |
| `news` | 7×24 快讯（首屏列表 + 增量刷新）、公告、专题、事件库、异动分析、文章详情 | `useNewsFlash`、`useTopics`、`useEvents`、`useAnomalyAnalysis`、`useArticle`；`useFlashFeed`、`latestFlashCursor` |
| `ipo` | A 股新股申购日历、港股新股列表/认购/发行详情 | `useIpoCalendar`、`useHkIpo`、`useHkApplication`、`useHkIssueDetail` |
| `meta` | 标的搜索/目录、交易日历、最近交易日 | `useTickerSearch`、`useTickerList`、`useTradingCalendar`、`useLatestTradingDay` |

## 2. 请求链路与查询层

```text
页面 / 面板
  └─ modules/*/queries.ts（useLive / useAsyncData）
      └─ TanStack Query 缓存（queryKey 由业务参数决定）
          ├─ lib/client.ts → /proxy/[...path] → server/upstream.ts → 上游 REST
          └─ lib/client.ts → /api/stock-board → server/board.ts → server/upstream.ts
      ↓
  select / mapper → 强类型视图模型 → LiveGate / SourceBadge
```

### 2.1 两个查询入口

- **`useLive(path, params, fallback, map?, opts?)`**：常规上游接口。
  - `queryKey` 为 `['api', path, buildQuery(params), rangeDays ?? null]`。
  - `buildQuery` 过滤 `undefined / null / ''` 并按键排序，保证参数顺序不影响缓存身份。
  - 滚动时间窗口通过 `opts.rangeDays` 声明，`resolveRange(days)` 只在 `queryFn` 执行时计算 `start/end`。`Date.now()` 不进入查询键，因此不会出现“渲染 → 新时间参数 → 请求 → 重渲染”的循环。
  - `map` 在 `select` 阶段作用于原始响应；同一端点的多个消费者可以共享原始缓存、使用不同映射，例如资产配置及其历史视图。
  - 切换股票、日期、复权方式等业务参数会生成不同查询键，不会把上一只标的的数据当成当前结果。
- **`useAsyncData(key, fetcher, initial, refreshMs?, staleTime = 15_000)`**：聚合、批量或组合请求。
  - `queryKey` 为 `['local', key]`；调用方必须把业务参数拼入 `key`（如 `a-share:breadth`、`a-share:names`、批量行情代码列表）。
  - `fetcher` 接收 `AbortSignal`；传 `null` 等价于禁用查询。

### 2.2 缓存时间（`staleTime`）

| 路径特征 | 缓存时间 | 说明 |
| --- | ---: | --- |
| `/calendar/`、`/tickers/list` | 12 小时 | 交易日历、标的目录 |
| `/financials/`、`/portfolio/`、`/profile/`、`/managers/` | 1 小时 | 财务、持仓、基金概况、经理资料 |
| 含 `historical`、以 `/daily` 结尾、以 `/performance/nav` 结尾 | 5 分钟 | 历史 K 线、日频数据、净值 |
| 其他默认 | 15 秒 | 实时快照类接口 |
| `useAsyncData` 未显式指定 | 15 秒 | 名称目录查询显式传 12 小时；批量基金 K 线显式传 5 分钟 |
| 数据导出下载链接 | 不缓存 | 页面按次直接请求预签名链接，不进入 TanStack Query 缓存 |

- `gcTime` 为 10 分钟：无订阅的查询在内存中保留 10 分钟后回收。
- 缓存可复用时间（`staleTime`）与主动轮询间隔（`refreshMs`）是两个独立概念。

### 2.3 轮询与自动刷新

- `QueryProvider` 关闭 `refetchIntervalInBackground`，隐藏标签页不持续轮询；浏览器端 `retry` 固定为 `false`，重试只发生在上游服务端边界一次。
- `refetchOnWindowFocus`、`refetchOnReconnect`、`retryOnMount`、`refetchOnMount` 仅在“无错误或错误可重试”时生效。权限不足、日额度耗尽、凭据错误、参数错误、响应契约错误不会自动重试或反复刷新。
- 显式开启 `refreshMs` 的查询经 `refreshInterval` 计算：
  - 仅对 A 股相关路径/键限频：路径以 `/api/a-share/`、`/api/a-share-index/` 开头，或键以 `a-share:`、`idx-const-quotes:` 开头。
  - 北京时间工作日 9:15–11:35、13:00–15:05 按请求间隔执行。
  - 其他时段自动拉长间隔，上限 15 分钟；临近 9:15 或 13:00 时按剩余时间逐步缩短。
  - 只按“工作日 + 常规时段”估算，不识别法定节假日；周末仍按最长 15 分钟间隔轮询。期货、期权和 7×24 快讯不受此规则影响。
- 快讯轮询只在快讯页签开启（15 秒）：首屏用 `flash/list` 拉取列表，之后用最新已知记录的 `seq + create_time_ms`（同一条记录，且时间可被 1000 整除）调用 `flash/refresh` 增量刷新并去重；游标不合法时不发起刷新。其他页签不轮询，也不再对列表做全量轮询。
- 请求取消：客户端把 `AbortSignal` 传给 `fetch`；调用方取消或组件卸载时未完成请求可中止。全市场共享快照不因单个浏览器断开而取消，以聚合总时限为准。

### 2.4 数据状态模型

`LiveState<T>` 包含 `data`、`status`、`error`、`loading`、`updatedAt`、`fresh`、`refresh`。

| 状态 | 触发条件 | `data` | 典型展示 |
| --- | --- | --- | --- |
| `idle` | `path` 为空、`enabled: false` 或未提供 `fetcher` | 初始值 | 未查询 |
| `loading` | 首次请求中且尚无数据、无错误 | 初始值 | 加载中 |
| `live` | 当前查询成功返回数据 | 响应数据 | “已获取 / 正在刷新 · 上次成功时间”；`LiveGate` 再判断空结果 |
| `stale` | 同一查询键刷新失败，但保留上次成功数据 | 上次数据 | 黄色“刷新失败 · 上次成功 …”提示 + 重试，仍显示旧数据 |
| `restricted` | 错误类型为权限受限（2004 / 403 / 客户端专用） | 初始值（不展示旧数据） | “权限受限 / 接口权限受限”，不提供重试 |
| `error` | 请求失败且没有可用数据 | 初始值 | “接口不可用 / 真实接口暂未返回数据” + 重试 |

- `fresh` 等价于 `status === 'live'`，只表示“当前参数的查询成功”，**不表示行情本身是实时的**。
- `loading` 属性表示 `enabled && isFetching`，可能在 `live` 状态下为 `true`（后台刷新中）。
- `updatedAt` 为客户端查询上次成功时间（`dataUpdatedAt`）。
- `LiveGate` 在 `stale` 时保留旧数据并显示提示；`live` 时用 `emptyCheck` 区分“成功但为空”和“有数据”；`restricted` 和 `error` 给出明确原因。
- 时间口径要分开：`Quote.sourceTime` 是上游明确给出的行情时间；聚合接口的 `fetchedAt` 是服务端完成聚合的时间；`updatedAt` 是浏览器上次成功请求时间。上游没有提供时间时不得用当前时间冒充。

### 2.5 按需加载与请求合并

- **个股详情**：`useStockDetail(code, undefined, adjust, tab)` 中，`kline`/`adjust` 仅在 `quote` 标签启用，`flow` 仅在 `fund` 标签启用，`notices`/`timeline` 仅在 `notice` 标签启用，`abnormal`/`institution` 仅在 `event` 标签启用；财报与高频面板只在对应标签挂载；资金流历史与实时快照仅在 `fund` 标签启用；多股批量财报仅在 `financials` 标签内、点击查询后按已提交代码列表请求。估值、竞价等轻量请求仍随详情加载。
- **基金详情**：概况、净值、净值快照始终加载；收益/回撤/净值波动、场内 K 线、持仓（股票与债券报告期分别按当前模式请求）、分红、经理、公司、财务与诊断、回测按标签启用或挂载；`BacktestPanel` 通过 `active` 控制指标查询，回测结果仅在参数有效、标签激活且 `thscode` 匹配时请求。
- **特色数据**：涨停统计/涨跌停池/连板天梯/龙虎榜/热股榜/异动监控/竞价/筹码/预测/飙升榜/营业部/异动分析均按 `tab` 启用；涨停统计仅在 `limit` 标签开启 60 秒轮询。
- **资讯中心**：快讯查询仅在 `flash` 标签启用并 15 秒轮询；专题、事件按对应标签启用；异动分析按 `anomaly` 标签启用。快讯翻页使用 `AbortController`，切换频道会取消旧分页请求，已加载的历史分页状态绑定频道，避免旧频道内容混入。
- **期货/期权详情**：期货的基差/主力基差、仓单、交易日程、合约持仓、公司合约历史持仓（含公司列表）按标签启用；期权核心详情、K 线、分时、交易时段随详情加载。期货列表页的公司品种持仓按所选品种与交易日请求，F10 指标为 AI 客户端专用权限并明确展示受限状态。
- **合并与降级**：同一端点、同一参数只保留一份原始响应缓存；首页只请求 `/api/stock-board?mode=breadth` 获取涨跌摘要，不下载全市场明细；只有行情缺少名称时才补拉名称目录；指数目录与快照分别请求后在前端合并，不重复请求同一快照。

## 3. 数据模型与业务规则

### 3.1 行情与缺失值

`domain/quotes.ts` 中的 `mapQuote` 和 `normalizeSnapshot` 是行情快照的统一入口：

| 规则 | 行为 |
| --- | --- |
| 价格字段（最新价、昨收、开高低） | 仅接受有限且大于 0 的数值，否则为 `null` |
| 涨跌额 / 涨跌幅 | 优先使用上游字段；缺失时仅当最新价和昨收都有效才推算，否则为 `null` |
| 振幅 | 仅当昨收、最高、最低有效且最高 ≥ 最低时推算，否则为 `null` |
| 成交量 | 上游股数换算为手（`Math.round(volume / 100)`）；缺失为 `null`，真实 0 保留为 0 |
| 成交额、换手率、市盈率、市净率等 | 缺失为 `null`，真实 0 保留为 0 |
| `sourceTime` | 仅取上游明确时间字段且大于 0；否则为 `null` |
| 快照结构 | 使用 Zod 校验行数组；缺少 `data.item` / `items` 等预期结构时抛出 `contract` 错误（“行情快照格式异常”），不能悄悄当成空列表；明确返回空数组才得到 `[]` |

边界示例：

| 上游输入 | 结果 | 展示 |
| --- | --- | --- |
| 昨收 10，最新价缺失 | `last/change/changePct` 均为 `null` | `--`，不显示 -100% |
| 最新价、昨收均缺失 | 均为 `null` | `--`，不显示 0.00% |
| 换手率缺失 | `turnover: null` | `--` |
| 最新价 = 昨收 = 10，换手率 0，成交量 0 | `0 / 0.00% / 0 / 0` | 保留真实零值 |
| 基金价格 `1.234` | 保留原始精度，展示时按字段格式化 | `1.234` |

- `normalizeKline` 会过滤时间无效或开高低收任一非有限数值的 K 线，不把缺失开盘价画成 0。
- `marketBreadth` 输出 `{ up, down, flat, unavailable, total }`：最新价或涨跌幅缺失/非有限的标的计入 `unavailable`；仅真实涨跌幅为 0 计入 `flat`；上涨占比的分母为 `up + down + flat`，分母为 0 时显示 `--`。
- 快讯和专题缺少发布时间时 `time` 为 `null`，不生成“当前时间附近”的假时间；界面按“时间未知”单独分组。

### 3.2 交易时间与报告期

`domain/calendar.ts` 集中维护：

- `isoDate()`：按北京时间（UTC+8）切日，返回 `YYYY-MM-DD`。
- `recentWeekday()`：周末回退到周五，用作必填交易日的初始值。
- `latestReportPeriod(offsetQuarters)`：按月份估算报告期初值：4–7 月为当年一季报，8–9 月为当年中报，10–12 月为当年三季报，1–3 月为上一年年报（`q=0` 归一化为上一年度第 4 季度）；仅作查询初值，不保证公司已披露。
- `weekday(date)`：以 UTC 零点解析 `YYYY-MM-DD` 再取星期，避免北京时间零点被 `getUTCDay()` 提前一天。
- `tradingDay(days, today)`：只保留 `isTrading === true`、格式合法且不晚于今天的记录，取最大日期；日历不可用时 `useLatestTradingDay` 回退到 `recentWeekday()`，不能据此判断节假日。
- `normalizeCalendar` 将 `is_trading` 的 `false`、`0`、`"0"`、`"false"` 统一视为休市。

### 3.3 错误模型

`core/http/errors.ts` 定义 `ApiError` 与 `classifyError`：

| 类型 `kind` | 典型触发 | 自动重试 | 用户提示方向 |
| --- | --- | --- | --- |
| `credentials` | 2001、HTTP 401、消息含 `api_key` | 否 | API Key 无效或缺失 |
| `restricted` | 2004、HTTP 403、消息含“AI 客户端专用” | 否 | 当前 Key 未开通该接口权限 |
| `quota` | 消息含 `daily_limited` 或“今日调用额度”（同为 4001 时优先判断） | 否 | 已达到今日调用额度 |
| `rate` | 4001、HTTP 429、消息含 `rate_limited` | 是 | 触发频率限制，稍后重试 |
| `timeout` | HTTP 504、消息含 `timeout` | 是 | 行情服务响应超时 |
| `network` | 网络失败、HTTP 5xx 且业务码为空或 -1 | 是 | 行情服务暂不可用 |
| `contract` | 响应不是合法 JSON、缺少业务码、字段结构不符合契约 | 否 | 数据格式异常 |
| `request` | 3001（标的不存在/合约到期）及其他业务错误 | 否 | 展示上游业务原因 |

`ApiError` 保留 `kind`、`code`、`requestId` 和 `retryable`（`network / timeout / rate` 为真），UI 不再靠中文关键词猜测错误类型。

### 3.4 校验策略

- 严格校验（Zod）：客户端响应信封、行情快照行结构、全市场分页 `item/total`、名称目录、涨跌宽度摘要。
- 兼容解析：其他业务域的上游字段异构且历史包袱较多，`mapper.ts` 仍使用 `any` + `rows / data / pick / nullableNum` 等宽松解析；新增字段必须补样本测试，逐步把高风险字段迁到严格 Schema。新增映射（债券/股票报告期、净值波动、批量基金 K 线、批量财报、资金流快照、公司持仓/合约历史、F10、快讯游标）均已有边界样本测试。
- 公共解析函数位于 `core/http/fields.ts`；数值、日期、时间的格式化位于 `lib/format.ts`。格式化函数遇到缺失值统一展示 `--`，不把 `null` 当 0。

## 4. 服务端访问层与全市场聚合

### 4.1 `/proxy/[...path]` 与 `server/upstream.ts`

- **准入**：只允许 `src/lib/endpoints.ts` 中登记的 GET 路径；参数总数 ≤ 40、查询串长度 ≤ 16384；参数名符合 `[a-zA-Z][\w-]{0,63}`；禁止重复键；禁止 `api_key / token / authorization` 进入查询串；`limit / size / page_size` 为 1–1000 的整数；`offset / page` 为最多 9 位数字（特例：`/api/news/stock/timeline-list` 的 `offset=first`）。
- **凭据**：优先读取请求头 `x-api-key`（来自设置页会话键）；未提供时回退到服务端 `FINANCE_API_KEY`；设置 `FINANCE_REQUIRE_CLIENT_KEY=1` 后禁止回退。空值、示例占位值 `your-api-key-here`、超过 1024 字符的键会被拒绝（2001）。凭据摘要（SHA-256）用于隔离缓存和预算，不写入日志。
- **上游预算**：每个进程、每个凭据摘要 60 秒窗口内默认 300 次上游尝试（包含分页和重试），可用 `FINANCE_REQUESTS_PER_MINUTE` 覆盖；窗口表最多 512 个键，过期项清理，满时返回 4001。
- **超时与重试**：代理路由请求总时限 45 秒（与客户端断开信号合并）；网络错误、超时、短时限流最多重试 1 次（共 2 次尝试），退避 350ms，限流退避 1250ms；凭据错误、权限不足、日额度耗尽、参数错误、契约错误不重试。上游非重试业务错误按其原始响应体与状态返回，由客户端统一分类。
- **响应**：成功返回上游响应体，并带 `cache-control: private, no-store`、`x-request-id`；代理额外带 `x-upstream-status`。失败响应统一为 `{ code, message, request_id, data: null }`，HTTP 状态映射：凭据 401、权限 403、限流/额度 429、超时 504、请求参数错误（`code === 400`）400，其余 502。
- **日志**：默认记录异常响应；`FINANCE_LOG_REQUESTS=1` 记录全部上游请求。单行 JSON 字段为 `event, requestId, path, attempt, status, code, ms`，不记录凭据、查询串或响应正文。
- **客户端约束**：`lib/client.ts` 使用 50 秒超时并与调用方 `AbortSignal` 合并；`cache: 'no-store'`；解析响应信封时校验 `code` 为数字，`code === 0` 且存在 `data` 或非零业务码才算结构有效。

### 4.2 `/api/stock-board` 与 `server/board.ts`

| `mode` | 适用场景 | 返回 |
| --- | --- | --- |
| `full`（默认） | 行情中心 | 全市场快照（合并中文名）、`total`、`fetchedAt` |
| `names` | 名称目录/补全 | `{ total, item: [{ thscode, ticker, name }], fetchedAt }` |
| `breadth` | 首页涨跌分布 | `{ up, down, flat, unavailable, total, fetchedAt }`，不下发明细，也不额外拉名称目录 |

**动态分页与完整性校验**：

- 上游单页 1,000 条，安全上限 64 页。
- 若首页返回 `total`：核对首页长度等于 `min(1000, total)`、总页数不超过上限；最多 3 路并发读取其余页；每页再次核对 `total` 未变化、页长符合预期；页与页之间的声明总数不一致即视为失败。
- 若首页没有 `total`：持续读取直到出现短页；达到 64 页仍未结束视为不完整。无总数时无法证明上游是否提前截断。
- 所有页合并后拒绝空结果、重复 `thscode`、缺页或格式异常；失败抛出 `contract` 错误“全市场分页缺失、重复或数据发生变动，请重新获取”，不会把残缺数据写入成功缓存。

**缓存与并发**：

- 进程内 `Map`，键为“凭据摘要 + `:board` / `:names`”；行情缓存 15 秒，名称目录缓存 12 小时；最多 16 个缓存项，淘汰时优先找无进行中请求的条目，找不到则返回 4001。
- 同一键的并发请求共享同一个 `pending` Promise，只刷新一次；共享刷新使用独立 `AbortController` 与 44 秒总时限，不因单个浏览器断开而取消。
- 失败时不写入成功缓存；已有旧快照的情况下，客户端查询会进入 `stale` 状态并保留旧数据，冷启动无旧数据时显示错误。
- 所有缓存与限额均为**单进程内存态**；多实例部署时各实例不共享。

## 5. 页面与路由矩阵

| 路由 | 页面 | 主要数据来源 |
| --- | --- | --- |
| `/` | 工作台 | 指数快照、涨停/炸板/跌停池、涨停统计、`/api/stock-board?mode=breadth` 宽度、成交额预测（2004）、热股榜、龙虎榜、快讯、专题 |
| `/market` | 行情中心 | `/api/stock-board`、行业目录与成分、批量 K 线对比、自选快照 |
| `/stock/[code]` | 个股详情 | 快照、日 K（前/后/不复权）、分时、三大报表、财务指标、估值、除权、板块归属与成分、公告与详情（弹窗挂载到 body；财报类公告展示 AI 解读，其余无解读公告在弹窗内直接内嵌原文并保留新窗口打开）、机构席位、资金流与高频（按标签） |
| `/watchlist` | 自选股 | 本地自选 + 快照行情 |
| `/indices` `/indices/[code]` | 指数与板块 | 指数目录（四类标签）+ 快照合并、主要指数、新上概念（2004）、成分股行情、K 线、资金流（2004） |
| `/fund` `/fund/[code]` | 公募基金 | 目录分页、全市场搜索、净值、净值波动 RSI、场内 ETF 日 K 与多 ETF 归一化对比、QDII 额度、概况/费率/持仓（股票与债券独立报告期）/持有人/分红/经理/财务诊断/在线回测（按标签加载） |
| `/futures` `/futures/[code]` | 期货 | 品种主力行情、五种合约目录、公司品种日持仓、K 线/分时、基差、仓单、品种与合约持仓、公司合约历史持仓、交易日程、F10 权限提示（按标签加载） |
| `/options` `/options/[code]` | 期权 | 品种与合约分页、合约要素、日 K/分时、交易时段 |
| `/specials` | 特色数据 | 涨停/跌停/炸板池、连板天梯、涨停统计、龙虎榜、热股榜与趋势、飙升榜、竞价风向/机会、营业部、异动监控与分析、筹码形态切换（可选日期 2004）与成交额预测（2004）；按标签启用 |
| `/news` | 资讯中心 | 快讯六栏目 + seq 游标分页 + seq/create_time_ms 增量刷新、按日分组时间轴、文章正文弹层、专题、事件库（2004）、异动分析日期范围；按标签启用 |
| `/ipo` | 新股申购 | `sh_sz / bj` 市场 × `subscribable / upcoming / awaiting_listing` 状态、交易日历 |
| `/hk` | 港股新股 | 认购中/待上市日历、发行详情、递表记录分页 |
| `/dump` | 数据导出 | 3 类全市场 Parquet 预签名下载链接按需获取（约 5 分钟有效，不缓存） |
| `/api` | API 浏览器 | 130 端点目录、示例参数一键填入、真实调用与 JSON 展示（调试用途，公网部署需限制访问） |
| `/settings` | 设置 | 会话 Key 管理、连通性测试、主题、字号、权限边界说明 |

## 6. 主题、字号与本地状态

| 偏好 | Hook / 位置 | 存储键 | 生效方式 |
| --- | --- | --- | --- |
| 深/浅主题 | `useTheme` | `terminal_theme`（localStorage） | `html[data-theme="light"]` + CSS 变量覆盖 |
| 全局字号 | `useFontSize` | `terminal_font_size`（localStorage，`sm/md/lg/xl`） | `html[data-font]` + `--font-scale` 覆盖 px 字号类 |
| 自选股 | `useWatchlist` | `terminal_watchlist`（localStorage，代码数组 JSON） | `useSyncExternalStore` 订阅，模块级缓存 + `storage` 事件 |
| 客户端 API Key | 设置页 | `finance_api_key`（sessionStorage） | 随请求发送 `x-api-key`，保存/清除后重置查询缓存 |

- 主题与字号在 `layout.tsx` 的内联脚本中于首屏渲染前应用，避免闪烁；切换时通过自定义事件和 `storage` 事件同步到其他组件/标签页。
- 自选股的 `storage` 监听器只在存在订阅者时挂载，最后一个订阅者卸载时移除并清理缓存；清空操作只写入一次 `[]`，不再逐个切换。
- 客户端 Key 只存在当前标签页的 sessionStorage，关闭标签页后失效；旧版可能遗留在 localStorage 的 `finance_api_key` 不再读取，也不会自动删除，需要在设置页重新输入并自行清理旧值。sessionStorage 不是安全凭据库。
- 文章正文使用 DOMPurify 按白名单清洗（允许常用排版标签、`href/src/alt/title/colspan/rowspan` 属性，仅允许 `http/https` 链接），再注入页面；清洗发生在客户端。

### 样式约定

- 颜色统一使用 `globals.css` 的语义变量（`text-up / text-down / text-accent / text-mute / text-faint / border-line` 等），避免写死色值，保证深浅主题一致。
- 数字使用 `tnum` 类（等宽数字），时间/价格对齐更整齐。
- A 股配色：涨红（`up`）、跌绿（`down`）。

## 7. 运行、配置与验证

Node 22；`npm ci` 后按 `.env.example` 配置 `.env.local`。项目需要 Node 运行时，不能仅托管静态文件。

| 环境变量 | 默认行为 |
| --- | --- |
| `FINANCE_API_BASE_URL` | 必填，上游服务根地址；生产使用可信 HTTPS 地址 |
| `FINANCE_API_KEY` | 未传会话键时的服务端回退凭据 |
| `FINANCE_REQUIRE_CLIENT_KEY=1` | 可选，禁用共享回退，所有上游请求必须由用户提供会话键 |
| `FINANCE_REQUESTS_PER_MINUTE` | 默认每个进程、每个凭据摘要 300 次上游尝试（含分页和重试） |
| `FINANCE_LOG_REQUESTS=1` | 记录全部上游请求；默认只记录异常响应 |
| `CHROMIUM_PATH` | 仅浏览器测试使用，指定系统 Chromium 路径，避免下载浏览器 |

### 7.1 测试与持续集成

```bash
npm run check                 # TypeScript + ESLint + Vitest
npm run build                 # Next.js 生产构建
npx playwright install chromium
npm run test:e2e              # 自动启动/关闭独立本机生产服务（127.0.0.1:3187）
# 已有系统 Chromium 时：
CHROMIUM_PATH=/usr/bin/chromium npm run test:e2e
npm start
```

- `npm run lint` 使用 ESLint CLI（Next.js 16 已移除 `next lint`），脚本为 `eslint src tests --max-warnings=0`。
- 单元/集成测试（Vitest，共 31 项）：
  - `tests/domain.test.ts`（24 项）：行情缺失值不推算、真实零值与基金精度、快照结构异常、涨跌宽度分母、缺失开盘价 K 线过滤、快讯/专题不补时间、北京时间切日与星期、跨年报告期、休市记录与未来日期过滤、查询键参数顺序、日额度与瞬时限流区分、A 股非交易时段降频、交易所状态判断，以及新增的报告期排序、净值波动口径、批量基金 K 线分组、批量财报分组、资金流快照缺失档位、期货公司持仓与合约历史均价、F10 指标聚合、快讯增量游标与去重合并，以及公告解读（非财报公告 summary 为 null 时返回空解读不编造、财报解读项解析、月度解读对象转纯文本）。
  - `tests/board.test.ts`（7 项）：130 个目录示例均可通过准入（含 3 个数据导出端点）、未登记路径/重复参数被拒、超过 7 页仍完整且并发 ≤ 3、无 `total` 时短页结束、丢页/重复页/格式错误页被拒、同凭据并发合并且换凭据不复用、摘要不拉名称、权限错误与日额度不自动重试、`FINANCE_REQUIRE_CLIENT_KEY=1` 生效。
- 浏览器回归（Playwright，9 项）：在独立生产服务上拦截所有数据请求并返回固定 100ms 延迟的确定性响应，隔离真实 Key，验证：
  1. 个股/基金详情页 2 秒静置请求预算与按需加载（个股 8 次、基金 6 次；未激活标签不请求对应接口；切换标签后仅首次请求）；
  2. 首页只请求宽度摘要，指数与日历请求合并；
  3. 刷新失败显示旧行情并标注“刷新失败 · 上次成功”；
  4. 快讯时间未知与切换频道拒绝旧分页回填；
  5. 切换复权只重新加载对应历史曲线；
  6. 其余业务页（含 `/dump`）在空数据下均可挂载且无运行时异常。
- `.github/workflows/check.yml` 在 push / pull_request 上执行同一套步骤：Node 22 → `npm ci` → `npm run check` → `npm run build` → 安装 Chromium → `npm run test:e2e`，超时 15 分钟。
- 浏览器测试结果不等同于线上真实性能或服务商权限实测；它验证的是请求行为、状态展示和回归边界。

### 7.2 公网部署提醒

- 路由准入不等于用户鉴权。默认保留个人终端兼容模式，可使用服务端共享额度；对外开放前应在站点入口增加身份验证，限制 `/api` 调试页和 `/proxy` 的访问，或设置 `FINANCE_REQUIRE_CLIENT_KEY=1` 要求自带凭据。
- 限额、缓存、并发合并均为单进程内存实现；多实例部署时如需全局配额或缓存一致性，需要在部署层（网关/Redis 等）统一处理。
- 当前未引入账户、数据库、分布式缓存、消息队列或外部监控服务。

## 8. 扩展与维护指南

1. **新增外部接口**：先在 `src/lib/endpoints.ts` 登记路径、分类与示例参数；如为权限受限接口标注 `restricted`；同步更新 README 中的端点数与分类统计；确认 `tests/board.test.ts` 的目录准入测试通过。
2. **新增业务字段**：在对应模块的 `types.ts` 定义模型，`mapper.ts` 明确缺失值语义（数值缺失为 `null`、时间缺失为 `null`、真实 0 保留）；显示时交给 `lib/format.ts` 格式化；为边界样本补测试。
3. **新增查询**：常规上游接口用 `useLive`，滚动时间窗口传 `rangeDays`；聚合/组合/批量请求用 `useAsyncData` 并传递取消信号；把业务参数放入查询键，不在键中放 `Date.now()`；同一端点多个视图共享原始响应，用 `select`/`map` 区分。
4. **新增页面/模块**：页面只做组合；复杂面板放 `modules/<域>/components/`；重查询用标签挂载或 `enabled` 控制；同时覆盖加载、空数据、失败、权限受限、旧数据和切换标的场景。
5. **修改服务端聚合**：同步维护分页完整性、缓存键隔离、超时预算和错误分类；补 `tests/board.test.ts` 样本，避免把残缺数据当完整市场返回。
6. **保持边界**：`domain/` 与 `mapper.ts` 不引入 React/网络；`server/` 不进入客户端；新代码直接引用 `modules/*`，不要往 `lib/queries.ts`、`lib/normalize.ts`、`lib/types.ts` 兼容出口继续堆实现。
7. **同步文档**：目录、路由、环境变量、缓存策略、测试清单发生变化时，更新本手册和 README 的相关段落。

### 已知边界与后续演进

- `src/lib/mock.ts` 为历史离线演示代码，生产请求链路不引用；可在确认无外部引用后清理。
- 严格 Zod 校验目前集中在行情快照、全市场分页、响应信封和宽度摘要；其他领域仍是宽松解析，字段类型漂移可能表现为空列表或 `null`，需要逐步补契约。
- 部分详情页的轻量请求仍随首屏加载（如个股估值/竞价/板块、基金概况/净值、期权核心数据）；后续如需进一步压缩首屏请求，可按同样方式加 `enabled` 或面板拆分。
- 轮询降频只按北京时间工作日时段估算，不识别法定节假日；周末按最长 15 分钟轮询。
- 无账户体系、无服务端持久化、无 WebSocket 推送；自选与偏好仅保存在浏览器本地。
- 全市场数据导出返回的预签名链接有效期约 5 分钟，不能持久化；日 K dump 为未复权数据，复权需结合复权因子在本地计算。
- 公告详情接口仅财报类公告返回 `summary` 结构化解读，其余公告（异常波动、股份质押、权益变动等）的 `summary` 与 `report_period` 为 `null`，页面通过同源 PDF 透传代理 `/api/notice-pdf` 获取字节，并用浏览器端 PDF.js 将公告 PDF 绘制到 canvas 直接展示（不依赖受限预览环境的内嵌 PDF 插件），同时保留新窗口打开入口。
- 仍有 3 个上游 AI 客户端专用端点无法取数：资金流实时快照（已修正单只 `thscode` 参数并在个股资金面展示权限提示）、筹码形态可选日期（筹码页保留默认日期并标注受限）、期货 F10 指标历史（已修正 `indicator_ids/start_date/end_date` 参数并展示权限提示）。
- 可观测性目前只有服务端结构化日志与请求 ID；尚未接入指标、链路追踪或前端异常平台。

### 本次改造对照

| 维度 | 改造前 | 改造后 |
| --- | --- | --- |
| 请求稳定性 | 历史查询用 `Date.now()` 拼参数，渲染会触发重复请求循环 | 查询键固定，时间窗口仅在请求时计算；个股 2 秒静置请求从 178 次降至 8 次，基金从 19 次降至 6 次 |
| 数据正确性 | 缺失价格/换手率转 0，可能显示 -100%；快讯缺时间自动补当前时间 | 缺失值为 `null` 并显示 `--`/时间未知；真实 0 保留；宽度统计单列无有效报价 |
| 数据状态 | 刷新失败仍可能显示“实时数据” | 区分 `idle/loading/live/stale/restricted/error`，旧数据明确标注上次成功时间 |
| 查询层 | 自研两套请求 Hook，逻辑分散 | TanStack Query 统一缓存、去重、取消、轮询与重试策略 |
| 服务端 | 固定最多 7 页、任意页失败可能整批失败、缓存未按凭据隔离 | 动态分页 + 完整性校验 + 并发上限 + 总时限 + 按凭据隔离缓存与限额；新增轻量 `breadth` 摘要 |
| 模块结构 | `queries.ts` 933 行、`normalize.ts` 1279 行、页面超大 | 9 个业务域拆分查询/映射/类型/面板，`domain/` 与 `core/` 承担公共规则 |
| 工程质量 | `next lint` 在 Next 16 不可用，无业务测试 | ESLint CLI、Vitest 31 项、Playwright 9 项、GitHub Actions CI |
| 安全与隐私 | 客户端 Key 长期存 localStorage，文章用正则清洗 | 会话级 sessionStorage、保存后重置缓存、`FINANCE_REQUIRE_CLIENT_KEY`、DOMPurify 白名单清洗、凭据隔离缓存 |
