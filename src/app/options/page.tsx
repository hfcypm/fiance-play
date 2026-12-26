"use client";

import React from "react";
import Link from "next/link";
import { Activity, Search, ArrowRight, TrendingUp } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtPct, fmtPrice } from "@/lib/format";
import { Card, PageHeader, SectionHeader, SourceBadge, Tabs } from "@/components/ui";
import { LineChart } from "@/components/charts";
import { useOptionsVarieties, useOptionsContracts, useOptionsKline } from "@/lib/queries";

type Exchange = "all" | "SSE" | "CFFEX";

export default function OptionsPage() {
  const [q, setQ] = React.useState("");
  const [exchange, setExchange] = React.useState<Exchange>("all");
  const varieties = useOptionsVarieties();
  const contracts = useOptionsContracts();

  const list = contracts.data.filter((c) => {
    const needle = q.trim().toLowerCase();
    if (exchange !== "all" && c.exchange !== exchange) return false;
    return !needle || c.name.toLowerCase().includes(needle) || c.thscode.toLowerCase().includes(needle.toUpperCase());
  });

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "期权" }]}
        title="期权"
        subtitle="期权品种 · 合约行情 · 隐含波动率"
        extra={<SourceBadge status={contracts.status} error={contracts.error} onRefresh={contracts.refresh} loading={contracts.loading} />}
      />

      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-8">
        {varieties.data.slice(0, 10).map((v) => (
          <Link key={v.thscode} href={`/options/${encodeURIComponent(v.thscode)}`} className="group rounded-xl border border-line bg-white/[0.02] p-3 transition-all hover:-translate-y-0.5 hover:border-accent/30 hover:shadow-glow">
            <div className="truncate text-[12.5px] text-white/85 group-hover:text-accent">{v.name}</div>
            <div className="tnum mt-1 text-[10px] text-faint">{v.exchange}</div>
            <div className="tnum mt-1 text-[12.5px] font-semibold text-white/90">{fmtPrice(v.last)}</div>
            <div className={cn("tnum text-[10.5px]", v.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(v.changePct)}</div>
          </Link>
        ))}
      </div>

      <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Activity size={15} className="text-accent" />
            <span className="text-[14px] font-semibold text-white/90">期权合约</span>
            <span className="tnum text-[11px] text-faint">{list.length} 个</span>
          </div>
          <div className="relative w-full sm:w-52">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索合约 / 品种" className="w-full rounded-xl border border-line bg-ink-900/70 py-1.5 pl-8 pr-3 text-[12px] text-white placeholder:text-faint focus:border-accent/40 focus:outline-none" />
          </div>
        </div>
        <div className="border-b border-line px-5 py-2.5">
          <Tabs size="sm" tabs={[{ key: "all", label: "全部" }, { key: "SSE", label: "SSE" }, { key: "CFFEX", label: "CFFEX" }]} active={exchange} onChange={(k) => setExchange(k as Exchange)} />
        </div>
        <div className="max-h-[460px] overflow-auto">
          {list.slice(0, 30).map((c) => (
            <Link key={c.thscode} href={`/options/${encodeURIComponent(c.thscode)}`} className="group flex items-center justify-between border-b border-line/50 px-5 py-3 hover:bg-white/[0.03]">
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="truncate text-[13px] text-white/85 group-hover:text-accent">{c.name}</span>
                  <span className="rounded bg-white/5 px-1.5 py-0.5 text-[9.5px] text-mute">{c.exchange}</span>
                </div>
                <div className="tnum mt-0.5 text-[10.5px] text-faint">{c.thscode} · {c.variety} · 交割 {c.expireDate}</div>
              </div>
              <div className="flex shrink-0 items-center gap-4">
                <span className="tnum text-[12px] text-white/90">{fmtPrice(c.last)}</span>
                <span className={cn("tnum w-16 text-right text-[12px]", c.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(c.changePct)}</span>
                <ArrowRight size={13} className="text-faint opacity-0 transition-opacity group-hover:opacity-100" />
              </div>
            </Link>
          ))}
        </div>
      </Card>
    </div>
  );
}
