"use client";

import React from "react";
import Link from "next/link";
import { CandlestickChart, Search, ArrowRight, TrendingUp, Layers, Globe } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtPct, fmtNum, fmtPrice } from "@/lib/format";
import { Card, PageHeader, SectionHeader, SourceBadge, Tabs } from "@/components/ui";
import { LineChart } from "@/components/charts";
import { useFuturesVarieties, useFuturesContracts, useFuturesPositions, useFuturesF10, useFuturesVarietyPlates } from "@/lib/queries";
import { useWatchlist } from "@/hooks/useWatchlist";
import type { ContractInfo } from "@/lib/types";

type Ex = "all" | "SHFE" | "DCE" | "CZCE";

export default function FuturesPage() {
  const [q, setQ] = React.useState("");
  const [exchange, setExchange] = React.useState<Ex>("all");
  const varieties = useFuturesVarieties();
  const contracts = useFuturesContracts();
  const positions = useFuturesPositions();
  const f10 = useFuturesF10(varieties.data[0]?.thscode ?? "IF");
  const plates = useFuturesVarietyPlates();

  const list = contracts.data.filter((c) => {
    const needle = q.trim().toLowerCase();
    if (exchange !== "all" && c.exchange !== exchange) return false;
    return !needle || c.name.toLowerCase().includes(needle) || c.thscode.toLowerCase().includes(needle.toUpperCase()) || c.variety.toLowerCase().includes(needle);
  });

  const topGainers = React.useMemo(
    () => [...contracts.data].sort((a, b) => b.changePct - a.changePct).slice(0, 8),
    [contracts.data],
  );

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "期货" }]}
        title="期货"
        subtitle="期货合约 · 保证金 · 交割月 · 持仓排行"
        extra={<SourceBadge status={contracts.status} error={contracts.error} onRefresh={contracts.refresh} loading={contracts.loading} />}
      />

      {/* 品种 */}
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-8">
        {varieties.data.slice(0, 10).map((v) => (
          <Link key={v.thscode} href={`/futures/${encodeURIComponent(v.thscode)}`} className="group rounded-xl border border-line bg-white/[0.02] p-3 transition-all hover:-translate-y-0.5 hover:border-accent/30 hover:shadow-glow">
            <div className="truncate text-[12.5px] text-white/85 group-hover:text-accent">{v.name}</div>
            <div className="tnum mt-1 text-[10.5px] text-faint">{v.exchange} · {v.plate}</div>
            <div className="tnum mt-1.5 text-[13px] font-semibold text-white/90">{fmtPrice(v.last)}</div>
            <div className={cn("tnum text-[10.5px]", v.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(v.changePct)}</div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.4fr_1fr]">
        {/* 合约列表 */}
        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
            <div className="flex items-center gap-2">
              <CandlestickChart size={15} className="text-accent" />
              <span className="text-[14px] font-semibold text-white/90">合约行情</span>
              <span className="tnum text-[11px] text-faint">{list.length} 个</span>
            </div>
            <div className="relative w-full sm:w-52">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索合约 / 品种" className="w-full rounded-xl border border-line bg-ink-900/70 py-1.5 pl-8 pr-3 text-[12px] text-white placeholder:text-faint focus:border-accent/40 focus:outline-none" />
            </div>
          </div>
          <div className="border-b border-line px-5 py-2.5">
            <Tabs size="sm" tabs={[{ key: "all", label: "全部" }, { key: "SHFE", label: "SHFE" }, { key: "DCE", label: "DCE" }, { key: "CZCE", label: "CZCE" }]} active={exchange} onChange={(k) => setExchange(k as Ex)} />
          </div>
          <div className="max-h-[420px] overflow-auto">
            {list.slice(0, 24).map((c) => (
              <Link key={c.thscode} href={`/futures/${encodeURIComponent(c.thscode)}`} className="group flex items-center justify-between border-b border-line/50 px-5 py-3 transition-colors hover:bg-white/[0.03]">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[13px] text-white/85 group-hover:text-accent">{c.name}</span>
                    <span className="rounded bg-white/5 px-1.5 py-0.5 text-[9.5px] text-mute">{c.exchange}</span>
                  </div>
                  <div className="tnum mt-0.5 text-[10.5px] text-faint">{c.thscode} · {c.variety} · 交割 {c.expireDate}</div>
                </div>
                <div className="flex shrink-0 items-center gap-4">
                  <span className="tnum text-[11px] text-mute">持仓 {fmtNum(c.openInterest, 0)}</span>
                  <span className="w-20 text-right tnum text-[13px] text-white/90">{fmtPrice(c.last)}</span>
                  <span className={cn("tnum w-16 text-right text-[12px]", c.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(c.changePct)}</span>
                  <ArrowRight size={13} className="text-faint opacity-0 transition-opacity group-hover:opacity-100" />
                </div>
              </Link>
            ))}
          </div>
        </Card>

        {/* 涨幅榜 */}
        <Card className="p-5">
          <SectionHeader title="涨幅榜" subtitle="期货品种" icon={TrendingUp} />
          <div className="space-y-2">
            {topGainers.map((c, i) => (
              <Link key={c.thscode} href={`/futures/${encodeURIComponent(c.thscode)}`} className="flex items-center justify-between rounded-lg border border-line bg-white/[0.02] px-3 py-2.5 transition-all hover:border-accent/30">
                <div className="flex items-center gap-2.5">
                  <span className={cn("tnum flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-bold", i < 3 ? "bg-gold/15 text-gold" : "bg-white/5 text-mute")}>{i + 1}</span>
                  <div>
                    <div className="text-[12.5px] text-white/85">{c.name}</div>
                    <div className="tnum text-[9.5px] text-faint">{c.variety}</div>
                  </div>
                </div>
                <span className={cn("tnum text-[12.5px] font-semibold", c.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(c.changePct)}</span>
              </Link>
            ))}
          </div>
        </Card>
      </div>

      {/* 持仓排行 */}
      <Card className="overflow-hidden p-0">
        <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
          <span className="text-[14px] font-semibold text-white/90">期货持仓排行</span>
          <span className="tnum text-[11px] text-faint">{positions.data.length} 名会员</span>
        </div>
        <div className="max-h-[360px] overflow-auto">
          {positions.data.slice(0, 12).map((r, i) => (
            <div key={i} className="flex items-center justify-between border-b border-line/50 px-5 py-3">
              <div className="flex items-center gap-3">
                <span className={cn("tnum flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-bold", i < 3 ? "bg-gold/15 text-gold" : "bg-white/5 text-mute")}>{i + 1}</span>
                <div className="min-w-0">
                  <div className="truncate text-[12.5px] text-white/85">{r.name}</div>
                  <div className="truncate text-[10px] text-faint">{r.member}</div>
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-4">
                <span className="tnum text-[11px] text-mute">买 {fmtNum(r.buy, 0)}</span>
                <span className={cn("tnum w-16 text-right text-[12px]", r.net >= 0 ? "text-up" : "text-down")}>{fmtNum(r.net, 0)}</span>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {/* 品种板块 */}
        <Card className="p-5">
          <SectionHeader title="品种板块" subtitle="各板块品种数量" icon={Layers} />
          <div className="space-y-2">
            {plates.data.map((p: any, i: number) => (
              <div key={p.name} className="flex items-center justify-between rounded-lg border border-line bg-white/[0.02] px-4 py-2.5">
                <span className="text-[13px] text-white/85">{p.name}</span>
                <span className="tnum text-[12px] text-mute">{p.count} 个</span>
              </div>
            ))}
          </div>
        </Card>
        {/* F10 宏观指标 */}
        <Card className="p-5">
          <SectionHeader title="F10 宏观指标" subtitle="国际市场 · 参考" icon={Globe} />
          <div className="grid grid-cols-2 gap-2.5">
            {f10.data.map((f: any, i: number) => (
              <div key={i} className="rounded-xl border border-line bg-white/[0.02] p-3">
                <div className="text-[10.5px] text-faint">{f.name}</div>
                <div className="tnum mt-1 text-[16px] font-semibold text-white/90">{f.value}<span className="ml-0.5 text-[10px] text-faint">{f.unit}</span></div>
                {f.changePct != null && <div className={cn("tnum mt-0.5 text-[10.5px]", f.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(f.changePct)}</div>}
              </div>
            ))}
          </div>
        </Card>
      </div>
    </div>
  );
}
