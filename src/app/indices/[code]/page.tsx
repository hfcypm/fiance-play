"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { BarChart3, ChevronRight, ArrowLeft, Activity, Layers, LineChart as LineChartIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtMoney, fmtPct, fmtPrice, fmtVolume } from "@/lib/format";
import { Card, SectionHeader, SourceBadge, KV, ProgressBar, LiveGate } from "@/components/ui";
import { CandleChart, LineChart } from "@/components/charts";
import { QuoteTable } from "@/components/tables";
import { useIndexDetail, useIndexConstituentQuotes, useStockNameLookup, useBatchKline } from "@/lib/queries";

const BENCH = "000001.SH";
const COMPARE_COLORS = ["#22d3ee", "#f43f5e", "#818cf8", "#f5a623"];

export default function IndexDetailPage() {
  const params = useParams<{ code: string }>();
  const code = decodeURIComponent(params.code ?? "").toUpperCase();
  const { quote, kline, constituentsRaw, flow } = useIndexDetail(code);
  const nameLookup = useStockNameLookup(code);
  const nameMap = React.useMemo(() => {
    const m: Record<string, string> = {};
    for (const c of constituentsRaw.data) m[c.thscode] = c.name;
    return m;
  }, [constituentsRaw.data]);
  const codes = React.useMemo(() => constituentsRaw.data.map((c) => c.thscode), [constituentsRaw.data]);
  const constQuotes = useIndexConstituentQuotes(constQuotesEnabled(constituentsRaw.fresh, codes) ? codes : [], nameMap);
  const benchCodes = React.useMemo(() => (code === BENCH ? [code] : [code, BENCH]), [code]);
  const compare = useBatchKline(benchCodes, "index");

  const q = quote.fresh ? quote.data : null;
  const name = nameLookup.data || q?.name || code;
  const up = (q?.changePct ?? 0) >= 0;

  const compareSeries = Object.entries(compare.data).map(([k, arr], idx) => ({
    name: k === code ? name : k === BENCH ? "上证指数" : k,
    color: COMPARE_COLORS[idx % COMPARE_COLORS.length],
    data: arr,
    width: k === code ? 2 : 1.4,
  }));

  return (
    <div className="animate-fade-up space-y-5">
      <div className="flex items-center gap-1.5 text-[11.5px] text-faint">
        <Link href="/indices" className="flex items-center gap-1 hover:text-accent"><ArrowLeft size={12} /> 指数与板块</Link>
        <ChevronRight size={11} />
        <span className="text-white/85">{name}</span>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h1 className="text-[22px] font-bold tracking-tight text-white">{name}</h1>
              <div className="tnum mt-1 text-[11.5px] text-faint">{code} · 指数</div>
            </div>
            <SourceBadge status={quote.status} error={quote.error} updatedAt={quote.updatedAt} onRefresh={quote.refresh} loading={quote.loading} />
          </div>
          {q ? (
            <>
              <div className="mt-3 flex flex-wrap items-end gap-3">
                <div className="tnum text-[38px] font-bold leading-none text-white">{fmtPrice(q.last)}</div>
                <div className={cn("tnum pb-1 text-[15px] font-semibold", up ? "text-up" : "text-down")}>
                  {`${(q.change ?? 0) > 0 ? "+" : ""}${fmtPrice(q.change)} · ${fmtPct(q.changePct)}`}
                </div>
              </div>
              <div className="mt-4 grid grid-cols-4 gap-2 border-t border-line/70 pt-3 text-[11px] sm:grid-cols-6">
                {[
                  { l: "今开", v: q.open ? fmtPrice(q.open) : "--" },
                  { l: "最高", v: q.high ? fmtPrice(q.high) : "--" },
                  { l: "最低", v: q.low ? fmtPrice(q.low) : "--" },
                  { l: "成交量", v: q.volume != null ? fmtVolume(q.volume) : "--" },
                  { l: "成交额", v: q.amount != null ? fmtMoney(q.amount) : "--" },
                  { l: "振幅", v: q.amplitude ? `${q.amplitude.toFixed(2)}%` : "--" },
                ].map((x) => (
                  <div key={x.l}>
                    <div className="text-faint">{x.l}</div>
                    <div className="tnum mt-0.5 truncate text-white/85">{x.v}</div>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="py-8 text-[12.5px] text-faint">{quote.error ? quote.error : "努力加载中...."}</div>
          )}
        </Card>
        <div className="grid grid-cols-1 gap-3">
          <Card className="p-4">
            <SectionHeader title="指数摘要" icon={BarChart3} />
            <KV k="最新" v={q ? fmtPrice(q.last) : "--"} />
            <KV k="涨跌额" v={q ? ((q.change ?? 0) > 0 ? "+" : "") + fmtPrice(q.change) : "--"} />
            <KV k="涨跌幅" v={q ? fmtPct(q.changePct) : "--"} />
            <KV k="市盈率 (TTM)" v={q?.pe ? q.pe.toFixed(2) : "--"} />
            <KV k="市净率" v={q?.pb ? q.pb.toFixed(2) : "--"} />
            {q && q.last != null && q.high != null && q.low != null && q.high > q.low && (
              <div className="mt-3">
                <div className="mb-1 flex justify-between text-[10.5px] text-faint"><span>当日区间位置</span></div>
                <ProgressBar value={((q.last - q.low) / (q.high - q.low)) * 100} tone="accent" />
                <div className="mt-1 flex justify-between text-[9.5px] text-faint"><span>{fmtPrice(q.low)}</span><span>{fmtPrice(q.high)}</span></div>
              </div>
            )}
          </Card>
          <Card className="p-4">
            <SectionHeader title="指数资金流" subtitle="上游 AI 客户端专用数据" icon={Activity} />
            <LiveGate state={flow} height={160}>
              {(list) => (
                <LineChart
                  series={[{ name: "主力净流入", color: "#22d3ee", data: list.map((f) => ({ time: f.time, value: f.main })), fill: true }]}
                  height={160}
                  yFmt={(v) => (Math.abs(v) >= 1e8 ? `${(v / 1e8).toFixed(1)}亿` : `${(v / 1e4).toFixed(0)}万`)}
                  showLegend={false}
                />
              )}
            </LiveGate>
          </Card>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Card className="p-4">
          <SectionHeader title="指数走势" subtitle="近一年日 K 线" icon={BarChart3} extra={<SourceBadge status={kline.status} error={kline.error} updatedAt={kline.updatedAt} onRefresh={kline.refresh} loading={kline.loading} />} />
          <LiveGate state={kline} height={340}>
            {(candles) => <CandleChart candles={candles} height={340} showVolume />}
          </LiveGate>
        </Card>
        <Card className="p-4">
          <SectionHeader title="相对走势对比" subtitle="近半年归一化（起点 = 100）" icon={LineChartIcon} />
          <LiveGate state={compare} height={340} emptyCheck={(d) => Object.keys(d).length === 0}>
            {() => <LineChart series={compareSeries} height={340} yFmt={(v) => v.toFixed(1)} />}
          </LiveGate>
        </Card>
      </div>

      <Card className="overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Layers size={14} className="text-accent" />
            <span className="text-[14px] font-semibold text-white/90">成分股</span>
            <span className="tnum text-[11px] text-faint">{constituentsRaw.data.length} 只</span>
            {constQuotes.loading && <span className="text-[11px] text-faint">行情刷新中…</span>}
          </div>
          <SourceBadge status={constituentsRaw.status} error={constituentsRaw.error} updatedAt={constituentsRaw.updatedAt} onRefresh={constituentsRaw.refresh} loading={constituentsRaw.loading} />
        </div>
        <LiveGate state={constituentsRaw} emptyCheck={(d) => d.length === 0} height={220} emptyTitle="该指数暂未返回成分股列表" emptyHint="部分特色 / 统计类指数（如昨日成交前十）可能由指数编制规则动态计算，上游不直接提供成分股清单。">
          {() => (
            constQuotes.error && !constQuotes.data.length ? (
              <div className="p-8 text-center text-[12.5px] text-mute">{constQuotes.error}</div>
            ) : (
              <QuoteTable quotes={constQuotes.data} showStar={false} defaultSort="amount" rows={500} />
            )
          )}
        </LiveGate>
      </Card>
    </div>
  );
}

function constQuotesEnabled(fresh: boolean, codes: string[]) {
  return fresh && codes.length > 0;
}
