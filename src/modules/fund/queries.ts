"use client";
import { checked, proxyGet } from "@/lib/client";
import { useLive, useAsyncData } from "@/hooks/useLive";
import type { Opts } from "@/hooks/useLive";
import type { Quote, FundProfile, BacktestData } from "@/lib/types";
import { resolveRange } from "@/core/query/policy";
import { normalizeAlloc, normalizeAllocHistory, normalizeBacktest, normalizeCompany, normalizeDividends, normalizeDrawdowns, normalizeFundDiagnostics, normalizeFundFinTables, normalizeFundKlineGroups, normalizeFundNav, normalizeFundProfile, normalizeFundReturns, normalizeHolderStructure, normalizeHolders, normalizeHoldings, normalizeManagers, normalizeNavSnapshot, normalizeNavVolatility, normalizeOfferings, normalizeReportDates, normalizeStockHistory } from "./mapper";
import { normalizeFlow, normalizeKline, normalizeSnapshot } from "@/modules/market/mapper";
import { normalizeNewsFlash } from "@/modules/news/mapper";

/* ---------- 基金 ---------- */

export function useFundProfile(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/profile/detail" : null, { thscode: code }, {} as FundProfile, normalizeFundProfile, opts);
}

/** 批量拉取多只基金资料（基金卡片列表用） */
export function useFundProfilesBatch(codes: string[]) {
  const key = codes.join(",");
  return useAsyncData<Record<string, FundProfile>>(
    `fund-profiles:${key}`,
    codes.length
      ? async (signal) => {
          const out: Record<string, FundProfile> = {};
          const pool = [...codes];
          let failure: unknown;
          async function worker() {
            while (pool.length && !signal.aborted && !failure) {
              const c = pool.shift()!;
              try {
                const res = await proxyGet("/api/fund/profile/detail", { thscode: c }, signal);
                checked(res);
                out[c] = normalizeFundProfile(res.raw);
              } catch (err) { failure = err; }
            }
          }
          await Promise.all([worker(), worker(), worker(), worker()]);
          if (failure) throw failure;
          return out;
        }
      : null,
    {},
  );
}

export function useFundNav(code: string, range = "year", opts?: Opts) {
  return useLive(code ? "/api/fund/performance/nav" : null, { thscode: code, range, nav_type: "unit,adj" }, [], normalizeFundNav, opts);
}

export function useFundNavSnapshot(codes: string[]) {
  return useLive(codes.length ? "/api/fund/performance/nav-snapshot" : null, { thscodes: codes.join(",") }, [], normalizeNavSnapshot);
}

export function useFundReturns(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/performance/returns" : null, { thscode: code }, [], normalizeFundReturns, opts);
}

export function useFundDrawdowns(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/performance/drawdowns" : null, { thscode: code }, [], normalizeDrawdowns, opts);
}

export function useFundNavVolatility(codes: string[], opts?: Opts) {
  return useLive(codes.length ? "/api/fund/performance/nav-volatility" : null, { thscodes: codes.join(",") }, [], normalizeNavVolatility, opts);
}

export function useFundIndicatorsHistorical(code: string, opts?: Opts) {
  return useLive<any[]>(code ? "/api/fund/performance/indicators-historical" : null, { thscode: code }, [], (r) => r?.data?.item ?? [], { ...opts, rangeDays: 365 });
}

export function useFundHoldings(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/portfolio/holdings" : null, { thscode: code }, [], normalizeHoldings, opts);
}

export function useFundStockReportDates(code: string) {
  return useLive<{ label: string; startMs: number; endMs: number; endDate: string }[]>(code ? "/api/fund/portfolio/stock-report-dates" : null, { thscode: code, report_type: "quarter" }, [], normalizeReportDates);
}

/** 债券持仓报告日期与股票持仓报告期独立，不能混用 */
export function useFundBondReportDates(code: string) {
  return useLive<{ label: string; startMs: number; endMs: number; endDate: string }[]>(code ? "/api/fund/portfolio/bond-report-dates" : null, { thscode: code, report_type: "quarter" }, [], normalizeReportDates);
}

