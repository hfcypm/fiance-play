"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ChevronRight, CandlestickChart, ArrowRight, Activity, Layers, Flag, CalendarDays } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtPct, fmtPrice, fmtNum, fmtDateTime } from "@/lib/format";
import { Card, SectionHeader, SourceBadge, KV, Badge } from "@/components/ui";
import { CandleChart, LineChart } from "@/components/charts";
import { useFuturesDetail, useFuturesKline, useFuturesIntraday, useFuturesBasis, useFuturesWarehouse, useFuturesCalendar } from "@/lib/queries";

const TABS = [
  { key: "kline", label: "行情", icon: CandlestickChart },
  { key: "intraday", label: "分时", icon: Activity },
  { key: "basis", label: "基差", icon: Layers },
  { key: "warehouse", label: "仓单", icon: Flag },
  { key: "calendar", label: "交割日历", icon: CalendarDays },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function FuturesDetailPage() {
  const params = useParams<{ code: string }>();
  const code = decodeURIComponent(params.code ?? "").toUpperCase();
  const [tab, setTab] = React.useState<TabKey>("kline");

  const detail = useFuturesDetail(code);
  const kline = useFuturesKline(code);
  const intraday = useFuturesIntraday(code);
  const basis = useFuturesBasis(code);
  const warehouse = useFuturesWarehouse(code);
  const calendar = useFuturesCalendar(code);

  const d = detail.data?.[0] ?? null;
  const up = (d?.changePct ?? 0) >= 0;

  return (
    <div className="animate-fade-up space-y-5">
      <div className="flex items-center gap-1.5 text-[11.5px] text-faint">
        <Link href="/futures" className="flex items-center gap-1 hover:text-accent"><ArrowLeft size={12} /> 期货</Link>
        <ChevronRight size={11} />
        <span className="text-white/85">{d?.name ?? code}</span>
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="text-[22px] font-bold tracking-tight text-white">{d?.name ?? code}</h1>
              <Badge tone="accent">{d?.variety ?? "品种"}</Badge>
            </div>
            <div className="tnum mt-1 text-[11.5px] text-faint">{code} · {d?.exchange ?? "—"} · 交割 {d?.expireDate ?? "—"}</div>
          </div>
          <SourceBadge status={detail.status} error={detail.error} onRefresh={detail.refresh} loading={detail.loading} />
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-4">
          <div className="tnum text-[36px] font-bold leading-none text-white">{d ? fmtPrice(d.last) : "--"}</div>
          <div className={cn("pb-1 text-[14px] font-semibold", up ? "text-up" : "text-down")}>{d ? fmtPct(d.changePct) : "--"}</div>
        </div>
        <div className="mt-4 grid grid-cols-3 gap-3 border-t border-line/70 pt-3">
          <div><div className="text-[10.5px] text-faint">持仓</div><div className="tnum mt-0.5 text-[15px] text-white/90">{d ? fmtNum(d.openInterest, 0) : "--"}</div></div>
          <div><div className="text-[10.5px] text-faint">成交量</div><div className="tnum mt-0.5 text-[15px] text-white/90">{d ? fmtNum(d.volume, 0) : "--"}</div></div>
          <div><div className="text-[10.5px] text-faint">交割月</div><div className="tnum mt-0.5 text-[15px] text-white/90">{d?.expireDate ?? "--"}</div></div>
        </div>
      </Card>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} className={cn("flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-[12.5px] font-medium transition-all", tab === t.key ? "border-accent/40 bg-accent/12 text-accent" : "border-line text-mute hover:border-line-strong hover:text-white/85")}>
            <t.icon size={13} /> {t.label}
          </button>
        ))}
      </div>

      {tab === "kline" && (
        <Card className="p-4">
          <SectionHeader title="K 线" subtitle="日 K" icon={CandlestickChart} extra={<SourceBadge status={kline.status} error={kline.error} onRefresh={kline.refresh} loading={kline.loading} />} />
          <CandleChart candles={kline.data} height={360} showVolume />
        </Card>
      )}

      {tab === "intraday" && (
        <Card className="p-5">
          <SectionHeader title="分时" subtitle="盘中行情" icon={Activity} extra={<SourceBadge status={intraday.status} error={intraday.error} onRefresh={intraday.refresh} loading={intraday.loading} />} />
          <LineChart
            series={[
              { name: "价格", color: "#22d3ee", data: intraday.data.map((p) => ({ time: p.time, value: p.price })), fill: true },
              { name: "均价", color: "#f5a623", data: intraday.data.map((p) => ({ time: p.time, value: p.avgPrice })), dashed: true },
            ]}
            height={260}
            yFmt={(v) => fmtPrice(v)}
          />
        </Card>
      )}

      {tab === "basis" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <SectionHeader title="基差" subtitle="期现基差" icon={Layers} />
            <div className="grid grid-cols-2 gap-2.5">
              {basis.data.slice(-4).map((b, i) => (
                <div key={i} className="rounded-xl border border-line bg-white/[0.02] p-3">
                  <div className="tnum text-[10px] text-faint">{fmtDateTime(b.time)}</div>
                  <div className="tnum mt-1 text-[16px] font-semibold text-white/90">{b.basis.toFixed(2)}</div>
                  <div className={cn("tnum text-[10.5px]", b.basisPct >= 0 ? "text-up" : "text-down")}>{fmtPct(b.basisPct)}</div>
                </div>
              ))}
            </div>
          </Card>
          <Card className="p-5">
            <SectionHeader title="走势" icon={Activity} />
            <LineChart series={[{ name: "基差", color: "#818cf8", data: basis.data.map((b) => ({ time: b.time, value: b.basis })), fill: true }]} height={200} yFmt={(v) => v.toFixed(1)} showLegend={false} />
          </Card>
        </div>
      )}

      {tab === "warehouse" && (
        <Card className="overflow-hidden p-0">
          <div className="border-b border-line px-5 py-3.5"><span className="text-[14px] font-semibold text-white/90">仓单历史</span></div>
          <div className="max-h-[380px] overflow-auto">
            {warehouse.data.slice(0, 24).map((r, i) => (
              <div key={i} className="flex items-center justify-between border-b border-line/50 px-5 py-2.5">
                <div>
                  <div className="tnum text-[12px] text-white/85">{r.date}</div>
                  <div className="text-[10px] text-faint">{r.name}</div>
                </div>
                <div className="text-right">
                  <div className="tnum text-[13px] text-white/90">{fmtNum(r.receipt, 0)}</div>
                  <div className={cn("tnum text-[10px]", r.change >= 0 ? "text-up" : "text-down")}>{r.change >= 0 ? "+" : ""}{fmtNum(r.change, 0)}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === "calendar" && (
        <Card className="p-5">
          <SectionHeader title="交割日历" subtitle="近 30 天" icon={CalendarDays} />
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {calendar.data.slice(0, 15).map((d, i) => (
              <div key={i} className={cn("rounded-xl border p-3", d.isTrading ? "border-line bg-white/[0.02]" : "border-line/50 bg-white/[0.01] opacity-60")}>
                <div className="tnum text-[12px] text-white/85">{d.date}</div>
                <div className="mt-1 text-[10.5px] text-faint">{d.isTrading ? d.session : "休市"}</div>
                {d.note && <div className="mt-1 text-[10px] text-gold">{d.note}</div>}
              </div>
            ))}
          </div>
        </Card>
      )}
    </div>
  );
}
