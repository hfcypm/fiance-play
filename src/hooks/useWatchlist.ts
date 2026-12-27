'use client';
import { useSyncExternalStore } from 'react';

const KEY = 'terminal_watchlist';
const listeners = new Set<() => void>();
const empty: string[] = [];
let codes: string[] | undefined;

function read() {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]');
    return Array.isArray(value) ? [...new Set(value.filter((item): item is string => typeof item === 'string'))] : [];
  } catch { return []; }
}
function changed() { listeners.forEach(notify => notify()); }
function storage(event: StorageEvent) {
  if (event.key === KEY || event.key === null) { codes = read(); changed(); }
}
function subscribe(notify: () => void) {
  if (!listeners.size) window.addEventListener('storage', storage);
  listeners.add(notify);
  return () => {
    listeners.delete(notify);
    if (!listeners.size) { window.removeEventListener('storage', storage); codes = undefined; }
  };
}
function snapshot() { return codes ??= read(); }
function persist(next: string[]) {
  codes = next;
  try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* keep this tab usable */ }
  changed();
}
function add(code: string) {
  const current = snapshot();
  if (!current.includes(code)) persist([...current, code]);
}
function remove(code: string) {
  persist(snapshot().filter(c => c !== code));
}
function toggle(code: string) {
  const current = snapshot();
  persist(current.includes(code) ? current.filter(c => c !== code) : [...current, code]);
}
export function useWatchlist() {
  const current = useSyncExternalStore<string[] | null>(subscribe, snapshot, () => null);
  return { codes: current ?? empty, ready: current !== null, add, remove, toggle, clear: () => persist([]), has: (code: string) => current?.includes(code) ?? false };
}
