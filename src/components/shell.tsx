"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Activity, BarChart3, BookOpen, Boxes, CandlestickChart, ChevronRight, CircleDollarSign,
  Database, Flame, Globe, KeyRound, LayoutDashboard, LineChart, Menu, Newspaper, PieChart,
  Rocket, Search, Settings, Sparkles, Star, Sun, Moon, X, Zap, Download, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { useIndexQuotes, useTickerSearch, useTradingCalendar } from "@/lib/queries";
import { marketPhase, shanghaiDate, type MarketPhase } from "@/domain/calendar";
import { fmtPct, fmtPrice } from "@/lib/format";
import { useTheme } from "@/hooks/useTheme";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/" className="group flex items-center gap-2.5">
      <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-accent via-sky-500 to-accent-2 shadow-glow">
        <CandlestickChart size={17} strokeWidth={2.2} className="text-ink-950" />
        <span className="absolute -right-0.5 -top-0.5 h-2 w-2 rounded-full bg-up ring-2 ring-ink-950" />
      </div>
      {!compact && (
        <div className="min-w-0">
          <div className="truncate text-[13.5px] font-bold tracking-tight text-white">
            <span className="text-gradient">金融终端</span>
          </div>
          <div className="text-[10px] tracking-wide text-faint">Finance Terminal</div>
        </div>
      )}
    </Link>
  );
}

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  badge?: string;
}

interface NavGroup {
  title: string;
  items: NavItem[];
}

const NAV: NavGroup[] = [
  {
    title: "总览",
    items: [
      { href: "/", label: "工作台", icon: LayoutDashboard },
      { href: "/market", label: "行情中心", icon: LineChart },
      { href: "/watchlist", label: "自选股", icon: Star },
    ],
  },
  {
    title: "投资标的",
    items: [
      { href: "/indices", label: "指数与板块", icon: BarChart3 },
      { href: "/fund", label: "公募基金", icon: PieChart },
      { href: "/futures", label: "期货", icon: CandlestickChart },
      { href: "/options", label: "期权", icon: Activity },
      { href: "/hk", label: "港股新股", icon: Rocket },
      { href: "/ipo", label: "新股申购", icon: Boxes },
    ],
  },
  {
    title: "市场洞察",
    items: [
      { href: "/specials", label: "特色数据", icon: Flame, badge: "Hot" },
      { href: "/news", label: "资讯事件", icon: Newspaper },
    ],
  },
  {
    title: "工具",
    items: [
      { href: "/dump", label: "数据导出", icon: Download },
      { href: "/api", label: "API 浏览器", icon: Database },
      { href: "/settings", label: "设置", icon: Settings },
    ],
  },
];