export function useFundStockHistory(code: string, endDate: string) {
  return useLive(code && endDate ? "/api/fund/portfolio/stock-history" : null, { thscode: code, report_type: "quarter", end_date: endDate }, [], normalizeStockHistory);
}

export function useFundBondHistory(code: string, endDate: string) {
  return useLive(code && endDate ? "/api/fund/portfolio/bond-history" : null, { thscode: code, report_type: "quarter", end_date: endDate }, [], normalizeStockHistory);
}

export function useFundAlloc(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/portfolio/asset-allocation" : null, { thscode: code }, [], normalizeAlloc, opts);
}

export function useFundAllocHistory(code: string) {
  return useLive(code ? "/api/fund/portfolio/asset-allocation" : null, { thscode: code }, [], normalizeAllocHistory);
}

export function useFundIndustry(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/portfolio/industry-allocation" : null, { thscode: code }, [], normalizeAlloc, opts);
}

export function useFundManagerDetail(managerId: string, opts?: Opts) {
  return useLive(managerId ? "/api/fund/managers/detail" : null, { manager_id: managerId }, [], normalizeManagers, opts);
}

export function useFundManagers(managerId: string, opts?: Opts) {
  return useFundManagerDetail(managerId, opts);
}

export function useFundManagerExperience(managerId: string) {
  return useLive<{ awards: string[]; heavyAssets: { kind: string; name: string; scale?: number }[]; history: any[] }>(managerId ? "/api/fund/managers/experience" : null, { manager_id: managerId }, { awards: [] as string[], heavyAssets: [] as { kind: string; name: string; scale?: number }[], history: [] as any[] }, (r) => {
    const arr = r?.data?.item ?? [];
    const o = arr[0] ?? {};
    const heavy: { kind: string; name: string; scale?: number }[] = [];
    const ha = o.heavy_assets;
    if (ha && typeof ha === "object" && !Array.isArray(ha)) {
      const kindMap: Record<string, string> = { stock: "股票", bond: "债券", fund: "基金", noble_metal: "贵金属" };
      for (const [k, list] of Object.entries(ha)) {
        if (Array.isArray(list)) {
          for (const it of list.slice(0, 5) as any[]) heavy.push({ kind: kindMap[k] ?? k, name: String(it.trade_name ?? it.name ?? it.trade_code ?? ""), scale: Number(it.scale ?? it.rate ?? 0) || undefined });
        }
      }
    } else if (Array.isArray(ha)) {
      for (const it of ha) heavy.push(typeof it === "string" ? { kind: "资产", name: it } : { kind: "资产", name: String(it?.trade_name ?? JSON.stringify(it)) });
    }
    const ih = o.investment_history;
    const histList: any[] = ih && typeof ih === "object" && !Array.isArray(ih)
      ? Object.values(ih).map((it: any) => ({ name: String(it.name ?? ""), code: String(it.code ?? ""), type: String(it.type ?? ""), start: String(it.start ?? ""), end: String(it.end ?? ""), profit: it.sy_info?.sy != null ? `${it.sy_info.sy}%` : (it.sh_rate != null ? `${it.sh_rate}%` : "--") }))
      : Array.isArray(ih) ? ih.map((it: any) => ({ name: String(it.name ?? it.fund_name ?? ""), code: String(it.code ?? ""), type: String(it.type ?? ""), start: String(it.start ?? ""), end: String(it.end ?? ""), profit: String(it.sy_info?.sy ?? "--") })) : [];
    return {
      awards: Array.isArray(o.awards) ? o.awards.map((x: any) => typeof x === "string" ? x : JSON.stringify(x)) : [],
      heavyAssets: heavy,
      history: histList.slice(0, 30),
    };
  });
}

