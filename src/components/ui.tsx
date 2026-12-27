"use client";

import React from "react";
import { AlertCircle, ArrowDownRight, ArrowUpRight, Loader2, Lock, Minus, RefreshCw, WifiOff, type LucideIcon } from "lucide-react";
import { fmtDateTime } from "@/lib/format";
import { cn } from "@/lib/cn";
import { fmtPct, trendOf, type Trend } from "@/lib/format";
import type { LiveState, LiveStatus } from "@/hooks/useLive";

export function Card({ className, children, hover = false }: { className?: string; children: React.ReactNode; hover?: boolean }) {
  return (
    <div
      className={cn(
        "card relative overflow-hidden",
        hover && "transition-all duration-300 hover:-translate-y-0.5 hover:border-line-strong hover:shadow-glow",
        className,
      )}
    >
      {children}
    </div>
  );
}

export function SectionHeader({
  title,
  subtitle,
  icon: Icon,
  extra,
  className,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  icon?: LucideIcon;
  extra?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex flex-wrap items-end justify-between gap-x-3 gap-y-2", className)}>
      <div className="flex min-w-0 items-start gap-2.5">
        {Icon && (
          <div className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent">
            <Icon size={15} strokeWidth={2} />
          </div>
        )}
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold tracking-tight text-white/90">{title}</h2>
          {subtitle && <p className="mt-0.5 text-xs leading-relaxed text-mute">{subtitle}</p>}
        </div>
      </div>
      {extra && <div className="ml-auto shrink-0">{extra}</div>}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  breadcrumb,
  extra,
}: {
  title: React.ReactNode;
  subtitle?: React.ReactNode;
  breadcrumb?: { label: string; href?: string }[];
  extra?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {breadcrumb && (
          <div className="mb-2 flex items-center gap-1.5 text-[11px] text-faint">
            {breadcrumb.map((b, i) => (
              <React.Fragment key={i}>
                {i > 0 && <span className="text-line-strong">/</span>}
                {b.href ? (
                  <a href={b.href} className="transition-colors hover:text-accent">{b.label}</a>
                ) : (
                  <span className="text-mute">{b.label}</span>
                )}
              </React.Fragment>
            ))}
          </div>
        )}
        <h1 className="text-2xl font-bold tracking-tight text-white">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-3xl text-[13px] leading-relaxed text-mute">{subtitle}</p>}
      </div>
      {extra && <div className="flex items-center gap-2">{extra}</div>}
    </div>
  );
}

export function Badge({
  tone = "neutral",
  children,
  className,
  title,
}: {
  tone?: "up" | "down" | "flat" | "accent" | "gold" | "violet" | "neutral" | "danger";
  children: React.ReactNode;
  className?: string;
  title?: string;
}) {
  const map: Record<string, string> = {
    up: "bg-up-soft text-up",
    down: "bg-down-soft text-down",
    flat: "bg-white/5 text-flat",
    accent: "bg-accent/10 text-accent",
    gold: "bg-gold/10 text-gold",
    violet: "bg-violet/10 text-violet",
    neutral: "bg-white/5 text-mute border border-line",
    danger: "bg-up-soft text-up border border-up/20",
  };
  return (
    <span title={title} className={cn("inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium leading-4", map[tone], className)}>
      {children}
    </span>
  );
}

export function SourceBadge({
  status,
  error,
  updatedAt,
  onRefresh,
  loading,
}: {
  status: LiveStatus;
  error?: string | null;
  updatedAt?: number | null;
  onRefresh?: () => void;
  loading?: boolean;
}) {
  return (
    <div className="flex items-center gap-2 text-[11px]">
      {status === "idle" ? <Badge tone="neutral">未查询</Badge> : status === "stale" ? (
        <Badge tone="gold" title={error ?? undefined}>刷新失败 · {updatedAt ? `上次成功 ${fmtDateTime(updatedAt)}` : "显示旧数据"}</Badge>
      ) : status === "restricted" ? <Badge tone="gold">权限受限</Badge> : status === "live" ? (
        <Badge tone="down" className="gap-1.5" title="真实接口返回">
          <span className="relative flex h-1.5 w-1.5">
            <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-down opacity-60" />
            <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-down" />
          </span>
          {loading ? "正在刷新" : "已获取"} {updatedAt ? `· ${fmtDateTime(updatedAt)}` : ""}
        </Badge>
      ) : status === "error" ? (
        <Badge tone="gold" className="gap-1" title={error ?? undefined}>
          <WifiOff size={11} /> 接口不可用
        </Badge>
      ) : (
        <Badge tone="neutral">努力加载中....</Badge>
      )}
      {onRefresh && (
        <button
          onClick={onRefresh}
          disabled={loading}
          className="flex h-6 w-6 items-center justify-center rounded-md border border-line text-mute transition-colors hover:border-accent/40 hover:text-accent disabled:opacity-50"
          title="刷新"
        >
          {loading ? <Loader2 size={12} className="animate-spin" /> : <RefreshCw size={12} />}
        </button>
      )}
    </div>
  );
}


