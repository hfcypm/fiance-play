import type { Quote, PoolRow, LimitStats, DragonTigerRow, HotRow, AbnormalRow, StockInstitutionRow, AuctionOppRow, DeptClassicInfo } from "@/lib/types";
import { pick, rows, data, r2, nullableNum, toMs, fmtDateSafe, fmtDateTimeSafe } from "@/core/http/fields";
import { num, fmtDate } from "@/lib/format";

/* ---------------- 特色数据 ---------------- */

const LEVEL_LABEL: Record<string, string> = {
  one: "首板", two: "二板", three: "三板", four: "四板", five: "五板", five_plus: "五板及以上", six: "六板", high: "高位板",
};

export function normalizeLimitStats(raw: any): LimitStats {
  const d = data(raw) ?? {};
  const levels = rows(d.page_boards).map((o: any) => ({
    level: LEVEL_LABEL[String(pick(o, ["board_level"], ""))] ?? String(pick(o, ["board_level"], "")),
    count: num(pick(o, ["stock_count"], 0)),
  }));
  const exactBoards = rows(d.exact_boards)
    .map((o: any) => ({ boards: num(pick(o, ["board_num"], 0)), count: num(pick(o, ["stock_count"], 0)) }))
    .sort((a, b) => b.boards - a.boards);
  const seal = num(pick(d, ["seal_rate"], 0));
  return {
    date: String(pick(d, ["trade_date", "date"], "")),
    limitUpCount: num(pick(d, ["limit_up_stock_count"], 0)),
    openCount: num(pick(d, ["open_stock_count"], 0)),
    touchedCount: num(pick(d, ["touched_limit_up_stock_count"], 0)),
    sealRate: r2(seal <= 1 ? seal * 100 : seal),
    levels,
    exactBoards,
  };
}

export function normalizePool(raw: any, kind: "up" | "down" | "break"): PoolRow[] {
  return rows(data(raw)).map((o: any): PoolRow => ({
    thscode: String(pick(o, ["thscode"], "")),
    ticker: String(pick(o, ["ticker"], "")),
    name: String(pick(o, ["name", "stock_name"], "")),
    last: num(pick(o, ["last_price", "last", "close_price"]), 0),
    changePct: r2(pick(o, ["price_change_ratio_pct", "change_pct"], 0)),
    limitTime: String(pick(o, ["limit_up_time", "last_limit_time", "first_limit_time", "limit_time"], "--")),
    continueDays: num(pick(o, ["continue_day_cnt", "continue_days"], 1)),
    continueText: String(pick(o, ["continue_day_text", "continue_text"], kind === "up" ? "涨停" : kind === "down" ? "跌停" : "炸板")),
    sealMoney: num(pick(o, ["seal_money", "max_seal_money"], 0)),
    openTimes: num(pick(o, ["open_times", "open_time_count"], 0)),
    turnover: r2(pick(o, ["turnover_ratio_pct", "turnover_rate"], 0)),
    amount: num(pick(o, ["amount", "turnover"], 0)),
    industry: String(pick(o, ["limit_up_reason", "industry", "concept_name"], "")),
    raw: o,
  }));
}

/** 连板天梯：data.item = [{ date, boards: { two_board: [...], ... } }] 展平 */
export function normalizeLadder(raw: any): PoolRow[] {
  const out: PoolRow[] = [];
  for (const day of rows(data(raw))) {
    const date = String(day?.date ?? "");
    const boards = day?.boards && typeof day.boards === "object" ? day.boards : {};
    for (const [bk, list] of Object.entries(boards)) {
      if (!Array.isArray(list)) continue;
      for (const o of list) {
        const bnum = num(pick(o, ["board_num"], 1), 1);
        out.push({
          thscode: String(o?.thscode ?? ""),
          ticker: String(o?.ticker ?? ""),
          name: String(o?.name ?? ""),
          last: 0,
          changePct: 0,
          limitTime: date,
          continueDays: bnum,
          continueText: bnum >= 2 ? `${bnum}连板` : "首板",
          sealMoney: 0,
          openTimes: 0,
          turnover: 0,
          amount: 0,
          tradeDate: date,
          industry: bk,
        });
      }
    }
  }
  return out.sort((a, b) => b.continueDays - a.continueDays);
}

