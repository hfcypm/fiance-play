import type { Valuation, FinIndicator, StatementRow, AdjustRow, StockSectorMembership } from "@/lib/types";
import type { StatementGroup, CapitalFlowSnapshot, CapitalFlowLevel } from "./types";
import { pick, rows, data, nullableNum, fmtDateSafe, toMs } from "@/core/http/fields";
import { num } from "@/lib/format";

export function normalizeValuations(raw: any): Valuation[] {
  return rows(data(raw)).map((o: any): Valuation => ({
    thscode: String(pick(o, ["thscode"], "")),
    ticker: String(pick(o, ["ticker"], "")),
    name: String(pick(o, ["name", "stock_name"], "")),
    pe: nullableNum(pick(o, ["pe_mrq"])),
    peTtm: nullableNum(pick(o, ["pe_ttm"])),
    pb: nullableNum(pick(o, ["pb_mrq"])),
    ps: nullableNum(pick(o, ["ps_ttm"])),
    pcf: nullableNum(pick(o, ["pcf_ttm"])),
    dividendYield: nullableNum(pick(o, ["dividend_yield", "dyr"])),
    marketCap: nullableNum(pick(o, ["total_market_cap", "market_cap"])),
    circCap: nullableNum(pick(o, ["float_market_cap", "circ_cap"])),
    totalShare: nullableNum(pick(o, ["total_share"])),
    raw: o,
  }));
}

export function normalizeStockSectors(raw: any): StockSectorMembership[] {
  return rows(data(raw)).map((o: any): StockSectorMembership => ({
    thscode: String(o.thscode ?? ""),
    list: rows(o.index_list).map((x: any) => ({ thscode: String(x.thscode ?? ""), name: String(x.name ?? ""), type: String(x.type ?? "") })),
  }));
}

/* ---------------- 财务 ---------------- */

const FIN_NAME_MAP: Record<string, string> = {
  operating_income_yoy_growth_ratio: "营业收入同比增长率",
  operating_profit_yoy_growth_ratio: "营业利润同比增长率",
  total_assets_growth_ratio: "总资产增长率",
  parent_holder_net_profit_yoy_growth_ratio: "归母净利润增长率",
  net_profit_yoy_growth_ratio: "净利润同比增长率",
  sale_gross_margin: "销售毛利率",
  sale_net_interest_ratio: "销售净利率",
  total_assets_net_ratio: "总资产净利率(ROA)",
  index_deduct_weighted_avg_roe: "扣非加权ROE",
  index_weighted_avg_roe: "净资产收益率ROE",
  current_ratio: "流动比率",
  quick_ratio: "速动比率",
  assets_debt_ratio: "资产负债率",
  cash_ratio: "现金比率",
  earned_interest_multiple: "已获利息倍数",
  long_term_debt_equity_ratio: "长期负债权益比",
  total_assets_turnover_ratio: "总资产周转率",
  inventory_turnover_ratio: "存货周转率",
  current_assets_turnover_ratio: "流动资产周转率",
  receive_account_turnover_ratio: "应收账款周转率",
  cash_operating_index: "现金营运指数",
  operating_cash_flow_net_divide_income: "销售现金比率",
  net_profit_cash_content: "净利润现金含量",
  operating_cash_net_yoy_growth_ratio: "现金流量净额增长率",
  cash_meet_invest_ratio: "现金满足投资比率",
};

const NON_PCT_IDS = new Set([
  "current_ratio", "quick_ratio", "earned_interest_multiple", "long_term_debt_equity_ratio",
  "total_assets_turnover_ratio", "inventory_turnover_ratio", "current_assets_turnover_ratio",
  "receive_account_turnover_ratio", "cash_operating_index", "cash_meet_invest_ratio",
]);

export function normalizeFinIndicators(raw: any): FinIndicator[] {
  const d = data(raw) ?? {};
  const out: FinIndicator[] = [];
  for (const ability of rows(d.abilities)) {
    for (const ind of rows(ability.indicators)) {
      const rawId = String(pick(ind, ["index_id"], ""));
      const id = rawId.replace(/^calculate_/, "");
      const n = num(ind.value, NaN);
      out.push({
        report: String(d.report ?? ""),
        name: FIN_NAME_MAP[id] ?? FIN_NAME_MAP[rawId] ?? id,
        value: Number.isFinite(n) ? Math.round(n * 10000) / 10000 : null,
        unit: NON_PCT_IDS.has(id) ? "倍/次" : "%",
        yoy: null,
      });
    }
  }
  return out;
}