/** 真实数据守卫：仅在真实接口成功返回当前参数数据时展示 children，其余状态展示明确的加载或原因说明，不用演示数据冒充。 */
export function LiveGate<T>({
  state,
  children,
  emptyCheck,
  emptyTitle = "当前条件下暂无记录",
  emptyHint,
  height = 160,
}: {
  state: LiveState<T>;
  children: (data: T) => React.ReactNode;
  emptyCheck?: (data: T) => boolean;
  emptyTitle?: string;
  emptyHint?: string;
  height?: number;
}) {
  if (state.status === "stale") {
    return <><div role="status" className="mb-3 rounded-lg bg-gold/10 p-2 text-xs text-gold">刷新失败，显示上次成功获取的数据（{state.updatedAt ? fmtDateTime(state.updatedAt) : "时间未知"}） · {state.error} <button className="underline" onClick={state.refresh} disabled={state.loading}>重试</button></div>{!emptyCheck?.(state.data) && children(state.data)}</>;
  }
  if (state.status === "live" && state.fresh) {
    if (emptyCheck && emptyCheck(state.data)) {
      return (
        <div className="flex flex-col items-center justify-center gap-2 py-10 text-center" style={{ minHeight: height / 2 }}>
          <div className="text-[13px] text-mute">{emptyTitle}</div>
          {emptyHint && <div className="max-w-md text-[11.5px] leading-relaxed text-faint">{emptyHint}</div>}
          {state.refresh && (
            <button onClick={state.refresh} className="mt-1 flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-[11px] text-mute hover:border-accent/40 hover:text-accent">
              <RefreshCw size={11} /> 刷新
            </button>
          )}
        </div>
      );
    }
    return <>{children(state.data)}</>;
  }

  if (state.error && !state.loading) {
    const restricted = state.status === "restricted";
    return (
      <div
        className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line/80 bg-white/[0.015] px-4 py-6 text-center"
        style={{ minHeight: height }}
      >
        {restricted ? <Lock size={20} className="text-gold" /> : <AlertCircle size={20} className="text-mute" />}
        <div className="text-[13px] font-medium text-white/85">{restricted ? "接口权限受限" : "真实接口暂未返回数据"}</div>
        <div className="max-w-md text-[11.5px] leading-relaxed text-faint">{state.error}</div>
        {!restricted && state.refresh && (
          <button
            onClick={state.refresh}
            disabled={state.loading}
            className="mt-1 flex items-center gap-1.5 rounded-lg border border-line px-3 py-1.5 text-[11.5px] text-mute transition-colors hover:border-accent/40 hover:text-accent"
          >
            <RefreshCw size={12} /> 重试
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center justify-center gap-2.5 text-[12px] text-faint" style={{ minHeight: height }}>
      <Loader2 size={20} className="animate-spin text-accent/80" />
      <span>努力加载中....</span>
    </div>
  );
}

export function ChangeText({
  value,
  className,
  arrow = true,
  digits = 2,
}: {
  value: unknown;
  className?: string;
  arrow?: boolean;
  digits?: number;
}) {
  const t = trendOf(value);
  const Icon = t === "up" ? ArrowUpRight : t === "down" ? ArrowDownRight : Minus;
  return (
    <span className={cn("tnum inline-flex items-center gap-0.5", t === "up" ? "text-up" : t === "down" ? "text-down" : "text-flat", className)}>
      {arrow && <Icon size={13} strokeWidth={2.2} />}
      {fmtPct(value, digits)}
    </span>
  );
}

export function Stat({
  label,
  value,
  sub,
  icon: Icon,
  tone,
  className,
}: {
  label: string;
  value: React.ReactNode;
  sub?: React.ReactNode;
  icon?: LucideIcon;
  tone?: Trend;
  className?: string;
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="flex items-center gap-1.5 text-[11px] text-faint">
        {Icon && <Icon size={12} className="text-mute" />}
        <span className="truncate">{label}</span>
      </div>
      <div
        className={cn(
          "tnum mt-1 truncate text-lg font-semibold tracking-tight",
          tone === "up" ? "text-up" : tone === "down" ? "text-down" : "text-white/90",
        )}
      >
        {value}
      </div>
      {sub && <div className="mt-0.5 truncate text-[11px] text-mute">{sub}</div>}
    </div>
  );
}

export function Tabs({
  tabs,
  active,
  onChange,
  className,
  size = "md",
}: {
  tabs: { key: string; label: React.ReactNode; count?: number }[];
  active: string;
  onChange: (k: string) => void;
  className?: string;
  size?: "sm" | "md";
}) {
  return (
    <div className={cn("no-scrollbar flex items-center gap-1 overflow-x-auto rounded-xl border border-line bg-ink-900/60 p-1", className)}>
      {tabs.map((t) => (
        <button
          key={t.key}
          onClick={() => onChange(t.key)}
          className={cn(
            "flex shrink-0 items-center gap-1.5 rounded-lg font-medium transition-all",
            size === "sm" ? "px-2.5 py-1 text-[12px]" : "px-3.5 py-1.5 text-[13px]",
            active === t.key ? "bg-accent/15 text-accent shadow-[0_0_0_1px_rgba(34,211,238,0.25)_inset]" : "text-mute hover:bg-white/5 hover:text-white/80",
          )}
        >
          {t.label}
          {typeof t.count === "number" && (
            <span className={cn("tnum rounded px-1 text-[10px]", active === t.key ? "bg-accent/20 text-accent" : "bg-white/5 text-faint")}>
              {t.count}
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)}><div className="skeleton-shine absolute inset-0" /></div>;
}

export function Empty({ title = "暂无数据", hint, icon: Icon }: { title?: string; hint?: string; icon?: LucideIcon }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-line bg-white/[0.02] text-faint">
        {Icon && <Icon size={18} />}
      </div>
      <div className="text-[13px] font-medium text-mute">{title}</div>
      {hint && <div className="max-w-xs text-[11px] leading-relaxed text-faint">{hint}</div>}
    </div>
  );
}

export function KV({ k, v, className }: { k: React.ReactNode; v: React.ReactNode; className?: string }) {
  return (
    <div className={cn("flex items-center justify-between gap-3 py-1.5 text-[12px]", className)}>
      <span className="text-faint">{k}</span>
      <span className="tnum text-right text-white/85">{v}</span>
    </div>
  );
}

export function JsonView({ data, className }: { data: unknown; className?: string }) {
  const [open, setOpen] = React.useState(false);
  const text = React.useMemo(() => {
    try {
      return JSON.stringify(data, null, 2);
    } catch {
      return String(data);
    }
  }, [data]);
  return (
    <div className={cn("overflow-hidden rounded-xl border border-line bg-ink-950/70", className)}>
      <button onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between px-3 py-2 text-left text-[11px] text-mute transition-colors hover:text-accent">
        <span className="font-mono">JSON</span>
        <span>{open ? "收起" : "展开"}</span>
      </button>
      {open && <pre className="max-h-80 overflow-auto border-t border-line p-3 font-mono text-[10.5px] leading-relaxed text-accent/80">{text}</pre>}
    </div>
  );
}

export function Sparkline({
  data,
  width = 96,
  height = 30,
  positive,
  className,
}: {
  data: number[];
  width?: number;
  height?: number;
  positive?: boolean;
  className?: string;
}) {
  const id = React.useId();
  if (!data.length) return null;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => `${(i / Math.max(1, data.length - 1)) * width},${height - 2 - ((v - min) / span) * (height - 4)}`);
  const up = positive ?? data[data.length - 1] >= data[0];
  const color = up ? "var(--color-up)" : "var(--color-down)";
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={className}>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.28" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <polygon points={`0,${height} ${pts.join(" ")} ${width},${height}`} fill={`url(#${id})`} />
      <polyline points={pts.join(" ")} fill="none" stroke={color} strokeWidth="1.4" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

export function ProgressBar({ value, max = 100, tone = "accent", className }: { value: number; max?: number; tone?: "accent" | "up" | "down" | "gold"; className?: string }) {
  const pct = Math.max(0, Math.min(100, (value / (max || 1)) * 100));
  const color = tone === "up" ? "bg-up" : tone === "down" ? "bg-down" : tone === "gold" ? "bg-gold" : "bg-gradient-to-r from-accent to-accent-2";
  return (
    <div className={cn("h-1.5 w-full overflow-hidden rounded-full bg-white/5", className)}>
      <div className={cn("h-full rounded-full transition-all duration-700", color)} style={{ width: `${pct}%` }} />
    </div>
  );
}

export function RefreshButton({ onClick, loading }: { onClick: () => void; loading?: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={loading}
      className="flex items-center gap-1.5 rounded-lg border border-line bg-white/[0.02] px-3 py-1.5 text-[12px] text-mute transition-all hover:border-accent/40 hover:text-accent disabled:opacity-50"
    >
      <RefreshCw size={12} className={loading ? "animate-spin" : ""} />
      刷新
    </button>
  );
}

export function CardTitle({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="mb-3 flex items-center justify-between">
      <h3 className="text-[13px] font-semibold text-white/85">{children}</h3>
      {right}
    </div>
  );
}