export function useFundManagerStyle(managerId: string) {
  return useLive<{ repFund: string; repFundCode: string; idea: string; scale: number; industries: { name: string; ratio?: number }[]; prefs: { reportTag: string; percent: number[]; scale: number | null }[] }>(managerId ? "/api/fund/managers/investment-style" : null, { manager_id: managerId }, { repFund: "", repFundCode: "", idea: "", scale: 0, industries: [] as { name: string; ratio?: number }[], prefs: [] as { reportTag: string; percent: number[]; scale: number | null }[] }, (r) => {
    const o = (r?.data?.item ?? [])[0] ?? {};
    const prefs = (Array.isArray(o.industry_preferences) ? o.industry_preferences : []).map((x: any) => ({ reportTag: String(x.report_tag ?? ""), percent: Array.isArray(x.percent) ? x.percent.map((n: any) => Number(n)) : [], scale: x.total_fund_scale != null ? Number(x.total_fund_scale) : null }));
    return {
      repFund: String(o.representative_fund_name ?? ""),
      repFundCode: String(o.representative_fund_thscode ?? ""),
      idea: String(o.investment_idea ?? ""),
      scale: Number(o.total_fund_scale ?? 0),
      industries: prefs.map((p: any) => ({ name: `${p.reportTag} 年行业配置规模`, ratio: undefined })),
      prefs,
    };
  });
}

export function useFundManagerPerformance(managerId: string) {
  return useLive<{ time: number; value: number }[]>(managerId ? "/api/fund/managers/performance" : null, { manager_id: managerId, range: "year" }, [], (r) => {
    return (r?.data?.item ?? []).map((o: any) => ({ time: Number(o.date_ms ?? 0), value: Math.round(Number(o.manager_return_pct ?? 0) * 100) / 100 })).filter((x: { time: number }) => x.time > 0).sort((a: { time: number }, b: { time: number }) => a.time - b.time);
  });
}

export function useFundHolders(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/holders/top" : null, { thscode: code, limit: 10 }, [], normalizeHolders, opts);
}

export function useFundHolderStructure(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/holders/detail" : null, { thscode: code, merge_scope: "all" }, [], normalizeHolderStructure, opts);
}

export function useFundDividends(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/corporate-actions/dividends" : null, { thscode: code }, [], normalizeDividends, opts);
}

export function useFundMarket(code: string, opts?: Opts) {
  return useLive<Quote[]>(code ? "/api/fund/market/snapshot" : null, { thscode: code }, [], (r) => normalizeSnapshot(r).map((q) => ({ ...q, name: code })), opts);
}

export function useFundMarketBatch(codes: string[]) {
  return useLive(codes.length ? "/api/fund/market/snapshot" : null, { thscode: codes.join(",") }, [], normalizeSnapshot);
}

/** 场内基金（ETF）日 K：接口要求必传 start/end，窗口最长 5 年，价格前复权 */
export function useFundKline(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/market/historical" : null, { thscode: code, interval: "1d" }, [], normalizeKline, { ...opts, rangeDays: opts?.rangeDays ?? 365 });
}

/** 多只场内 ETF 归一化走势对比（起点 100），单次最多 10 只 */
export function useFundKlineBatch(codes: string[], rangeDays = 180) {
  const key = codes.slice().sort().join(",");
  return useAsyncData<Record<string, { time: number; value: number }[]>>(
    `fund-kline-batch:${key}:${rangeDays}`,
    codes.length
      ? async (signal) => {
          const res = await proxyGet("/api/fund/market/historical-batch", { thscodes: codes.join(","), interval: "1d", ...resolveRange(rangeDays) }, signal);
          checked(res);
          const out: Record<string, { time: number; value: number }[]> = {};
          for (const group of normalizeFundKlineGroups(res.raw)) {
            const base = group.candles[0]?.close;
            if (!base) continue;
            out[group.thscode] = group.candles.map((c) => ({ time: c.time, value: Math.round((c.close / base) * 10000) / 100 }));
          }
          return out;
        }
      : null,
    {},
    undefined,
    300_000,
  );
}

export function useFundFinancials(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/financials/indicators" : null, { thscode: code }, [], (r) => normalizeFundFinTables(r, "indicators"), opts);
}

export function useFundFinTables(code: string, kind: "indicators" | "income" | "balance", opts?: Opts) {
  const path = kind === "indicators" ? "/api/fund/financials/indicators" : kind === "income" ? "/api/fund/financials/income-statements" : "/api/fund/financials/balance-sheets";
  return useLive(code ? path : null, { thscode: code }, [], (r) => normalizeFundFinTables(r, kind), opts);
}

