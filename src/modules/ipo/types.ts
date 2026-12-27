export interface OfferingRow {
  thscode: string;
  ticker: string;
  name: string;
  fundType: string;
  raiseTarget: string;
  startDate: string;
  endDate: string;
  manager: string;
  subscriptionDate?: string;
  listingDate?: string;
  subscriptionCode?: string;
  issuePrice?: number | null;
  raw?: unknown;
}

export interface HkIpoRow {
  issueCode: string;
  ticker: string;
  name: string;
  status: string;
  statusText: string;
  priceLow: number;
  priceHigh: number;
  lots: number;
  listingDate: string;
  subscribeEnd: string;
  raw?: unknown;
}

export interface HkAppRow {
  companyName: string;
  applicationDate: string;
}
