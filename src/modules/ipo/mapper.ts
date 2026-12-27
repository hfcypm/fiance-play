import type { OfferingRow, HkIpoRow, HkAppRow } from "@/lib/types";
import { pick, rows, data, nullableNum, fmtDateSafe } from "@/core/http/fields";
import { num } from "@/lib/format";

export function normalizeAshareIpo(raw: any): OfferingRow[] {
  return rows(data(raw)).map((o: any): OfferingRow => {
    const subDate = String(o.subscription_date ?? "") || "--";
    const listDate = o.listing_date ? String(o.listing_date) : "待定";
    return {
      thscode: String(o.thscode ?? ""),
      ticker: String(o.ticker ?? ""),
      name: String(o.name ?? ""),
      fundType: "A股新股",
      raiseTarget: o.issue_price != null ? `发行价 ${o.issue_price} 元` : "发行价待定",
      startDate: subDate,
      endDate: listDate,
      subscriptionDate: subDate,
      listingDate: listDate,
      subscriptionCode: String(o.subscription_code ?? ""),
      issuePrice: nullableNum(o.issue_price),
      manager: "",
      raw: o,
    };
  });
}
export function normalizeHkIpo(raw: any): HkIpoRow[] {
  return rows(data(raw)).map((o: any): HkIpoRow => ({
    issueCode: String(pick(o, ["issue_code", "issue_id"], "")),
    ticker: String(pick(o, ["ticker", "stock_code"], "")),
    name: String(pick(o, ["name", "stock_name", "company_name"], "")),
    status: String(o.status ?? ""),
    statusText: String(pick(o, ["status_text", "status_name"], o.status ?? "")),
    priceLow: num(pick(o, ["price_low", "issue_price_low"], o.issue_price_range?.lower), 0),
    priceHigh: num(pick(o, ["price_high", "issue_price_high"], o.issue_price_range?.upper), 0),
    lots: num(pick(o, ["lots", "lot_size"], 0), 0),
    listingDate: o.listing_date ? String(o.listing_date) : fmtDateSafe(o.listing_date_ms),
    subscribeEnd: o.subscribe_end ? String(o.subscribe_end) : fmtDateSafe(o.subscribe_end_ms),
    raw: o,
  }));
}

export function normalizeHkApplication(raw: any): HkAppRow[] {
  return rows(data(raw)).map((o: any): HkAppRow => ({
    companyName: String(o.company_name ?? ""),
    applicationDate: String(o.application_date ?? ""),
  }));
}