export function useFundDiagnostics(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/diagnostics/detail" : null, { thscode: code }, [], normalizeFundDiagnostics, opts);
}

export function useFundNews(code: string, opts?: Opts) {
  return useLive(code ? "/api/fund/news/article-list" : null, { thscode: code, limit: 10 }, [], normalizeNewsFlash, opts);
}

export function useFundOfferings(status: "active" | "upcoming", opts?: Opts) {
  return useLive("/api/fund/offerings/list", { subscribe: status }, [], normalizeOfferings, opts);
}

export function useFundCompany(companyId: string, opts?: Opts) {
  return useLive<ReturnType<typeof normalizeCompany>>(companyId ? "/api/fund/companies/detail" : null, { company_id: companyId }, {} as any, normalizeCompany, opts);
}

export function useFundQuota(tab = '["remen"]', buy?: boolean, opts?: Opts) {
  return useLive<{ funds: { thscode: string; fundName: string; quota: string; year: string; group: string }[]; groups: string[] }>("/api/fund/quota/list", { tab, ...(buy !== undefined ? { buy } : {}) }, { funds: [] as { thscode: string; fundName: string; quota: string; year: string; group: string }[], groups: [] as string[] }, (r) => {
    const groups: string[] = [];
    const funds: { thscode: string; fundName: string; quota: string; year: string; group: string }[] = [];
    const arr = Array.isArray(r?.data) ? r.data : [];
    for (const g of arr) {
      for (const sub of g?.sub_tab ?? []) {
        const gname = `${g.name}/${sub.name}`;
        groups.push(gname);
        for (const f of sub?.fund_list ?? []) {
          funds.push({ thscode: String(f.thscode ?? ""), fundName: String(f.fund_name ?? ""), quota: String(f.quota ?? ""), year: String(f.year ?? ""), group: gname });
        }
      }
    }
    return { funds, groups };
  }, opts);
}

export function useFundQuotaSummary(tab = '["nazhi100"]', opts?: Opts) {
  return useLive<{ name: string; unlimited: string; totalLimit: string; total: string; buy: string }[]>("/api/fund/quota/summary", { tab }, [] as { name: string; unlimited: string; totalLimit: string; total: string; buy: string }[], (r) => {
    const arr = Array.isArray(r?.data) ? r.data : [];
    return arr.map((o: any) => ({ name: String(o.name ?? ""), unlimited: String(o.unlimited ?? ""), totalLimit: String(o.total_limit ?? ""), total: String(o.total ?? ""), buy: String(o.buy ?? "") }));
  }, opts);
}

export function useEtfFlow(opts?: Opts) {
  return useLive("/api/fund/etf-flow/net-inflow-historical", {}, [], normalizeFlow, opts);
}

export interface BacktestParams {
  thscode: string;
  buy_conditions: string;
  sell_conditions: string;
  buy_frequency_type: string;
  max_buy_times: number;
  per_buy_amount: number;
}

export function useFundBacktest(params: BacktestParams | null, opts?: Opts) {
  return useLive(params ? "/api/fund/backtest/result" : null, params ? { ...params } : {}, { startDate: "", endDate: "", strategyReturn: null, fundReturn: null, excessReturn: null, winRate: null, maxDrawdown: null, tradeCount: 0, curve: [], trades: [] } as BacktestData, normalizeBacktest, opts);
}

export function useFundBacktestIndicators(opts?: Opts) {
  return useLive<{ code: string; name: string; operations: string }[]>("/api/fund/backtest/indicators", {}, [] as { code: string; name: string; operations: string }[], (r) => {
    const arr = Array.isArray(r?.data) ? r.data : r?.data?.item ?? [];
    return arr.map((o: any) => ({
      code: String(o.indicator_code ?? ""),
      name: String(o.indicator_name ?? o.indicator_code ?? ""),
      operations: String(o.support_operation ?? ">,<").replace(/[,\s]+/g, "/"),
    })).filter((x: any) => x.code);
  }, opts);
}
