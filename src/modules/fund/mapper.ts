import type { FundProfile, NavPoint, ReturnRow, AllocItem, HoldingRow, ManagerInfo, HolderRow, DivRow, OfferingRow, CompanyInfo, FinTablePeriod, BacktestData, DiagYearScore, HolderStructure, Candle } from "@/lib/types";
import type { FundVolatilityRow, FundReportDateOption } from "./types";
import { pick, rows, data, firstObj, r2, nullableNum, toMs, fmtDateSafe } from "@/core/http/fields";
import { num } from "@/lib/format";
import { normalizeKline } from "@/modules/market/mapper";

export function normalizeFundProfile(raw: any): FundProfile {
  const d = firstObj(raw);
  const mgrBrief = rows(d.manager_info).map((m: any) => ({
    managerId: String(m.manager_id ?? ""),
    name: String(m.manager_name ?? ""),
    tenureReturnPct: nullableNum(m.tenure_return_pct),
    tenureDays: nullableNum(m.tenure_days),
  }));
  const mgrNames = mgrBrief.map((m: any) => m.name).filter(Boolean);
  const rates = rows(d.rate_info).map((r: any) => ({
    type: String(r.rate_type ?? ""),
    condition: String(r.condition ?? r.charge_mode ?? ""),
    standard: String(r.standard_rate ?? "--"),
    discounted: r.discounted_rate ? String(r.discounted_rate) : undefined,
  }));
  const mgmtRate = rates.find((r: any) => r.type === "management")?.standard;
  const custodyRate = rates.find((r: any) => r.type === "custody")?.standard;
  return {
    thscode: String(d.thscode ?? ""),
    ticker: String(d.ticker ?? ""),
    name: String(pick(d, ["fund_name", "name"], "")),
    fundType: String(pick(d, ["fund_type", "fund_type_name"], "") || (String(d.thscode ?? "").endsWith(".OF") ? "开放式基金" : "场内基金")),
    establishDate: fmtDateSafe(d.estab_date),
    custodian: String(pick(d, ["custodian", "trustee"], "") || "--"),
    manager: String(pick(d, ["manager_name"], "") || mgrNames.join("、") || "--"),
    companyId: String(d.company_id ?? ""),
    companyName: String(d.mgmt_name ?? ""),
    benchmark: String(d.main_index_name ?? ""),
    riskLevel: String(d.risk_level ?? "") || "--",
    dividend: "--",
    purchase: mgmtRate || custodyRate ? `管理费 ${mgmtRate ?? "--"} · 托管费 ${custodyRate ?? "--"}` : "--",
    fundScale: nullableNum(d.fund_scale),
    unitNav: nullableNum(d.unit_nav),
    managerList: mgrBrief,
    tradeRules: rows(d.trade_rule).map((r: any) => ({ title: String(r.title ?? ""), time: String(r.display_time ?? "") })),
    rates: rates.map((r: any) => ({ type: r.type, condition: r.condition, standard: r.standard, discounted: r.discounted })),
    raw: d,
  };
}

export function normalizeFundNav(raw: any): NavPoint[] {
  return rows(data(raw))
    .map((o: any): NavPoint => ({
      time: toMs(pick(o, ["nav_date", "date_ms", "date"])),
      unitNav: num(o.unit_nav ?? o.nav, 0),
      adjNav: num(o.adj_nav ?? o.adjusted_nav ?? o.unit_nav, 0),
      changePct: r2(pick(o, ["chg_pct", "change_pct"], 0)),
    }))
    .filter((n) => n.time > 0)
    .sort((a, b) => a.time - b.time);
}

export function normalizeNavSnapshot(raw: any): (NavPoint & { thscode: string })[] {
  return rows(data(raw)).map((o: any) => ({
    thscode: String(o.thscode ?? ""),
    time: toMs(o.nav_date),
    unitNav: num(o.unit_nav, 0),
    adjNav: num(o.adj_nav ?? o.unit_nav, 0),
    changePct: r2(o.chg_pct ?? 0),
  }));
}

const RANGE_DEFS: [string, string][] = [
  ["week", "近1周"], ["month", "近1月"], ["tmonth", "近3月"], ["hyear", "近6月"],
  ["year", "近1年"], ["twoyear", "近2年"], ["tyear", "近3年"], ["fyear", "近5年"],
];

export function normalizeFundReturns(raw: any): ReturnRow[] {
  const o = firstObj(raw);
  return RANGE_DEFS.map(([range, label]) => ({
    range,
    label,
    value: r2(o[`return_${range}`] ?? 0),
    rank: nullableNum(o[`rank_${range}`]),
    total: nullableNum(o[`rank_total_${range}`]),
  }));
}

