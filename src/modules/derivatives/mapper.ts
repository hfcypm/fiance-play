import type { VarietyInfo, ContractInfo, PositionRow, BasisPoint, WRRow, SessionTimeline } from "@/lib/types";
import type { CompanyPositionRow, ContractHistoryData, F10Indicator } from "./types";
import { pick, rows, data, r2, nullableNum, toMs, fmtDateSafe } from "@/core/http/fields";
import { num } from "@/lib/format";

export function normalizeVarieties(raw: any): VarietyInfo[] {
  return rows(data(raw)).map((o: any): VarietyInfo => ({
    thscode: String(pick(o, ["main_contract_thscode", "thscode"], "") || pick(o, ["variety_code"], "")),
    code: String(pick(o, ["variety_code", "code"], "")),
    name: String(pick(o, ["name", "variety_name"], "")),
    exchange: String(pick(o, ["exchange_name", "exchange_code"], "")),
    plate: String(pick(o, ["exchange_name", "plate_name"], "")),
    last: num(pick(o, ["last_price", "last"], 0), 0),
    changePct: r2(pick(o, ["main_change_ratio", "price_change_ratio_pct", "change_pct"], 0)),
    raw: o,
  }));
}

export function normalizeContracts(raw: any): ContractInfo[] {
  const exchBySuffix: Record<string, string> = { ".SH": "SSE", ".SZ": "SZSE", ".SHF": "SHFE", ".CFE": "CFFEX", ".CZC": "CZCE", ".DCE": "DCE", ".INE": "INE", ".GFEX": "GFEX" };
  return rows(data(raw)).map((o: any): ContractInfo => {
    const code = String(pick(o, ["thscode"], ""));
    const suffix = Object.keys(exchBySuffix).find((s) => code.endsWith(s));
    const optT = String(o.option_type ?? "").toLowerCase();
    return {
      thscode: code,
      ticker: String(pick(o, ["ticker", "contract_code"], code.split(".")[0])),
      name: String(pick(o, ["name", "contract_name"], "") || code || ""),
      variety: String(pick(o, ["variety_code", "variety"], "")),
      exchange: String(pick(o, ["exchange_code", "exchange"], "") || (suffix ? exchBySuffix[suffix] : "")),
      last: num(pick(o, ["last_price", "last"], 0), 0),
      changePct: r2(pick(o, ["price_change_ratio_pct", "change_pct"], 0)),
      volume: num(pick(o, ["volume"], 0), 0),
      openInterest: num(pick(o, ["open_interest"], 0), 0),
      expireDate: o.end_date ? String(o.end_date).slice(0, 10) : fmtDateSafe(o.end_date_ms),
      varietyName: o.variety_name ? String(o.variety_name) : undefined,
      listDate: o.list_date ? String(o.list_date).slice(0, 10) : undefined,
      lastTradeDate: o.last_trade_date ? String(o.last_trade_date).slice(0, 10) : undefined,
      lastDeliveryDate: o.last_delivery_date ? String(o.last_delivery_date).slice(0, 10) : undefined,
      strikePrice: nullableNum(pick(o, ["strike_price", "exercise_price", "exercise_price_value"])),
      underlyingCode: o.underlying_code ? String(o.underlying_code) : undefined,
      optionType: optT === "call" ? "认购" : optT === "put" ? "认沽" : /购/.test(String(o.name ?? "")) || /[A-Za-z]-?C-/.test(String(o.ticker ?? "")) ? "认购" : /沽/.test(String(o.name ?? "")) || /[A-Za-z]-?P-/.test(String(o.ticker ?? "")) ? "认沽" : undefined,
      contractMultiplier: nullableNum(pick(o, ["contract_multiplier", "trade_amount"])),
      marginRate: nullableNum(o.margin_rate),
      transactionFee: nullableNum(o.transaction_fee),
      raw: o,
    };
  });
}

export function normalizePositions(raw: any): PositionRow[] {
  const outer = rows(data(raw));
  // contract-daily 返回 item:[{ date, position_item: [...] }]，variety-daily / company-variety-daily 为平铺
  const flat: any[] = [];
  for (const o of outer) {
    if (Array.isArray(o?.position_item)) flat.push(...o.position_item);
    else flat.push(o);
  }
  return flat.map((o: any, i: number): PositionRow => ({
    date: String(o.date ?? ""),
    thscode: String(o.thscode ?? ""),
    name: String(pick(o, ["variety_name", "company_name", "name"], "")),
    rank: i + 1,
    member: String(pick(o, ["company_name", "member"], o.variety_code ? `品种 ${o.variety_code}` : "")),
    buy: num(pick(o, ["long_position", "buy"], 0), 0),
    buyChange: num(pick(o, ["long_position_change", "buy_change"], 0), 0),
    sell: num(pick(o, ["short_position", "sell"], 0), 0),
    sellChange: num(pick(o, ["short_position_change", "sell_change"], 0), 0),
    net: num(pick(o, ["net_position", "net"], 0), 0),
    raw: o,
  }));
}