function Sidebar({ open, onClose, phase, basis }: { open: boolean; onClose: () => void; phase: MarketPhase; basis: string }) {
  const pathname = usePathname();
  const sh = useIndexQuotes();
  const sx = sh.data.find((q) => q.thscode === "000001.SH");
  const sz = sh.data.find((q) => q.thscode === "399001.SZ");

  return (
    <>
      <div className={cn("fixed inset-0 z-40 bg-ink-950/70 backdrop-blur-sm transition-opacity lg:hidden", open ? "opacity-100" : "pointer-events-none opacity-0")} onClick={onClose} />
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-[248px] flex-col border-r border-line bg-ink-900/85 backdrop-blur-xl transition-transform duration-300 lg:translate-x-0",
          open ? "translate-x-0" : "-translate-x-full",
        )}
      >
        <div className="flex h-16 items-center justify-between px-4">
          <Logo />
          <button onClick={onClose} className="rounded-md p-1.5 text-mute hover:bg-white/5 hover:text-white lg:hidden">
            <X size={16} />
          </button>
        </div>

        <nav className="no-scrollbar flex-1 space-y-5 overflow-y-auto px-3 pb-4">
          {NAV.map((g) => (
            <div key={g.title}>
              <div className="mb-1.5 px-2.5 text-[10px] font-semibold uppercase tracking-[0.14em] text-faint">{g.title}</div>
              <div className="space-y-0.5">
                {g.items.map((item) => {
                  const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onClose}
                      className={cn(
                        "group relative flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-[13px] transition-all",
                        active ? "bg-accent/10 font-medium text-accent" : "text-mute hover:bg-white/[0.04] hover:text-white/90",
                      )}
                    >
                      {active && <span className="absolute left-0 top-1/2 h-4 w-0.5 -translate-y-1/2 rounded-full bg-gradient-to-b from-accent to-accent-2" />}
                      <Icon size={16} strokeWidth={active ? 2.2 : 1.8} className={cn("shrink-0", active ? "text-accent" : "text-faint group-hover:text-mute")} />
                      <span className="flex-1 truncate">{item.label}</span>
                      {item.badge && <span className="rounded bg-up/15 px-1 text-[9px] font-semibold text-up">{item.badge}</span>}
                    </Link>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-line p-3">
          <div className="rounded-xl border border-line bg-white/[0.02] p-3">
            <div className="mb-2 flex items-center justify-between text-[10px] text-faint">
              <span className="flex items-center gap-1"><Globe size={10} /> 交易所状态</span>
              <span
                title={`${phase.label} · 依据${basis}（北京时间）`}
                className={cn(
                  "flex items-center gap-1 font-medium",
                  phase.tone === "up" ? "text-down" : phase.tone === "accent" ? "text-accent" : "text-mute",
                )}
              >
                <span className={cn("h-1.5 w-1.5 rounded-full bg-current", phase.tone !== "flat" && "animate-pulse-soft")} />
                {phase.label}
              </span>
            </div>
            <div className="space-y-1.5">
              {[
                { l: "上证指数", q: sx },
                { l: "深证成指", q: sz },
              ].map(({ l, q }) => (
                <div key={l} className="flex items-center justify-between text-[11px]">
                  <span className="text-mute">{l}</span>
                  <span className="tnum text-white/85">{q ? fmtPrice(q.last) : "--"}</span>
                  <span className={cn("tnum w-14 text-right text-[10.5px]", q?.changePct == null ? "text-faint" : q.changePct >= 0 ? "text-up" : "text-down")}>
                    {q ? fmtPct(q.changePct) : "--"}
                  </span>
                </div>
              ))}
            </div>
          </div>
          <div className="mt-2.5 flex items-center gap-1.5 px-1 text-[10px] text-faint">
            <KeyRound size={10} />
            <span className="truncate">数据源：金融数据服务</span>
          </div>
        </div>
      </aside>
    </>
  );
}

function useClock() {
  const [now, setNow] = React.useState<number | null>(null);
  React.useEffect(() => {
    setNow(Date.now());
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);
  return now;
}

function useMarketStatus() {
  const now = useClock();
  const calendar = useTradingCalendar();
  const today = now ? shanghaiDate(now) : "";
  const day = today ? calendar.data.find((d) => d.date === today) : undefined;
  const phase: MarketPhase = now ? marketPhase(now, day ? day.isTrading : null) : { label: "--", tone: "flat" };
  return {
    now,
    phase,
    basis: day ? "交易日历" : "工作日与北京时间估算",
    note: day ? "已排除休市日" : "交易日历暂不可用，未计入节假日安排",
  };
}

export function GlobalSearch({ className }: { className?: string }) {
  const [q, setQ] = React.useState("");
  const [open, setOpen] = React.useState(false);
  const [debounced, setDebounced] = React.useState("");
  const boxRef = React.useRef<HTMLDivElement | null>(null);
  const inputRef = React.useRef<HTMLInputElement | null>(null);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputRef.current?.focus();
        setOpen(true);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  React.useEffect(() => {
    const t = window.setTimeout(() => setDebounced(q.trim()), 220);
    return () => window.clearTimeout(t);
  }, [q]);

  React.useEffect(() => {
    const onDoc = (e: MouseEvent) => {
      if (!boxRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const res = useTickerSearch(debounced);
  const results = debounced ? res.data.slice(0, 8) : [];

  return (
    <div ref={boxRef} className={cn("relative", className)}>
      <div className="group flex items-center gap-2 rounded-xl border border-line bg-ink-900/70 px-3 py-2 transition-all focus-within:border-accent/40 focus-within:shadow-glow">
        <Search size={14} className="shrink-0 text-faint" />
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => { setQ(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          placeholder="搜索代码 / 名称 / 板块，如 600519、茅台、AI算力"
          className="w-full bg-transparent text-[13px] text-white placeholder:text-faint focus:outline-none"
        />
        {q ? (
          <button onClick={() => { setQ(""); setOpen(false); }} className="text-faint hover:text-white">
            <X size={13} />
          </button>
        ) : (
          <kbd className="hidden shrink-0 rounded border border-line bg-white/5 px-1.5 text-[10px] text-faint md:block">⌘K</kbd>
        )}
      </div>
      {open && debounced && (
        <div className="absolute left-0 right-0 top-full z-50 mt-2 overflow-hidden rounded-xl border border-line bg-ink-850/95 shadow-card backdrop-blur-xl">
          {results.length === 0 ? (
            <div className="px-4 py-6 text-center text-[12px] text-faint">未找到匹配标的</div>
          ) : (
            <div className="max-h-80 overflow-y-auto py-1">
              {res.status === "error" && <div className="px-3.5 py-1.5 text-[11px] text-gold">{res.error}</div>}
              {results.map((r) => {
                const href = assetPath(r);
                return (
                  <Link key={r.thscode} href={href} onClick={() => setOpen(false)} className="flex items-center gap-3 px-3.5 py-2.5 transition-colors hover:bg-white/[0.04]">
                    <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
                      {r.asset_type?.includes("fund") ? <PieChart size={13} /> : r.asset_type?.includes("index") ? <BarChart3 size={13} /> : <LineChart size={13} />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[13px] text-white/90">{r.name}</span>
                      <span className="block text-[10.5px] text-faint">{r.thscode}</span>
                    </span>
                    <span className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-mute">{assetLabel(r)}</span>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export function assetLabel(r: { thscode: string; asset_type: string }): string {
  const t = r.asset_type ?? "";
  const code = r.thscode.toUpperCase();
  if (t.includes("option")) return "期权";
  if (t.includes("futures")) return "期货";
  if (t.includes("fund") || code.endsWith(".OF")) return "基金";
  if (t.includes("index") || code.endsWith(".TI")) return "指数";
  if (code.endsWith(".SH") || code.endsWith(".SZ") || code.endsWith(".BJ")) {
    if (/^000\d{3}\.SH$/.test(code) || /^399\d{3}\.SZ$/.test(code) || /^899\d{3}\.BJ$/.test(code)) return "指数";
    return "股票";
  }
  if (/\.(SHF|DCE|CFE|CZC|INE|GFEX)$/.test(code)) return t.includes("option") ? "期权" : "期货";
  return t || "标的";
}

export function assetPath(r: { thscode: string; asset_type: string }): string {
  const t = r.asset_type ?? "";
  const code = r.thscode.toUpperCase();
  if (t.includes("option")) return `/options/${encodeURIComponent(r.thscode)}`;
  if (t.includes("futures")) return `/futures/${encodeURIComponent(r.thscode)}`;
  if (t.includes("fund") || code.endsWith(".OF")) return `/fund/${encodeURIComponent(r.thscode)}`;
  if (t.includes("index") || code.endsWith(".TI") || /^000\d{3}\.SH$/.test(code) || /^399\d{3}\.SZ$/.test(code) || /^899\d{3}\.BJ$/.test(code)) return `/indices/${encodeURIComponent(r.thscode)}`;
  if (/\.(SHF|DCE|CFE|CZC|INE|GFEX)$/.test(code)) return `/futures/${encodeURIComponent(r.thscode)}`;
  return `/stock/${encodeURIComponent(r.thscode)}`;
}

export function Topbar({ onMenu, now, phase, note }: { onMenu: () => void; now: number | null; phase: MarketPhase; note: string }) {
  const { theme, toggle } = useTheme();
  const d = now ? new Date(now + 8 * 3600_000) : null;
  const toneCls = phase.tone === "up" ? "text-down" : phase.tone === "accent" ? "text-accent" : "text-mute";
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-ink-950/70 px-4 backdrop-blur-xl lg:px-6">
      <button onClick={onMenu} className="rounded-lg p-2 text-mute hover:bg-white/5 hover:text-white lg:hidden">
        <Menu size={17} />
      </button>
      <div className="hidden lg:block">
        <GlobalSearch className="w-[420px]" />
      </div>
      <div className="ml-auto flex items-center gap-2.5">
        <div className="hidden items-center gap-2 rounded-xl border border-line bg-white/[0.02] px-3 py-1.5 md:flex">
          <span className={cn("h-1.5 w-1.5 rounded-full bg-current", toneCls, phase.tone !== "flat" && "animate-pulse-soft")} />
          <span title={`交易所状态：${phase.label} · ${note}（北京时间）`} className={cn("text-[12px] font-medium", toneCls)}>{phase.label}</span>
          <span className="h-3 w-px bg-line" />
          <span className="tnum text-[12px] text-mute">
            {d ? `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")} ${String(d.getUTCHours()).padStart(2, "0")}:${String(d.getUTCMinutes()).padStart(2, "0")}:${String(d.getUTCSeconds()).padStart(2, "0")}` : "--"}
          </span>
        </div>
        <button
          type="button"
          onClick={toggle}
          title={theme === "light" ? "切换到深色模式" : "切换到浅色模式"}
          aria-label={theme === "light" ? "切换到深色模式" : "切换到浅色模式"}
          data-theme-toggle
          className="flex h-[34px] w-[34px] items-center justify-center rounded-xl border border-line bg-white/[0.02] text-mute transition-colors hover:border-accent/40 hover:text-accent"
        >
          {theme === "light" ? <Moon size={14} /> : <Sun size={14} />}
        </button>
        <Link href="/api" className="hidden items-center gap-1.5 rounded-xl border border-line bg-white/[0.02] px-3 py-1.5 text-[12px] text-mute transition-colors hover:border-accent/40 hover:text-accent sm:flex">
          <Database size={13} />
          API
        </Link>
      </div>
    </header>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = React.useState(false);
  const pathname = usePathname();
  const status = useMarketStatus();
  React.useEffect(() => setOpen(false), [pathname]);
  return (
    <div className="min-h-screen">
      <div className="app-bg" />
      <Sidebar open={open} onClose={() => setOpen(false)} phase={status.phase} basis={status.basis} />
      <div className="lg:pl-[248px]">
        <Topbar onMenu={() => setOpen(true)} now={status.now} phase={status.phase} note={status.note} />
        <main className="mx-auto max-w-[1600px] px-4 py-6 lg:px-6">{children}</main>
      </div>
    </div>
  );
}

export function MarketTicker({ quotes }: { quotes: { thscode: string; name: string; last: number | null; changePct: number | null }[] }) {
  const doubled = [...quotes, ...quotes];
  return (
    <div className="relative overflow-hidden border-b border-line bg-ink-900/50">
      <div className="flex w-max animate-ticker items-center gap-8 px-4 py-2">
        {doubled.map((q, i) => (
          <span key={i} className="flex items-center gap-2 whitespace-nowrap text-[11.5px]">
            <span className="text-mute">{q.name}</span>
            <span className="tnum text-white/90">{fmtPrice(q.last)}</span>
            <span className={cn("tnum", q.changePct == null ? "text-faint" : q.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(q.changePct)}</span>
          </span>
        ))}
      </div>
      <div className="pointer-events-none absolute inset-y-0 left-0 w-16 bg-gradient-to-r from-ink-950 to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-16 bg-gradient-to-l from-ink-950 to-transparent" />
    </div>
  );
}

export { Sparkles, ChevronRight, Zap };
