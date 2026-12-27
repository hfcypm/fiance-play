'use client';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import { ApiError } from '@/core/http/errors';
import { allowAutoRefresh, cacheMs, resolveRange, refreshInterval } from '@/core/query/policy';
import { type ProxyResult, buildQuery, checked, proxyGet } from '@/lib/client';
export { friendlyApiError } from '@/core/http/errors';

export type LiveStatus = 'idle' | 'loading' | 'live' | 'stale' | 'error' | 'restricted';
export interface LiveState<T> {
  data: T;
  status: LiveStatus;
  error: string | null;
  loading: boolean;
  updatedAt: number | null;
  fresh: boolean;
  refresh: () => void;
}
export interface Opts { refreshMs?: number; enabled?: boolean; rangeDays?: number }

function stateOf<T>(query: UseQueryResult<T>, fallback: T, enabled: boolean): LiveState<T> {
  const hasData = query.data !== undefined;
  const restricted = query.error instanceof ApiError && query.error.kind === 'restricted';
  const status = !enabled ? 'idle' : query.isError ? (restricted ? 'restricted' : hasData ? 'stale' : 'error') : hasData ? 'live' : 'loading';
  return {
    data: enabled && !restricted && query.data !== undefined ? query.data : fallback,
    status, fresh: status === 'live', loading: enabled && query.isFetching,
    updatedAt: query.dataUpdatedAt || null, error: enabled ? query.error?.message ?? null : null,
    refresh: () => { if (enabled) void query.refetch({ cancelRefetch: false }); },
  };
}

/** Cache raw payloads; consumers of a shared endpoint can have different selectors. */
export function useLive<T>(
  path: string | null, params: Record<string, unknown>, fallback: T,
  map?: (raw: any) => T, opts?: Opts,
): LiveState<T> {
  const enabled = !!path && opts?.enabled !== false;
  const range = opts?.rangeDays;
  const query = useQuery<ProxyResult, Error, T>({
    queryKey: ['api', path, buildQuery(params), range ?? null], enabled,
    staleTime: cacheMs(path ?? ''),
    refetchInterval: q => allowAutoRefresh(q.state.error) ? refreshInterval(path, opts?.refreshMs) : false,
    queryFn: async ({ signal }) => checked(await proxyGet(path!, range ? { ...params, ...resolveRange(range) } : params, signal)),
    select: res => map ? map(res.raw) : res.data as T,
  });
  return stateOf(query, fallback, enabled);
}

export function useAsyncData<T>(key: string, fetcher: ((signal: AbortSignal) => Promise<T>) | null,
  initial: T, refreshMs?: number, staleTime = 15_000): LiveState<T> {
  const query = useQuery({
    queryKey: ['local', key], enabled: !!fetcher, staleTime,
    queryFn: ({ signal }) => fetcher!(signal),
    refetchInterval: q => allowAutoRefresh(q.state.error) ? refreshInterval(key, refreshMs) : false,
  });
  return stateOf(query, initial, !!fetcher);
}
