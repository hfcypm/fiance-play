# 同花顺金融终端 · HiThink Finance Terminal

基于 **同花顺金融数据服务**（Hithink-Tech-Org/Financial-API）构建的专业级金融行情客户端，
覆盖 A 股、指数与板块、公募基金、期货、期权、港股新股、资讯事件与市场特色数据全量接口。

## 技术栈

- Next.js 16（App Router）+ React 19 + TypeScript
- Tailwind CSS v4（Dark Trading Terminal 设计系统）
- 纯 SVG 图表（K 线 / 折线 / 环形 / 条形），无重型图表依赖
- 服务端 API 代理（避免 CORS 与密钥泄露）

## 界面

- **工作台**：市场总览、情绪面、成交额预测、指数表现、涨停池、热股榜、龙虎榜、快讯
- **行情中心**：A 股列表、行业筛选、自选股
- **个股**：K 线、资金流向（超大单 / 大单 / 中单 / 小单）、估值、财报指标、公告、异动
- **指数与板块**：指数库（概念 / 行业 / 港股 / 美股）、涨幅榜、新概念、成分股
- **公募基金**：净值曲线、回报梯度、持仓、资产配置、持有人、分红、经理、ETF 流入
- **期货 / 期权**：品种合约、分时、基差、仓单、交割日历
- **市场特色数据**：涨停统计、涨跌停池、连板天梯、龙虎榜、热股榜、异动监控、竞价、筹码形态、成交额预测
- **资讯中心**：快讯、专题、事件、异动分析
- **港股新股 / 新股申购 / 自选股 / API 浏览器 / 设置**

## 快速开始

```bash
npm install
cp .env.example .env.local   # 填入你的 HITHINK_FINANCE_API_KEY
npm run dev                  # 开发
npm run build && npm start   # 生产
```

> `.env.local` 已被 `.gitignore` 忽略，**密钥永远不进 git**。
> 密钥只由服务端代理路由读取，浏览器通过 `/proxy/<path>` 发起请求；客户端键（设置页）只保存在浏览器本地。

## 数据与密钥策略

- 生产环境：服务端 `HITHINK_FINANCE_API_KEY` 环境变量，浏览器不接触密钥
- 客户端键：设置页录入，仅存 localStorage，仅作覆盖
- 所有 API 请求经 `/proxy/[...path]` 服务端代理转发，避免跨域与密钥泄露
- 接口统一封装：`200` + `body.code === 0` 视为成功；演示数据仅用于在无网络/未配密钥时保证界面可用

## API 覆盖

共 126 个 REST 端点（GET），按 8 个域覆盖，详见 `src/lib/endpoints.ts`；
在 `/api` 路由浏览器中可按域筛选、查看参数并一键调用。

| 域 | 端点数 | 页面 |
| --- | --- | --- |
| A 股 | 41 | 行情中心、个股 |
| 公募基金 | 36 | 基金详情 |
| 期货 | 19 | 期货 / 合约 |
| 港股新股 | 3 | 港股新股 |
| 指数与板块 | 7 | 指数中心 |
| 资讯事件 | 9 | 资讯中心 |
| 期权 | 5 | 期权中心 |
| 公共基础数据 | 6 | 搜索、日历 |

## 目录结构

```
src/
  app/            # 页面与 proxy 路由
  components/     # ui / charts / tables / shell
  hooks/          # useLive（演示→实时）、useWatchlist
  lib/            # types / format / config / client / mock / normalize / endpoints / queries
```

## 免责

本项目仅供研究与教学参考，不构成任何投资建议。数据为第三方接口结构，以交易所官方公告为准。
