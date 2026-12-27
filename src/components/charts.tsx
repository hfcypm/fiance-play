"use client";

import React from "react";
import type { Candle } from "@/lib/types";
import { cn } from "@/lib/cn";
import { fmtPrice, fmtVolume } from "@/lib/format";

/* ---------------- hooks / helpers ---------------- */

function useWidth(ref: React.RefObject<HTMLElement | null>) {
  const [w, setW] = React.useState(0);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setW(Math.floor(el.getBoundingClientRect().width));
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

function niceTicks(min: number, max: number, count = 5): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max) || min === max) return [min || 0];
  const span = max - min;
  const rawStep = span / count;
  const mag = Math.pow(10, Math.floor(Math.log10(rawStep)));
  const norm = rawStep / mag;
  const step = (norm >= 5 ? 10 : norm >= 2 ? 5 : norm >= 1 ? 2 : 1) * mag;
  const ticks: number[] = [];
  for (let v = Math.ceil(min / step) * step; v <= max; v += step) ticks.push(Number(v.toFixed(6)));
  return ticks;
}

const UP = "#f43f5e";
const DOWN = "#10b981";
const FLAT = "#94a3b8";

function axisLabel(t: number, withYear = false): string {
  const d = new Date(t + 8 * 3600_000);
  const m = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const y = d.getUTCFullYear();
  return withYear ? `${y}-${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}` : `${String(m).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/* ---------------- 纯 SVG K线图（含成交量、十字光标、极值刻度） ---------------- */

export function CandleChart({
  candles,
  height = 360,
  showVolume = true,
  className,
}: {
  candles: Candle[];
  height?: number;
  showVolume?: boolean;
  className?: string;
}) {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const w = useWidth(ref);
  const [hover, setHover] = React.useState<number | null>(null);

  const data = React.useMemo(
    () =>
      candles
        .filter((c) => Number.isFinite(c.high) && Number.isFinite(c.low) && Number.isFinite(c.close) && Number.isFinite(c.open))
        .sort((a, b) => a.time - b.time),
    [candles],
  );

  const H = height;
  const padL = 8;
  const padR = 64;
  const padT = 14;
  const padB = 24;
  const volH = showVolume ? Math.round(H * 0.18) : 0;
  const gap = showVolume ? 12 : 0;
  const plotH = H - padT - padB - volH - gap;

  if (!data.length || !w) {
    return <div ref={ref} className={cn("w-full", className)} style={{ height }} />;
  }

  const minP = Math.min(...data.map((c) => c.low));
  const maxP = Math.max(...data.map((c) => c.high));
  const span = maxP - minP || maxP * 0.02 || 1;
  const lo = minP - span * 0.06;
  const hi = maxP + span * 0.06;

  const plotW = Math.max(10, w - padL - padR);
  const step = plotW / data.length;
  const candleW = Math.max(2.2, Math.min(26, step * 0.62));
  const x = (i: number) => padL + step * i + step / 2;
  const y = (p: number) => padT + ((hi - p) / (hi - lo)) * plotH;
  const yToPrice = (yy: number) => hi - ((yy - padT) / plotH) * (hi - lo);

  const maxVol = Math.max(...data.map((c) => c.volume), 1);
  const volTop = padT + plotH + gap;
  const yVol = (v: number) => volTop + volH - (v / maxVol) * volH;

  const ticks = niceTicks(minP, maxP, 5);
  const timeTicks = [0, 1, 2, 3, 4].map((i) => Math.floor((i * (data.length - 1)) / 4));

  const last = data[data.length - 1];
  const lastUp = last.close >= last.open;

  const onMove = (e: React.MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const px = e.clientX - rect.left;
    const rel = (px - padL) / plotW;
    const idx = Math.round(rel * data.length - 0.5);
    setHover(Math.max(0, Math.min(data.length - 1, idx)));
  };
  const onLeave = () => setHover(null);

  const hovered = hover != null ? data[hover] : null;
  const pct = hovered ? ((hovered.close - hovered.open) / (hovered.open || 1)) * 100 : 0;

  return (
    <div
      ref={ref}
      className={cn("relative w-full cursor-crosshair select-none", className)}
      style={{ height }}
      onMouseMove={onMove}
      onMouseLeave={onLeave}
    >
      <svg width={w} height={H} className="block">
        {/* 网格 */}
        {ticks.map((t, i) => (
          <g key={i}>
            <line x1={padL} x2={w - padR} y1={y(t)} y2={y(t)} stroke="var(--chart-grid)" strokeWidth="1" />
            <text x={w - padR + 8} y={y(t) + 3.5} fontSize="10" fill="var(--chart-axis)" fontFamily="ui-monospace, Menlo, monospace">
              {fmtPrice(t)}
            </text>
          </g>
        ))}
        {/* 时间轴 */}
        {timeTicks.map((i, k) => (
          <text key={k} x={x(i)} y={H - 7} fontSize="9.5" fill="var(--chart-axis)" textAnchor="middle" fontFamily="ui-monospace, Menlo, monospace">
            {axisLabel(data[i].time, data.length > 120)}
          </text>
        ))}
        {/* 成交量 */}
        {showVolume &&
          data.map((c, i) => {
            const col = c.close >= c.open ? UP : DOWN;
            return <rect key={i} x={x(i) - candleW / 2} y={yVol(c.volume)} width={candleW} height={Math.max(1, volTop + volH - yVol(c.volume))} fill={col} opacity="0.35" rx="0.5" />;
          })}
        {/* 当前价线 */}
        <line x1={padL} x2={w - padR} y1={y(last.close)} y2={y(last.close)} stroke={lastUp ? UP : DOWN} strokeWidth="1" strokeDasharray="4 4" opacity="0.55" />
        <rect x={w - padR + 2} y={y(last.close) - 9} width={padR - 4} height="18" rx="5" fill={lastUp ? UP : DOWN} />
        <text x={w - padR + 2 + (padR - 4) / 2} y={y(last.close) + 3.5} fontSize="10" fontWeight="600" fill="#04060b" textAnchor="middle" fontFamily="ui-monospace, Menlo, monospace">
          {fmtPrice(last.close)}
        </text>
        {/* 蜡烛 */}
        {data.map((c, i) => {
          const up = c.close >= c.open;
          const col = up ? UP : DOWN;
          const bodyY = y(Math.max(c.open, c.close));
          const bodyH = Math.max(1, Math.abs(y(c.open) - y(c.close)));
          return (
            <g key={i} opacity={hover != null && hover !== i ? 0.55 : 1}>
              <line x1={x(i)} x2={x(i)} y1={y(c.high)} y2={y(c.low)} stroke={col} strokeWidth="1.4" />
              <rect x={x(i) - candleW / 2} y={bodyY} width={candleW} height={bodyH} fill={up ? col : col} stroke={col} strokeWidth="1" rx="0.8" />
            </g>
          );
        })}
        {/* 十字光标 */}
        {hovered && hover != null && (
          <g pointerEvents="none">
            <line x1={x(hover)} x2={x(hover)} y1={padT} y2={showVolume ? volTop + volH : padT + plotH} stroke="var(--color-accent)" strokeOpacity="0.4" strokeWidth="1" strokeDasharray="3 3" />
            <line x1={padL} x2={w - padR} y1={y(hovered.close)} y2={y(hovered.close)} stroke="var(--color-accent)" strokeOpacity="0.25" strokeWidth="1" strokeDasharray="3 3" />
            <circle cx={x(hover)} cy={y(hovered.close)} r="3.2" fill={hovered.close >= hovered.open ? UP : DOWN} stroke="var(--chart-point-ring)" strokeWidth="1.5" />
          </g>
        )}
      </svg>
      {/* 提示框 */}
      {hovered && hover != null && (
        <div
          className="pointer-events-none absolute top-2 z-10 rounded-xl border border-line bg-ink-850/95 px-3 py-2 text-[11px] shadow-card backdrop-blur"
          style={{ left: `${Math.min(Math.max(4, x(hover) - 110), w - 230)}px`, minWidth: 208 }}
        >
          <div className="tnum mb-1 text-[10.5px] text-faint">{axisLabel(hovered.time, true)}</div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-0.5">
            <span className="text-faint">开盘 <span className="tnum text-white/85">{fmtPrice(hovered.open)}</span></span>
            <span className="text-faint">收盘 <span className={cn("tnum", hovered.close >= hovered.open ? "text-up" : "text-down")}>{fmtPrice(hovered.close)}</span></span>
            <span className="text-faint">最高 <span className="tnum text-up">{fmtPrice(hovered.high)}</span></span>
            <span className="text-faint">最低 <span className="tnum text-down">{fmtPrice(hovered.low)}</span></span>
          </div>
          <div className="mt-1 flex items-center justify-between border-t border-line/60 pt-1">
            <span className={cn("tnum", pct >= 0 ? "text-up" : "text-down")}>{pct >= 0 ? "+" : ""}{pct.toFixed(2)}%</span>
            <span className="tnum text-mute">成交量 {fmtVolume(hovered.volume)}</span>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- 多序列折线图 ---------------- */

export interface LineSeries {
  name: string;
  color: string;
  data: { time: number; value: number }[];
  fill?: boolean;
  dashed?: boolean;
  width?: number;
}

export function LineChart({
  series,
  height = 260,
  className,
  yFmt = (v: number) => v.toFixed(2),
  xFmt = (t: number) => axisLabel(t),
  showLegend = true,
}: {
  series: LineSeries[];
  height?: number;
  className?: string;
  yFmt?: (v: number) => string;
  xFmt?: (t: number) => string;
  showLegend?: boolean;
}) {
  const ref = React.useRef<HTMLDivElement | null>(null);
  const w = useWidth(ref);
  const [hover, setHover] = React.useState<{ x: number; idx: number } | null>(null);

  const padL = 4;
  const padR = 56;
  const padT = 12;
  const padB = 22;

  const all = series.flatMap((s) => s.data.map((d) => d.value));
  const times = series.flatMap((s) => s.data.map((d) => d.time));
  const H = height;

  if (!all.length || !times.length || !w) {
    return <div ref={ref} className={cn("w-full", className)} style={{ height: H }} />;
  }

  const minV = Math.min(...all);
  const maxV = Math.max(...all);
  const span = maxV - minV || 1;
  const minT = Math.min(...times);
  const maxT = Math.max(...times);
  const tSpan = maxT - minT || 1;

  const plotW = Math.max(10, w - padL - padR);
  const plotH = Math.max(10, H - padT - padB);

  const x = (t: number) => padL + ((t - minT) / tSpan) * plotW;
  const y = (v: number) => padT + (1 - (v - minV) / span) * plotH;

  const path = (data: { time: number; value: number }[]) =>
    data.map((d, i) => `${i === 0 ? "M" : "L"}${x(d.time).toFixed(2)},${y(d.value).toFixed(2)}`).join(" ");
  const areaPath = (data: { time: number; value: number }[]) =>
    `${path(data)} L${x(data[data.length - 1].time).toFixed(2)},${H - padB} L${x(data[0].time).toFixed(2)},${H - padB} Z`;

  const ticks = [0, 0.25, 0.5, 0.75, 1].map((p) => minV + p * span);

  const onMove = (e: React.MouseEvent) => {
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const px = e.clientX - rect.left;
    const t = minT + ((px - padL) / plotW) * tSpan;
    const s0 = series[0];
    if (!s0) return;
    let best = 0;
    let bd = Infinity;
    s0.data.forEach((d, i) => {
      const dist = Math.abs(d.time - t);
      if (dist < bd) {
        bd = dist;
        best = i;
      }
    });
    setHover({ x: x(s0.data[best].time), idx: best });
  };

  return (
    <div ref={ref} className={cn("relative w-full", className)} style={{ height: H }}>
      {showLegend && (
        <div className="mb-1 flex flex-wrap items-center gap-3 px-1">
          {series.map((s) => (
            <span key={s.name} className="flex items-center gap-1.5 text-[11px] text-mute">
              <span className="h-1.5 w-3 rounded-full" style={{ background: s.color }} />
              {s.name}
            </span>
          ))}
        </div>
      )}
      <svg width={w} height={Math.max(0, H - (showLegend ? 22 : 0))} className="block" onMouseMove={onMove} onMouseLeave={() => setHover(null)}>
        <defs>
          {series.map((s, i) => (
            <linearGradient key={i} id={`lg-${i}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={s.color} stopOpacity="0.22" />
              <stop offset="100%" stopColor={s.color} stopOpacity="0" />
            </linearGradient>
          ))}
        </defs>
        {ticks.map((v, i) => (
          <g key={i}>
            <line x1={padL} x2={w - padR} y1={y(v)} y2={y(v)} stroke="var(--chart-grid)" strokeWidth="1" />
            <text x={w - padR + 6} y={y(v) + 3} fontSize="9" fill="var(--chart-axis)" fontFamily="ui-monospace, Menlo, monospace">
              {yFmt(v)}
            </text>
          </g>
        ))}
        {[0, 0.5, 1].map((p, i) => {
          const t = minT + p * tSpan;
          return (
            <text key={i} x={x(t)} y={H - (showLegend ? 22 : 0) - 5} fontSize="9" fill="var(--chart-axis)" textAnchor="middle" fontFamily="ui-monospace, Menlo, monospace">
              {xFmt(t)}
            </text>
          );
        })}
        {series.map((s, i) => (
          <g key={i}>
            {s.fill && <path d={areaPath(s.data)} fill={`url(#lg-${i})`} />}
            <path d={path(s.data)} fill="none" stroke={s.color} strokeWidth={s.width ?? 1.8} strokeDasharray={s.dashed ? "4 3" : undefined} strokeLinejoin="round" />
          </g>
        ))}
        {hover && (
          <g>
            <line x1={hover.x} x2={hover.x} y1={padT} y2={H - (showLegend ? 22 : 0) - padB} stroke="var(--color-accent)" strokeOpacity="0.35" strokeWidth="1" />
            {series.map((s, i) => {
              const d = s.data[hover.idx];
              if (!d) return null;
              return <circle key={i} cx={x(d.time)} cy={y(d.value)} r="3" fill={s.color} stroke="var(--chart-point-ring)" strokeWidth="1.5" />;
            })}
          </g>
        )}
      </svg>
      {hover && (
        <div
          className="pointer-events-none absolute z-10 rounded-lg border border-line bg-ink-850/95 px-2.5 py-1.5 text-[10.5px] shadow-card backdrop-blur"
          style={{ left: `${(hover.x / w) * 100}%`, top: showLegend ? 28 : 2, transform: `translateX(${hover.x / w > 0.7 ? "-110%" : "10%"})` }}
        >
          <div className="tnum mb-1 text-faint">{xFmt(series[0].data[hover.idx]?.time ?? 0)}</div>
          {series.map((s, i) => (
            <div key={i} className="flex items-center gap-1.5 whitespace-nowrap">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: s.color }} />
              <span className="text-mute">{s.name}</span>
              <span className="tnum text-white/90">{yFmt(s.data[hover.idx]?.value ?? 0)}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ---------------- 环形图 ---------------- */

export function Donut({
  items,
  size = 168,
  thickness = 20,
  centerLabel,
  centerValue,
  valueFmt,
}: {
  items: { name: string; value: number; color?: string }[];
  size?: number;
  thickness?: number;
  centerLabel?: string;
  centerValue?: string;
  /** 图例数值格式化；默认按百分比展示（调用方传入 0~100 的占比值时） */
  valueFmt?: (value: number, pct: number) => string;
}) {
  const total = items.reduce((a, b) => a + Math.abs(b.value), 0) || 1;
  const r = (size - thickness) / 2;
  const c = 2 * Math.PI * r;
  const offsets = [0];
  for (const item of items) offsets.push(offsets[offsets.length - 1] + Math.abs(item.value) / total);
  const palette = ["#22d3ee", "#818cf8", "#f5a623", "#f43f5e", "#10b981", "#a78bfa", "#38bdf8", "#fb7185"];
  return (
    <div className="flex flex-wrap items-center justify-center gap-4">
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="shrink-0 -rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--chart-donut-track)" strokeWidth={thickness} />
        {items.map((it, i) => {
          const frac = Math.abs(it.value) / total;
          const dash = frac * c;
          const offset = -offsets[i] * c;
          return (
            <circle
              key={i}
              cx={size / 2}
              cy={size / 2}
              r={r}
              fill="none"
              stroke={it.color ?? palette[i % palette.length]}
              strokeWidth={thickness}
              strokeDasharray={`${dash} ${c - dash}`}
              strokeDashoffset={offset}
              strokeLinecap="butt"
              className="transition-all duration-700"
            />
          );
        })}
        <g className="rotate-90" style={{ transformOrigin: "center" }}>
          <text x="50%" y="47%" textAnchor="middle" fontSize="17" fontWeight="600" fill="var(--chart-center)" className="tnum">
            {centerValue}
          </text>
          <text x="50%" y="58%" textAnchor="middle" fontSize="9" fill="var(--chart-center-sub)">
            {centerLabel}
          </text>
        </g>
      </svg>
      <div className="grid flex-1 grid-cols-1 gap-1.5">
        {items.slice(0, 8).map((it, i) => (
          <div key={i} className="flex items-center justify-between gap-2 text-[11px]">
            <span className="flex min-w-0 items-center gap-1.5 text-mute">
              <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: it.color ?? palette[i % palette.length] }} />
              <span className="truncate">{it.name}</span>
            </span>
            <span className="tnum shrink-0 text-white/85">{valueFmt ? valueFmt(it.value, (Math.abs(it.value) / total) * 100) : `${it.value.toFixed(1)}%`}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- 横向条形 ---------------- */

export function BarList({
  items,
  className,
  tone = "accent",
  fmt = (v: number) => `${v.toFixed(2)}%`,
}: {
  items: { name: string; value: number; hint?: string }[];
  className?: string;
  tone?: "accent" | "up" | "down" | "auto";
  fmt?: (v: number) => string;
}) {
  const max = Math.max(...items.map((i) => Math.abs(i.value)), 1e-9);
  return (
    <div className={cn("flex flex-col gap-2.5", className)}>
      {items.map((it, i) => {
        const t = tone === "auto" ? (it.value >= 0 ? "up" : "down") : tone;
        const color = t === "up" ? "bg-up" : t === "down" ? "bg-down" : "bg-gradient-to-r from-accent to-accent-2";
        return (
          <div key={i} className="group">
            <div className="mb-1 flex items-center justify-between text-[11.5px]">
              <span className="truncate text-mute group-hover:text-white/80">{it.name}</span>
              <span className={cn("tnum shrink-0", t === "up" ? "text-up" : t === "down" ? "text-down" : "text-white/85")}>
                {fmt(it.value)}
                {it.hint && <span className="ml-1.5 text-faint">{it.hint}</span>}
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/5">
              <div className={cn("h-full rounded-full transition-all duration-700", color)} style={{ width: `${(Math.abs(it.value) / max) * 100}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}

/* ---------------- 净值走势（区间涨跌幅） ---------------- */

export function NavChart({ data }: { data: { time: number; value: number }[]; base?: number }) {
  const normalized = React.useMemo(() => {
    if (!data.length) return [];
    const first = data[0].value || 1;
    return data.map((d) => ({ time: d.time, value: ((d.value - first) / first) * 100 }));
  }, [data]);
  return <LineChart series={[{ name: "区间涨跌幅", color: "#22d3ee", data: normalized, fill: true }]} height={200} yFmt={(v) => `${v > 0 ? "+" : ""}${v.toFixed(1)}%`} />;
}