export function normalizeDragonTiger(raw: any): DragonTigerRow[] {
  const d = data(raw) ?? {};
  const items = rows(d.stock_items ?? d);
  return items.map((o: any): DragonTigerRow => {
    const chg = num(pick(o, ["change", "change_ratio"], 0));
    return {
      thscode: String(pick(o, ["thscode"], "")),
      ticker: String(pick(o, ["ticker"], "")),
      name: String(pick(o, ["name", "stock_name"], "")),
      tradeDate: String(pick(o, ["trade_date", "date"], d.trade_date ?? "")),
      changePct: r2(chg <= 1 && chg >= -1 ? chg * 100 : chg),
      netBuy: num(pick(o, ["net_value", "net_buy_amount"], 0)),
      buy: num(pick(o, ["buy_value", "buy"], 0)),
      sell: num(pick(o, ["sell_value", "sell"], 0)),
      amount: num(pick(o, ["amount", "turnover"], 0)),
      turnover: r2(pick(o, ["turnover_ratio_pct"], 0)),
      limitReason: rows(o.concept_list).map((c: any) => (typeof c === "string" ? c : String(c?.name ?? ""))).filter(Boolean).slice(0, 3).join("、") || String(pick(o, ["limit_reason", "reason"], "")),
      rangeDays: num(pick(o, ["range_days"], 1)),
      orgBuyNum: num(pick(o, ["org_buy_num"], 0)),
      orgSellNum: num(pick(o, ["org_sell_num"], 0)),
      hotRank: num(pick(o, ["hot_rank"], 0)),
      boardType: String(pick(d, ["board_type"], "all")),
      orgNet: nullableNum(o.org_net_value) ?? undefined,
      hotMoneyNet: nullableNum(o.hot_money_net_value) ?? undefined,
    };
  });
}

/** 营业部历史上榜记录专用映射 */
export function normalizeDeptHistory(raw: any): DragonTigerRow[] {
  return rows(data(raw)).map((o: any): DragonTigerRow => ({
    thscode: String(o.thscode ?? ""),
    ticker: String(o.thscode ?? "").split(".")[0],
    name: String(o.name ?? ""),
    tradeDate: String(o.trade_date ?? ""),
    changePct: r2(num(o.change_ratio, 0) * 100),
    netBuy: num(o.net_buy_amount, 0),
    buy: 0,
    sell: 0,
    amount: 0,
    turnover: 0,
    limitReason: "",
    rangeDays: 1,
    orgBuyNum: 0,
    orgSellNum: 0,
    hotRank: 0,
    boardType: "department",
    rankType: o.rank_type,
  }));
}

export function normalizeDeptClassic(raw: any): DeptClassicInfo {
  const d = data(raw) ?? {};
  const cr = d.classic_record ?? {};
  return {
    departmentId: String(d.department_id ?? ""),
    departmentName: String(d.department_name ?? ""),
    thscode: String(cr.thscode ?? ""),
    stockName: String(cr.name ?? ""),
    boardPattern: String(cr.board_pattern ?? ""),
  };
}

export function normalizeStockInstitution(raw: any): StockInstitutionRow[] {
  return rows(data(raw)).map((o: any): StockInstitutionRow => ({
    startDate: String(o.start_date ?? ""),
    endDate: String(o.end_date ?? ""),
    rangeDays: num(o.range_days, 1),
    orgBuy: num(o.org_buy_value, 0),
    orgSell: num(o.org_sell_value, 0),
    orgNet: num(o.org_net_value, 0),
    orgBuyNum: num(o.org_buy_num, 0),
    orgSellNum: num(o.org_sell_num, 0),
    orgNetRate: r2(num(o.org_net_rate, 0) * (Math.abs(num(o.org_net_rate)) <= 1 ? 100 : 1)),
    buyDepts: rows(o.buy_departments).map((x: any) => ({ name: String(x.name ?? ""), id: String(x.department_id ?? "") })),
    sellDepts: rows(o.sell_departments).map((x: any) => ({ name: String(x.name ?? ""), id: String(x.department_id ?? "") })),
  }));
}

export function normalizeHot(raw: any): HotRow[] {
  return rows(data(raw)).map((o: any): HotRow => {
    const rc = nullableNum(o.rank_change);
    let trend: HotRow["rankTrend"] = "flat";
    const rt = String(o.rank_trend ?? "").toLowerCase();
    if (rt === "up" || rt === "down" || rt === "flat") trend = rt;
    else if (rc != null) trend = rc > 0 ? "up" : rc < 0 ? "down" : "flat";
    else trend = "unknown";
    return {
      thscode: String(pick(o, ["thscode"], "")),
      ticker: String(pick(o, ["ticker"], "")),
      name: String(pick(o, ["name", "stock_name"], "")),
      rank: num(pick(o, ["rank"], 0)),
      heat: String(pick(o, ["heat"], "0")),
      rankTrend: trend,
      rankChange: rc ?? undefined,
      changePct: nullableNum(pick(o, ["price_change_ratio_pct", "change_pct"])),
      last: nullableNum(pick(o, ["last_price", "last"])),
    };
  });
}

/** 热榜/飙升榜只有排名与热度，用行情快照补充最新价与涨跌幅 */
export function mergeHotQuotes(hot: HotRow[], quotes: Quote[]): HotRow[] {
  const m = new Map(quotes.map((q) => [q.thscode, q]));
  return hot.map((h) => {
    const q = m.get(h.thscode);
    return q ? { ...h, last: q.last, changePct: q.changePct, name: h.name || q.name } : h;
  });
}

