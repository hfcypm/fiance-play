"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { BarChart3, ChevronRight, ArrowLeft, Activity } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtMoney, fmtPct, fmtPrice, fmtVolume } from "@/lib/format";
import { Card, SectionHeader, SourceBadge, KV, ProgressBar } from "@/components/ui";
import { CandleChart, LineChart } from "@/components/charts";
import { QuoteTable } from "@/components/tables";
import { useIndexDetail } from "@/lib/queries";

export default function IndexDetailPage() {
  const params = useParams<{ code: string }>();
  const code = decodeURIComponent(params.code ?? "").toUpperCase();
  const { quote, kline, constituents, flow } = useIndexDetail(code);
  const q = quote.data ?? null;
  const up = (q?.changePct ?? 0) >= 0;

  return (
    <div className="animate-fade-up space-y-5">
      <div className="flex items-center gap-1.5 text-[11.5px] text-faint">
        <Link href="/indices" className="flex items-center gap-1 hover:text-accent"><ArrowLeft size={12} /> 指数与板块</Link>
        <ChevronRight size={11} />
        <span className="text-white/85">{q?.name ?? code}</span>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-[22px] font-bold tracking-tight text-white">{q?.name ?? code}</h1>
              <div className="tnum mt-1 text-[11.5px] text-faint">{code} · 指数</div>
            </div>
            <SourceBadge status={quote.status} error={quote.error} onRefresh={quote.refresh} loading={quote.loading} />
          </div>
          <div className="mt-3 flex flex-wrap items-end gap-3">
            <div className="tnum text-[38px] font-bold leading-none text-white">{q ? fmtPrice(q.last) : "--"}</div>
            <div className={cn("tnum pb-1 text-[15px] font-semibold", up ? "text-up" : "text-down")}>
              {q ? `${q.change > 0 ? "+" : ""}${fmtPrice(q.change)} · ${fmtPct(q.changePct)}` : "--"}
            </div>
          </div>
          <div className="mt-4 grid grid-cols-4 gap-2 border-t border-line/70 pt-3 text-[11px] sm:grid-cols-6">
            {[
              { l: "今开", v: q?.open },
              { l: "最高", v: q?.high },
              { l: "最低", v: q?.low },
              { l: "成交量", v: q?.volume },
              { l: "成交额", v: q?.amount },
              { l: "振幅", v: q?.amplitude },
            ].map((x) => (
              <div key={x.l}>
                <div className="text-faint">{x.l}</div>
                <div className="tnum mt-0.5 truncate text-white/85">
                  {x.l === "成交量" ? (q?.volume ? fmtVolume(q.volume) : "--") : x.l === "成交额" ? (q?.amount ? fmtMoney(q.amount) : "--") : x.l === "振幅" ? (q?.amplitude ? `${q.amplitude.toFixed(2)}%` : "--") : q ? fmtPrice(x.v ?? 0) : "--"}
                </div>
              </div>
            ))}
          </div>
        </Card>
        <div className="grid grid-cols-1 gap-3">
          <Card className="p-4">
            <SectionHeader title="指数摘要" icon={BarChart3} />
            <KV k="最新" v={q ? fmtPrice(q.last) : "--"} />
            <KV k="涨跌额" v={q ? (q.change > 0 ? "+" : "") + fmtPrice(q.change) : "--"} />
            <KV k="涨跌幅" v={q ? fmtPct(q.changePct) : "--"} />
            <KV k="市盈率 (TTM)" v={q?.pe == null ? "--" : q.pe.toFixed(2)} />
            <KV k="市净率" v={q?.pb == null ? "--" : q.pb.toFixed(2)} />
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-[10.5px] text-faint"><span>区间</span></div>
              <ProgressBar value={q ? ((q.last - q.low) / (q.high - q.low || 1)) * 100 : 0} tone="accent" />
              <div className="mt-1 flex justify-between text-[9.5px] text-faint"><span>{q ? fmtPrice(q.low) : "--"}</span><span>{q ? fmtPrice(q.high) : "--"}</span></div>
            </div>
          </Card>
          <Card className="p-4">
            <SectionHeader title="指数资金" icon={Activity} />
            <LineChart
              series={[{ name: "主力净流入", color: "#22d3ee", data: flow.data.map((f) => ({ time: f.time, value: f.main })), fill: true }]}
              height={170}
              yFmt={(v) => (Math.abs(v) >= 1e8 ? `${(v / 1e8).toFixed(1)}亿` : `${(v / 1e4).toFixed(0)}万`)}
              showLegend={false}
            />
          </Card>
        </div>
      </div>

      <Card className="p-4">
        <SectionHeader title="指数走势" subtitle="日 K" icon={BarChart3} extra={<SourceBadge status={kline.status} error={kline.error} onRefresh={kline.refresh} loading={kline.loading} />} />
        <CandleChart candles={kline.data} height={360} showVolume={false} />
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <span className="text-[14px] font-semibold text-white/90">成分股</span>
          <SourceBadge status={constituents.status} error={constituents.error} onRefresh={constituents.refresh} loading={constituents.loading} />
        </div>
        <QuoteTable quotes={constituents.data} showStar={false} defaultSort="marketCap" />
      </Card>
    </div>
  );
}
