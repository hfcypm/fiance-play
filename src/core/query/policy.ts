import { ApiError } from '../http/errors';

export function cacheMs(path: string) {
  if (/\/calendar\/|\/tickers\/list/.test(path)) return 12 * 3600_000;
  if (/\/financials\/|\/portfolio\/|\/profile\/|\/managers\//.test(path)) return 3600_000;
  if (/historical|\/daily$|\/performance\/nav$/.test(path)) return 300_000;
  return 15_000;
}

export function allowAutoRefresh(error: Error | null) {
  return !error || (error instanceof ApiError && error.retryable);
}

// The moving wall clock is a transport detail, not part of the query identity.
export function resolveRange(days: number, end = Date.now()) {
  return { start: end - days * 86400_000, end };
}

// Only throttle A-share polling; futures and the 24/7 news stream have other schedules.
export function refreshInterval(path: string | null, requested?: number, now = Date.now()) {
  if (!requested || requested <= 0) return false;
  if (!path || !/^(?:\/api\/a-share(?:-index)?\/|a-share:|idx-const-quotes:)/.test(path)) return requested;
  const local = new Date(now + 8 * 3600_000);
  const minutes = local.getUTCHours() * 60 + local.getUTCMinutes();
  const weekday = local.getUTCDay() >= 1 && local.getUTCDay() <= 5;
  const active = (minutes >= 555 && minutes <= 695) || (minutes >= 780 && minutes <= 905);
  if (weekday && active) return requested;
  const untilNext = [555, 780, 1440 + 555].find(start => start > minutes)! - minutes;
  return Math.max(requested, Math.min(15 * 60_000, untilNext * 60_000));
}