/** 最大回撤：drawdowns 返回正数幅度，视图统一转为负值百分比 */
export function normalizeDrawdowns(raw: any): ReturnRow[] {
  const o = firstObj(raw);
  return RANGE_DEFS.map(([range, label]) => ({
    range,
    label,
    value: -Math.abs(r2(o[range] ?? 0)),
    rank: null,
    total: null,
  }));
}

/** 资产配置：最新一期股/债/存款/其他；行业配置：industry_name + ratio_pct */
export function normalizeAlloc(raw: any): AllocItem[] {
  const items = rows(data(raw));
  if (!items.length) return [];
  if ("industry_name" in items[0]) {
    // 取最新报告期
    const periods = Array.from(new Set(items.map((x) => String(x.report_period ?? ""))));
    const latest = periods.sort().reverse()[0];
    return items
      .filter((x) => String(x.report_period ?? "") === latest)
      .map((o: any) => ({ name: String(o.industry_name ?? ""), value: r2(o.ratio_pct ?? 0), change: null }))
      .sort((a, b) => b.value - a.value)
      .slice(0, 12);
  }
  const sorted = [...items].sort((a, b) => num(a.report_date_ms, 0) - num(b.report_date_ms, 0));
  const o = sorted[sorted.length - 1] ?? {};
  return [
    { name: "股票", value: r2(o.stock_ratio_pct), change: null },
    { name: "债券", value: r2(o.bond_ratio_pct), change: null },
    { name: "现金存款", value: r2(o.deposit_ratio_pct), change: null },
    { name: "其他", value: r2(o.other_ratio_pct), change: null },
  ].filter((x) => x.value > 0 || x.name === "股票");
}

export function normalizeAllocHistory(raw: any): { time: number; stock: number; bond: number; deposit: number }[] {
  return rows(data(raw))
    .map((o) => ({ time: num(o.report_date_ms, 0), stock: r2(o.stock_ratio_pct), bond: r2(o.bond_ratio_pct), deposit: r2(o.deposit_ratio_pct) }))
    .filter((x) => x.time > 0)
    .sort((a, b) => a.time - b.time);
}

export function normalizeHoldings(raw: any): HoldingRow[] {
  return rows(data(raw)).map((o: any): HoldingRow => ({
    thscode: String(pick(o, ["thscode"], "")),
    ticker: String(pick(o, ["ticker"], "")),
    name: String(pick(o, ["stock_name", "name"], "")),
    changePct: r2(pick(o, ["period_increase_rate_pct", "change_pct"], 0)),
    weight: r2(pick(o, ["hold_ratio", "security_market_value_rate_pct"], 0)),
    shares: num(pick(o, ["position_count", "shares"], 0)),
    marketValue: num(pick(o, ["position_capital", "market_value"], 0)),
    reportDate: fmtDateSafe(pick(o, ["end_date_ms", "report_date_ms"])),
    raw: o,
  }));
}

/** 历史持仓（stock-history / bond-history） */
export function normalizeStockHistory(raw: any): HoldingRow[] {
  return rows(data(raw)).map((o: any): HoldingRow => ({
    thscode: String(o.thscode ?? ""),
    ticker: String(o.ticker ?? ""),
    name: String(pick(o, ["name", "stock_name"], o.ticker ?? "")),
    changePct: r2(o.period_increase_pct ?? 0),
    weight: r2(o.hold_ratio ?? 0),
    shares: 0,
    marketValue: num(o.market_value, 0),
    reportDate: fmtDateSafe(o.end_date_ms),
    raw: o,
  }));
}

export function normalizeManagers(raw: any): ManagerInfo[] {
  const d = firstObj(raw);
  if (!d || !Object.keys(d).length) return [];
  const briefList = rows(d.manager_info);
  const tenureDays = nullableNum(d.tenure_days) ?? (briefList[0] ? num(briefList[0].tenure_days, 0) : 0);
  const briefRet = briefList[0]?.tenure_return_pct;
  return [{
    managerId: String(d.manager_id ?? ""),
    name: String(d.manager_name ?? ""),
    tenure: tenureDays ? `${tenureDays} 天` : "",
    tenureDays,
    bestReturn: (() => { const v = num(pick(d, ["maximum_return_pct", "best_return"], briefRet ?? 0), 0); return Math.abs(v) <= 2 ? Math.round(v * 10000) / 100 : Math.round(v * 100) / 100; })(),
    totalAum: nullableNum(pick(d, ["total_fund_scale", "total_aum"])) ?? 0,
    fundCount: num(pick(d, ["fund_count", "fund_num"]), 0),
    company: String(d.company_name ?? ""),
    style: String(d.degree ?? ""),
    degree: String(d.degree ?? ""),
    annualReturnPct: d.annual_return_pct != null ? Math.round(num(d.annual_return_pct) * 10000) / 100 : null,
    maxReturnPct: d.maximum_return_pct != null ? Math.round(num(d.maximum_return_pct) * 10000) / 100 : null,
    resume: d.resume ? String(d.resume) : "",
    photoUrl: d.photo_url ? String(d.photo_url) : "",
    raw: d,
  }];
}

