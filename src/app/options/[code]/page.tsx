"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ChevronRight, BarChart3, Zap } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtPct, fmtPrice, fmtTime } from "@/lib/format";
import { Card, SectionHeader, SourceBadge, Badge } from "@/components/ui";
import { CandleChart, LineChart } from "@/components/charts";
import { useOptionsContracts, useOptionsKline, useOptionsIntraday } from "@/lib/queries";

export default function OptionsDetailPage() {
  const params = useParams<{ code: string }>();
  const code = decodeURIComponent(params.code ?? "").toUpperCase();
  const contracts = useOptionsContracts();
  const kline = useOptionsKline(code);
  const ticks = useOptionsIntraday(code);
  const d = contracts.data.find((c) => c.thscode === code) ?? contracts.data[0] ?? null;
  const up = (d?.changePct ?? 0) >= 0;

  return (
    <div className="animate-fade-up space-y-5">
      <div className="flex items-center gap-1.5 text-[11.5px] text-faint">
        <Link href="/options" className="flex items-center gap-1 hover:text-accent"><ArrowLeft size={12} /> 期权</Link>
        <ChevronRight size={11} />
        <span className="text-white/85">{d?.name ?? code}</span>
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="truncate text-[22px] font-bold tracking-tight text-white">{d?.name ?? code}</h1>
              <Badge tone="accent">{d?.variety ?? "—"}</Badge>
            </div>
            <div className="tnum mt-1 text-[11.5px] text-faint">{code} · {d?.exchange ?? "—"} · 交割 {d?.expireDate ?? "—"}</div>
          </div>
          <SourceBadge status={kline.status} error={kline.error} onRefresh={kline.refresh} loading={kline.loading} />
        </div>
        <div className="mt-4 flex flex-wrap items-end gap-4">
          <div className="tnum text-[36px] font-bold leading-none text-white">{d ? fmtPrice(d.last) : "--"}</div>
          <div className={cn("pb-1 text-[14px] font-semibold", up ? "text-up" : "text-down")}>{d ? fmtPct(d.changePct) : "--"}</div>
        </div>
      </Card>

      <Card className="p-4">
        <SectionHeader title="K 线" subtitle="日 K" icon={BarChart3} />
        <CandleChart candles={kline.data} height={360} showVolume />
      </Card>

      <Card className="p-4">
        <SectionHeader title="分时" subtitle="实时价格走势" icon={Zap} extra={<SourceBadge status={ticks.status} error={ticks.error} onRefresh={ticks.refresh} loading={ticks.loading} />} />
        {ticks.data.length ? (
          <LineChart
            series={[{ name: "价格", color: "#22d3ee", data: ticks.data.map((t) => ({ time: t.time, value: t.price })), fill: true }]}
            height={260}
            yFmt={(v) => fmtPrice(v)}
            xFmt={(t) => fmtTime(t)}
          />
        ) : (
          <div className="py-10 text-center text-[12px] text-faint">分时数据暂不可用</div>
        )}
      </Card>
    </div>
  );
}
