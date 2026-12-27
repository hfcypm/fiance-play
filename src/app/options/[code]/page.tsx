"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ChevronRight, BarChart3, Zap, FileText, Clock } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtPct, fmtPrice, fmtNum } from "@/lib/format";
import { Card, SectionHeader, SourceBadge, Badge, KV, LiveGate } from "@/components/ui";
import { CandleChart, LineChart } from "@/components/charts";
import { useOptionsContractDetail, useOptionsKline, useOptionsIntraday, useOptionsSessionTimeline } from "@/lib/queries";

export default function OptionsDetailPage() {
  const params = useParams<{ code: string }>();
  const code = decodeURIComponent(params.code ?? "").toUpperCase();
  const detail = useOptionsContractDetail(code);
  const kline = useOptionsKline(code);
  const ticks = useOptionsIntraday(code);
  const timeline = useOptionsSessionTimeline(code);

  const d = detail.data;
  const candles = kline.status === "live" && kline.fresh ? kline.data : [];
  const lastC = candles[candles.length - 1];
  const prevC = candles[candles.length - 2];
  const lastTick = ticks.data[ticks.data.length - 1];
  const lastPrice = lastTick?.price || lastC?.close || 0;
  const prevClose = prevC?.close || lastPrice;
  const chg = lastPrice && prevClose ? lastPrice - prevClose : 0;
  const chgPct = prevClose ? (chg / prevClose) * 100 : 0;
  const up = chg >= 0;

  return (
    <div className="animate-fade-up space-y-5">
      <div className="flex items-center gap-1.5 text-[11.5px] text-faint">
        <Link href="/options" className="flex items-center gap-1 hover:text-accent"><ArrowLeft size={12} /> 期权</Link>
        <ChevronRight size={11} />
        <span className="text-white/85">{d?.name ?? code}</span>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-[22px] font-bold tracking-tight text-white">{d?.name ?? code}</h1>
                {d?.optionType && <Badge tone={d.optionType === "认购" ? "up" : "down"}>{d.optionType}</Badge>}
              </div>
              <div className="tnum mt-1 text-[11.5px] text-faint">{code} · {d?.exchange || "—"} · 到期日 {d?.expireDate || "—"}</div>
            </div>
            <SourceBadge status={detail.status} error={detail.error} updatedAt={detail.updatedAt} onRefresh={detail.refresh} loading={detail.loading} />
          </div>
          <div className="mt-4 flex flex-wrap items-end gap-4">
            <div className="tnum text-[36px] font-bold leading-none text-white">{lastPrice ? fmtPrice(lastPrice) : "--"}</div>
            <div className={cn("pb-1 text-[14px] font-semibold", up ? "text-up" : "text-down")}>{lastPrice ? `${chg > 0 ? "+" : ""}${fmtPrice(chg)} (${fmtPct(chgPct)})` : "--"}</div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3 border-t border-line/70 pt-3 text-[11px] text-faint">
            <div><div>行权价</div><div className="tnum mt-0.5 text-[15px] text-white/90">{d?.strikePrice != null ? fmtPrice(d.strikePrice) : "--"}</div></div>
            <div><div>日K成交量</div><div className="tnum mt-0.5 text-[15px] text-white/90">{lastC ? fmtNum(lastC.volume, 0) : "--"}</div></div>
            <div><div>最后交易日</div><div className="tnum mt-0.5 text-[15px] text-white/90">{d?.lastTradeDate || "--"}</div></div>
          </div>
        </Card>

        <div className="space-y-3">
          <Card className="p-4">
            <SectionHeader title="合约要素" icon={FileText} />
            <KV k="合约代码" v={code} />
            <KV k="品种代码" v={d?.variety || "--"} />
            <KV k="标的代码" v={d?.underlyingCode || "--"} />
            <KV k="行权价格" v={d?.strikePrice != null ? String(d.strikePrice) : "--"} />
            <KV k="上市日期" v={d?.listDate || "--"} />
            <KV k="合约乘数" v={d?.contractMultiplier != null ? String(d.contractMultiplier) : "--"} />
          </Card>
          <Card className="p-4">
            <SectionHeader title="交易时间轴" icon={Clock} />
            <LiveGate state={timeline} emptyCheck={(t) => !t.sessions.length} height={60}>
              {(t) => <div className="space-y-1.5 text-[12px]">{t.sessions.map((s, i) => <div key={i} className="flex justify-between"><span className="text-mute">{s.label}</span><span className="tnum text-white/85">{s.start} ~ {s.end}</span></div>)}</div>}
            </LiveGate>
          </Card>
        </div>
      </div>

      <Card className="p-4">
        <SectionHeader title="期权日 K" subtitle="prices/daily · time_period=day_1" icon={BarChart3} extra={<SourceBadge status={kline.status} error={kline.error} updatedAt={kline.updatedAt} onRefresh={kline.refresh} loading={kline.loading} />} />
        <LiveGate state={kline} emptyCheck={(c) => !c.length} height={320}>
          {(cs) => <CandleChart candles={cs} height={380} showVolume />}
        </LiveGate>
      </Card>

      <Card className="p-4">
        <SectionHeader title="分时走势" subtitle="prices/intraday" icon={Zap} extra={<SourceBadge status={ticks.status} error={ticks.error} updatedAt={ticks.updatedAt} onRefresh={ticks.refresh} loading={ticks.loading} />} />
        <LiveGate state={ticks} emptyCheck={(t) => !t.length} emptyTitle="当前暂无分时数据" emptyHint="非交易时段或当日尚未产生成交时接口返回空序列。" height={220}>
          {(list) => <LineChart series={[{ name: "价格", color: "#22d3ee", data: list.map((t) => ({ time: t.time, value: t.price })), fill: true }]} height={260} yFmt={(v) => fmtPrice(v)} />}
        </LiveGate>
      </Card>
    </div>
  );
}