export function normalizeBasis(raw: any): BasisPoint[] {
  return rows(data(raw))
    .map((o: any): BasisPoint => {
      const closeP = num(pick(o, ["close_price", "futures_price"], 0), 0);
      const spotP = num(pick(o, ["converted_spot_price", "spot_price"], closeP), closeP);
      const bClose = nullableNum(o.close_basis);
      const basis = bClose != null ? bClose : r2(closeP - spotP);
      const br = nullableNum(o.close_basis_rate);
      return {
        time: toMs(o.date_ms ?? o.date ?? o.timestamp),
        basis: r2(basis),
        basisPct: br != null ? r2(br) : spotP ? r2((basis / spotP) * 100) : 0,
        futuresPrice: r2(closeP),
        spotPrice: r2(spotP),
        raw: o,
      };
    })
    .filter((b) => b.time > 0)
    .sort((a, b) => a.time - b.time);
}

export function normalizeBasisLatest(raw: any): { thscode: string; name: string; basis: number; basisPct: number; spot: number; close: number; variety: string }[] {
  return rows(data(raw)).map((o: any) => ({
    thscode: String(o.thscode ?? ""),
    name: String(o.name ?? o.thscode ?? ""),
    basis: r2(o.close_basis),
    basisPct: r2(o.close_basis_rate),
    spot: r2(o.spot_price ?? o.converted_spot_price),
    close: r2(o.close_price),
    variety: String(o.variety_name ?? ""),
  }));
}

export function normalizeWarehouse(raw: any): WRRow[] {
  return rows(data(raw))
    .map((o: any): WRRow => ({
      date: fmtDateSafe(o.date ?? o.date_ms),
      thscode: String(raw?.data?.thscode ?? ""),
      name: String(o.name ?? o.variety_name ?? ""),
      receipt: num(pick(o, ["amount", "receipt", "warehouse_receipt"], 0), 0),
      change: num(pick(o, ["amount_change", "change", "receipt_change"], 0), 0),
      raw: o,
    }))
    .sort((a, b) => b.date.localeCompare(a.date));
}
export function normalizeSessionTimeline(raw: any): SessionTimeline {
  const d = data(raw) ?? {};
  // 新版：trade_stages: [{ trade_period, trade_ranges: [{begin_time, end_time}] }]
  if (Array.isArray(d.trade_stages)) {
    const out: { label: string; start: string; end: string; kind: string }[] = [];
    const periodLabel: Record<string, string> = { pre_market: "盘前集合竞价", intraday: "连续交易", post_market: "盘后", night: "夜盘", day: "日盘" };
    for (const st of d.trade_stages) {
      for (const r of rows(st.trade_ranges)) {
        const b = toMs(r.begin_time);
        const e = toMs(r.end_time);
        out.push({
          label: periodLabel[String(st.trade_period)] ?? String(st.trade_period ?? "交易时段"),
          start: b ? new Date(b + 8 * 3600_000).toISOString().slice(11, 16) : String(r.start_time ?? ""),
          end: e ? new Date(e + 8 * 3600_000).toISOString().slice(11, 16) : String(r.end_time ?? ""),
          kind: String(st.trade_period ?? ""),
        });
      }
    }
    return { thscode: String(d.thscode ?? ""), name: String(d.name ?? ""), sessions: out };
  }
  return { thscode: String(d.thscode ?? ""), name: String(d.name ?? ""), sessions: [] };
}

/** 期货公司品种/合约持仓（company-variety-daily / contract-historical） */
export function normalizeCompanyPositions(raw: any): CompanyPositionRow[] {
  return rows(data(raw)).map((o: any): CompanyPositionRow => ({
    date: String(o.date ?? ""),
    thscode: String(o.thscode ?? ""),
    varietyCode: String(o.variety_code ?? ""),
    companyName: String(o.company_name ?? ""),
    volume: num(o.volume, 0),
    volumeChange: num(o.volume_change, 0),
    longPosition: num(o.long_position, 0),
    longPositionChange: num(o.long_position_change, 0),
    shortPosition: num(o.short_position, 0),
    shortPositionChange: num(o.short_position_change, 0),
    netPosition: num(o.net_position, 0),
    netPositionChange: num(o.net_position_change, 0),
    dayProfit: nullableNum(o.day_profit),
    yearProfit: nullableNum(o.year_profit),
    weekWinRate: nullableNum(o.week_win_rate),
    maxFunds: nullableNum(o.max_funds),
    yearProfitDays: nullableNum(o.year_profit_days),
    raw: o,
  }));
}

/** 期货公司合约历史持仓：position_item 与 average_item 为两条独立序列，不按位置关联 */
export function normalizeContractHistory(raw: any): ContractHistoryData {
  const d = data(raw) ?? {};
  return {
    startDate: String(d.start_date ?? ""),
    endDate: String(d.end_date ?? ""),
    positions: normalizeCompanyPositions({ data: { item: d.position_item ?? [] } }),
    averages: rows(d.average_item).map((o: any) => ({
      date: String(o.date ?? ""),
      longAvg: nullableNum(o.company_long_avg),
      shortAvg: nullableNum(o.company_short_avg),
    })),
  };
}

/** 期货 F10 指标历史：每个指标一组观察值 */
export function normalizeF10Indicators(raw: any): F10Indicator[] {
  return rows(data(raw)).map((o: any): F10Indicator => ({
    indicatorId: String(o.indicator_id ?? ""),
    observations: rows(o.observations).map((x: any) => ({ date: String(x.date ?? ""), value: nullableNum(x.value) })),
  })).filter((x) => x.indicatorId);
}