const STMT_FIELD_LABELS: Record<string, string> = {
  // 利润表
  operating_income: "营业收入", operating_costs: "营业成本", operating_expenses: "营业总成本/费用",
  sales_fee: "销售费用", manage_fee: "管理费用", research_and_development_expenses: "研发费用",
  operating_profit: "营业利润", interest_expenses: "利息费用", profit_total: "利润总额",
  income_tax_expense: "所得税费用", net_profit: "净利润", parent_holder_net_profit: "归母净利润", basic_eps: "基本每股收益(元)",
  // 资产负债表
  assets_total: "资产总计", total_current_assets: "流动资产合计", non_current_nets_total: "非流动资产合计",
  cash: "货币资金", accounts_receivable: "应收账款", total_debt: "负债总计",
  holder_equity_total: "所有者权益合计", short_term_loan: "短期借款", long_term_loan: "长期借款",
  inventory: "存货", fixed_assets: "固定资产", monetary_funds: "货币资金", total_liabilities: "负债合计",
  // 现金流量表
  act_cash_flow_net: "经营活动现金流净额", invest_cash_flow_net: "投资活动现金流净额", financing_cash_flow_net: "筹资活动现金流净额",
  pay_fixed_assets_etc_cash: "购建固定资产等支付现金", pay_dividends_profits_interest_cash: "分配股利利息支付现金",
  cash_equivalents_net_addition: "现金及现金等价物净增加额",
};

const META_KEYS = new Set(["thscode", "ticker", "period", "fiscal_year", "fiscal_period", "report_date_ms", "period_end_ms", "currency"]);

export function normalizeStatements(raw: any): StatementRow[] {
  const list = rows(data(raw)).filter((o) => o && typeof o === "object");
  const sorted = [...list].sort((a, b) => num(a.period_end_ms ?? a.report_date_ms, 0) - num(b.period_end_ms ?? b.report_date_ms, 0));
  return sorted.map((o: any): StatementRow => {
    const entries = Object.entries(o).filter(([k, v]) => !META_KEYS.has(k) && v != null && Number.isFinite(num(v, NaN)));
    const ordered = Object.keys(STMT_FIELD_LABELS)
      .filter((k) => k in o)
      .map((k) => ({ name: STMT_FIELD_LABELS[k], value: nullableNum(o[k]) }));
    return {
      report: `${o.fiscal_year ?? ""}${o.fiscal_period ?? o.period ?? ""}`,
      fiscalYear: num(o.fiscal_year, 0),
      fiscalPeriod: String(o.fiscal_period ?? o.period ?? ""),
      items: ordered.length ? ordered : entries.map(([k, v]) => ({ name: STMT_FIELD_LABELS[k] ?? k, value: nullableNum(v) })),
    };
  });
}

export function normalizeAdjust(raw: any): AdjustRow[] {
  return rows(data(raw))
    .map((o: any): AdjustRow => {
      const cash = nullableNum(o.dividend_per_share);
      const bonus = nullableNum(o.per_share_bonus);
      const parts: string[] = [];
      if (cash != null && cash !== 0) parts.push(`每股派现 ${cash.toFixed(3)} 元`);
      if (bonus != null && bonus !== 0) parts.push(`每股送转 ${bonus}`);
      return {
        thscode: String(raw?.data?.thscode ?? ""),
        date: fmtDateSafe(pick(o, ["ex_date_ms", "date", "event_date"])),
        type: parts.length ? parts.join(" · ") : "权益分派",
        factor: 1,
        raw: o,
      };
    })
    .sort((a, b) => b.date.localeCompare(a.date));
}

/** 批量财务报表：按标的组返回，空组保留但 rows 为空数组 */
export function normalizeStatementGroups(raw: any): StatementGroup[] {
  return rows(data(raw)).map((g: any) => ({
    thscode: String(g?.thscode ?? ""),
    rows: normalizeStatements({ data: { item: g?.item ?? [] } }),
  })).filter((g) => g.thscode);
}

function flowLevel(o: any): CapitalFlowLevel {
  return {
    inflow: nullableNum(o?.inflow_amount),
    outflow: nullableNum(o?.outflow_amount),
    net: nullableNum(o?.net_amount),
  };
}

/** 单只 A 股资金流向实时快照；上游没有返回任何档位字段时视为无数据 */
export function normalizeCapitalFlowSnapshot(raw: any): CapitalFlowSnapshot | null {
  const d = data(raw);
  if (!d || typeof d !== "object") return null;
  if (!["super_large", "large", "medium", "small"].some((k) => d[k] && typeof d[k] === "object")) return null;
  const time = toMs(d.timestamp);
  return {
    time: time || null,
    superLarge: flowLevel(d.super_large),
    large: flowLevel(d.large),
    medium: flowLevel(d.medium),
    small: flowLevel(d.small),
  };
}
