export interface IndexInfo {
  thscode: string;
  ticker: string;
  name: string;
  tag: string;
  last: number | null;
  change: number | null;
  changePct: number | null;
  volume: number | null;
  amount: number | null;
  raw?: unknown;
}
