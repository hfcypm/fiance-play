export interface Quote {
  thscode: string;
  ticker: string;
  name: string;
  last: number | null;
  change: number | null;
  changePct: number | null;
  open: number | null;
  high: number | null;
  low: number | null;
  prevClose: number | null;
  volume: number | null;
  amount: number | null;
  turnover: number | null;
  amplitude: number | null;
  pe: number | null;
  pb: number | null;
  marketCap: number | null;
  circCap: number | null;
  limitUp: number | null;
  limitDown: number | null;
  high52w: number | null;
  low52w: number | null;
  sourceTime?: number | null;
  raw?: unknown;
}

export interface Candle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
  amount: number;
}

export interface FlowPoint {
  time: number;
  price: number;
  main: number;
  mainPct: number;
  superLarge: number;
  large: number;
  medium: number;
  small: number;
}

export interface TickPoint {
  time: number;
  price: number;
  avgPrice: number;
  volume: number;
  openInterest: number;
}