export function normalizeHolders(raw: any): HolderRow[] {
  return rows(data(raw)).map((o: any): HolderRow => ({
    holderName: String(pick(o, ["holder_name", "name"], "")),
    holderType: String(pick(o, ["holder_type", "type"], "")),
    shares: num(pick(o, ["hold_share", "hold_shares", "shares"], 0)),
    weight: r2(pick(o, ["hold_rate_pct", "hold_ratio", "weight"], 0)),
    reportDate: fmtDateSafe(pick(o, ["report_date_ms", "end_date_ms"])),
    raw: o,
  }));
}

export function normalizeHolderStructure(raw: any): HolderStructure[] {
  return rows(data(raw))
    .map((o: any): HolderStructure => ({
      date: fmtDateSafe(o.report_date_ms),
      instPct: r2(o.ins_position),
      retailPct: r2(o.psnl_rate),
      holderCount: num(o.holder_amount, 0),
      avgShare: num(o.avg_holder_share, 0),
    }))
    .sort((a, b) => a.date.localeCompare(b.date));
}

export function normalizeDividends(raw: any): DivRow[] {
  return rows(data(raw))
    .map((o: any): DivRow => {
      const per10 = num(o.per_ten_cash_before_tax ?? o.per_ten_cash_after_tax, 0);
      return {
        date: fmtDateSafe(o.ex_dividend_date_ms ?? o.registration_date_ms),
        type: o.progress ? String(o.progress) : "现金分红",
        value: Math.round(per10 * 1000) / 1000,
        registrationDate: fmtDateSafe(o.registration_date_ms),
        status: `每 10 份派现 ${per10} 元`,
        raw: o,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

export function normalizeOfferings(raw: any): OfferingRow[] {
  return rows(data(raw)).map((o: any): OfferingRow => ({
    thscode: String(o.thscode ?? ""),
    ticker: String(o.ticker ?? String(o.thscode ?? "").split(".")[0]),
    name: String(pick(o, ["fund_name", "name"], "") || o.thscode || ""),
    fundType: String(o.fundType ?? ""),
    raiseTarget: "",
    startDate: fmtDateSafe(pick(o, ["subscription_start_ms", "subscription_start", "start_date"])),
    endDate: fmtDateSafe(pick(o, ["subscription_end_ms", "subscription_end", "end_date"])),
    manager: "",
    raw: o,
  }));
}

/** A 股新股发行与申购日历 */
export function normalizeCompany(raw: any): CompanyInfo {
  const d = firstObj(raw);
  return {
    companyId: String(d.company_id ?? ""),
    name: String(d.company_name ?? ""),
    shortName: String(d.short_name ?? d.company_name ?? ""),
    establishDate: fmtDateSafe(d.established_date_ms),
    totalFunds: num(d.fund_count, 0),
    totalAum: num(d.scale, 0),
    rank: 0,
    raw: d,
  };
}

export function normalizeFundFinTables(raw: any, kind: "indicators" | "income" | "balance"): FinTablePeriod[] {
  const map: Record<string, string> =
    kind === "income"
      ? { income: "营业收入", total_income: "总收入", net_profit: "净利润", total_profit: "利润总额", total_fee: "费用合计", manager_reward: "管理人报酬", custodian_fee: "托管费", stock_investment_income: "股票投资收入", bond_investment_income: "债券投资收入", dividend_income: "股息收入", interest_income: "利息收入" }
      : kind === "balance"
      ? { total_assets: "资产总计", owner_total_equity: "净资产(所有者权益)", total_liability: "负债总计", stock_investment: "股票投资市值", bond_investment: "债券投资市值", fund_investment: "基金投资市值", bank_deposit: "银行存款", undistributed_profit: "未分配利润" }
      : { unit_nav: "单位净值", share_nav: "份额净值", asset_nav: "资产净值", nav_rate: "净值增长率", sum_nav_rate: "累计净值增长率", current_profit: "本期利润", distribution_profit: "可供分配利润", average_nav_profit_margin: "净值利润率" };
  const list = rows(data(raw)).filter((o) => o && typeof o === "object");
  const sorted = [...list].sort((a, b) => num(a.end_date_ms, 0) - num(b.end_date_ms, 0)).slice(-8);
  return sorted.map((o: any): FinTablePeriod => {
    const items = Object.keys(map)
      .filter((k) => o[k] != null && Number.isFinite(num(o[k], NaN)))
      .map((k) => ({ name: map[k], value: nullableNum(o[k]) }));
    return { endDate: fmtDateSafe(o.end_date_ms), report: fmtDateSafe(o.end_date_ms), items };
  });
}

export function normalizeFundDiagnostics(raw: any): DiagYearScore[] {
  const d = firstObj(raw);
  const dims = rows(d.dimensions);
  const res = rows(d.resilience);
  const resLabel: Record<string, string> = { hYear: "近半年", oYear: "近一年", tYear: "近三年" };
  const labels: [string, string][] = [
    ["integrate_score", "综合评分"], ["performance_capability_score", "业绩能力"],
    ["anti_risk_score", "抗风险能力"], ["fundamentals_score", "基本面"],
    ["company_score", "基金公司"], ["manager_score", "基金经理"],
  ];
  return dims.map((y: any) => ({
    year: String(y.year ?? "1"),
    scores: labels.map(([k, name]) => ({ name, value: r2(y[k] ?? 0) })),
    resilience: res.map((r: any) => ({
      label: resLabel[String(r.time_type)] ?? String(r.time_type),
      maxDown: r2(r.max_down),
      sharpe: Math.round(num(r.sharpe, 0) * 100) / 100,
    })),
  }));
}
export function normalizeBacktest(raw: any): BacktestData {
  const d = data(raw) ?? {};
  const m = d.metrics ?? {};
  const curve: { time: number; value: number }[] = [];
  for (const pt of rows(d.curve_points)) {
    if (pt && typeof pt === "object") {
      const [k, v] = Object.entries(pt)[0] ?? [];
      const t = k ? toMs(k) : 0;
      if (t) curve.push({ time: t, value: Math.round(num(v, 0) * 10000) / 100 });
    }
  }
  curve.sort((a, b) => a.time - b.time);
  return {
    startDate: String(d.start_date ?? ""),
    endDate: String(d.end_date ?? ""),
    strategyReturn: m.strategy_return != null ? r2(num(m.strategy_return) * 100) : null,
    fundReturn: m.fund_return != null ? r2(num(m.fund_return) * 100) : null,
    excessReturn: m.excess_return != null ? r2(num(m.excess_return) * 100) : null,
    winRate: m.win_rate != null ? r2(num(m.win_rate) * (num(m.win_rate) <= 1 ? 100 : 1)) : null,
    maxDrawdown: m.max_drawdown != null ? r2(num(m.max_drawdown) * 100) : null,
    tradeCount: num(d.trade_count, 0),
    curve,
    trades: rows(d.trades).slice(0, 50).map((t: any) => ({
      date: String(t.trade_date ?? ""),
      type: String(t.type ?? ""),
      price: num(t.price, 0),
      amount: num(t.amount, 0),
      shares: num(t.shares, 0),
      profit: nullableNum(t.profit),
    })),
  };
}

/** 基金净值波动：仅保留上游给出 rsi 的基金，原值 0~1 不做换算 */
export function normalizeNavVolatility(raw: any): FundVolatilityRow[] {
  return rows(data(raw))
    .map((o: any): FundVolatilityRow => ({ thscode: String(o.thscode ?? ""), rsi: nullableNum(o.rsi) }))
    .filter((x) => x.thscode && x.rsi != null);
}

/** 股票/债券持仓报告日期：按报告期结束日倒序，缺失结束日期的记录不展示 */
export function normalizeReportDates(raw: any): FundReportDateOption[] {
  return rows(data(raw))
    .map((o: any) => {
      const endMs = num(o.end_date_ms, 0);
      const endDate = endMs ? fmtDateSafe(endMs) : "--";
      return {
        label: `${endDate} 报告期`,
        startMs: num(o.start_date_ms, 0),
        endMs,
        endDate: endDate === "--" ? "" : endDate,
      };
    })
    .filter((x) => x.endDate)
    .sort((a, b) => b.endMs - a.endMs);
}

/** 场内基金批量历史日线：按代码分组并复用 K 线校验，空组不展示 */
export function normalizeFundKlineGroups(raw: any): { thscode: string; candles: Candle[] }[] {
  return rows(data(raw))
    .map((g: any) => ({
      thscode: String(g?.thscode ?? ""),
      candles: normalizeKline({ data: { item: g?.item ?? [] } }),
    }))
    .filter((g) => g.thscode && g.candles.length);
}