export function normalizeAuctionBenchmark(raw: any): HotRow[] {
  return rows(data(raw)).map((o: any, i: number): HotRow => {
    const tags = Array.isArray(o.tags) ? o.tags.map((t: any) => String(typeof t === "string" ? t : t?.name ?? "")).filter(Boolean).join(" / ") : "";
    return {
      thscode: String(o.thscode ?? ""),
      ticker: String(o.ticker ?? ""),
      name: String(o.name ?? ""),
      rank: i + 1,
      heat: tags || "风向标",
      rankTrend: "flat",
      changePct: nullableNum(pick(o, ["auction_pct"])),
      last: 0,
    };
  });
}

export function normalizeAuctionOpportunities(raw: any): AuctionOppRow[] {
  return rows(data(raw)).map((o: any): AuctionOppRow => ({
    thscode: String(o.thscode ?? ""),
    ticker: String(o.ticker ?? ""),
    name: String(o.name ?? ""),
    warnType: String(o.warn_type ?? ""),
    warnName: String(o.warn_name ?? "竞价机会"),
    warnTime: num(o.warn_timestamp, 0),
    bidPrice: num(o.bid_price, 0),
    bidChangeRatio: r2(num(o.bid_change_ratio, 0) * (Math.abs(num(o.bid_change_ratio)) <= 1 && num(o.bid_change_ratio) !== 0 && Math.abs(num(o.bid_change_ratio)) < 0.5 ? 100 : 1)),
    bidAmount: num(o.bid_amount, 0),
    explain: typeof o.explain === "string" ? o.explain : String(o.explain ?? ""),
    grade: o.grade != null ? String(o.grade) : "",
    relatedBlock: o.related_block ? String(typeof o.related_block === "string" ? o.related_block : o.related_block.name ?? "") : "",
  }));
}

export function normalizeAuctionDates(raw: any): string[] {
  const d = data(raw) ?? {};
  const dates = Array.isArray(d.dates) ? d.dates.map(String) : [];
  return dates.sort((a: string, b: string) => b.localeCompare(a));
}

/** 个股/列表异动原因分析（special-data/anomaly-analysis-*） */
export function normalizeStockAnomaly(raw: any): AbnormalRow[] {
  return rows(data(raw)).map((o: any): AbnormalRow => ({
    thscode: String(pick(o, ["thscode"], "")),
    ticker: String(pick(o, ["thscode"], "")).split(".")[0],
    name: String(pick(o, ["stock_name", "name"], "")),
    startTime: fmtDateTimeSafe(pick(o, ["start_time", "date_ms", "timestamp"], raw?.data?.timestamp)),
    monitorType: 0,
    monitorLabel: String(pick(o, ["tag_name", "monitor_label", "label"], "异动")),
    reason: String(pick(o, ["analysis_content", "reason", "analysis"], "")),
    changePct: r2(pick(o, ["price_change_ratio_pct", "change_pct"], 0)),
    last: num(pick(o, ["last_price", "last"], 0)),
    keywords: Array.isArray(o.keyword_list) ? o.keyword_list.map((k: any) => String(k)) : [],
  }));
}

export function normalizeAbnormal(raw: any): AbnormalRow[] {
  return rows(data(raw)).map((o: any): AbnormalRow => ({
    thscode: String(pick(o, ["thscode"], "")),
    ticker: String(pick(o, ["ticker"], String(o.thscode ?? "").split(".")[0])),
    name: String(pick(o, ["name", "stock_name"], "")),
    startTime: o.start_date_ms ? fmtDate(o.start_date_ms) : fmtDateTimeSafe(pick(o, ["start_time", "timestamp"], null)),
    endTime: o.end_date_ms ? fmtDate(o.end_date_ms) : undefined,
    monitorType: num(pick(o, ["monitor_type"], 0)),
    monitorLabel: String(pick(o, ["monitor_label", "tag_name", "label"], "监控")),
    reason: String(pick(o, ["reason", "analysis_content", "desc"], "")),
    changePct: r2(pick(o, ["price_change_ratio_pct", "change_pct"], 0)),
    last: num(pick(o, ["last_price", "last"], 0)),
  }));
}
export function normalizeTurnoverPrediction(raw: any): { time: number; actual: number; predicted: number; upper: number; lower: number }[] {
  return rows(data(raw)).map((o: any) => ({
    time: toMs(pick(o, ["timestamp", "date_ms", "time"], 0)),
    actual: num(pick(o, ["actual", "actual_amount"], 0), 0),
    predicted: num(pick(o, ["predicted", "predict_amount"], 0), 0),
    upper: num(pick(o, ["upper", "upper_bound"], 0), 0),
    lower: num(pick(o, ["lower", "lower_bound"], 0), 0),
  }));
}
export function normalizeHotRankTrend(raw: any): { time: number; date: string; rank: number }[] {
  return rows(data(raw))
    .map((o: any) => ({ time: toMs(o.date_ms ?? o.date), date: String(o.date ?? fmtDateSafe(o.date_ms)), rank: num(o.rank, 0) }))
    .filter((x) => x.time > 0)
    .sort((a, b) => a.time - b.time);
}

/* 通用兜底 */
