"use client";

import { useCallback, useEffect, useState } from "react";

const KEY = "terminal_watchlist";

function read(): string[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter((x) => typeof x === "string") : [];
  } catch {
    return [];
  }
}

export function useWatchlist() {
  const [codes, setCodes] = useState<string[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setCodes(read());
    setReady(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setCodes(read());
    };
    const onCustom = () => setCodes(read());
    window.addEventListener("storage", onStorage);
    window.addEventListener("watchlist:change", onCustom);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("watchlist:change", onCustom);
    };
  }, []);

  const persist = useCallback((next: string[]) => {
    setCodes(next);
    try {
      window.localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    window.dispatchEvent(new Event("watchlist:change"));
  }, []);

  const toggle = useCallback(
    (code: string) => {
      const has = codes.includes(code);
      persist(has ? codes.filter((c) => c !== code) : [...codes, code]);
    },
    [codes, persist],
  );

  const has = useCallback((code: string) => codes.includes(code), [codes]);

  return { codes, ready, toggle, has };
}
