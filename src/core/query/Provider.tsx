'use client';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { useState, type ReactNode } from 'react';
import { allowAutoRefresh } from './policy';

export function QueryProvider({ children }: { children: ReactNode }) {
  const [client] = useState(() => new QueryClient({ defaultOptions: { queries: {
    gcTime: 10 * 60_000,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: q => allowAutoRefresh(q.state.error),
    refetchOnReconnect: q => allowAutoRefresh(q.state.error),
    retryOnMount: q => allowAutoRefresh(q.state.error),
    refetchOnMount: q => allowAutoRefresh(q.state.error),
    retry: false, // Retry only at the upstream boundary, never multiply retries here.
  } } }));
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}
