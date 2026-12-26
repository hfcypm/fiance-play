"use client";

import React from "react";
import Link from "next/link";
import { PieChart, Search, Building2, ArrowRight, TrendingUp, BadgeCheck, Gauge } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtPct } from "@/lib/format";
import { Card, PageHeader, SectionHeader, Tabs, SourceBadge } from "@/components/ui";
import { FundCard } from "@/components/tables";
import { LineChart, Donut } from "@/components/charts";
import { useFundProfile, useFundReturns, useFundHoldings, useFundNav, useFundOfferings, useEtfFlow, useFundQuota } from "@/lib/queries";
import * as M from "@/lib/mock";
import type { FundProfile } from "@/lib/types";

const FUND_LIST: { code: string; name: string }[] = [
  { code: "110011.OF", name: "易方达消费行业" },
  { code: "161725.OF", name: "天弘医疗健康" },
  { code: "005827.OF", name: "易方达蓝筹精选" },
  { code: "519913.OF", name: "南方聚丰定期" },
  { code: "018911.OF", name: "广发创新驱动" },
  { code: "461111.OF", name: "嘉实人工智能" },
];

export default function FundPage() {
  const [q, setQ] = React.useState("");
  const [status, setStatus] = React.useState<"active" | "upcoming">("active");
  const [profileCode, setProfileCode] = React.useState(FUND_LIST[0].code);

  const needle = q.trim().toLowerCase();
  const list = FUND_LIST.filter((f) => !needle || f.name.toLowerCase().includes(needle) || f.code.includes(needle.toUpperCase()));

  const prof = useFundProfile(profileCode);
  const nav = useFundNav(profileCode);
  const returns = useFundReturns(profileCode);
  const holdings = useFundHoldings(profileCode);
  const etfFlow = useEtfFlow();
  const offerings = useFundOfferings(status);
  const quota = useFundQuota("list");
  const navData = nav.data ?? [];

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "公募基金" }]}
        title="公募基金"
        subtitle="基金详情 · 净值走势 · 收益回报 · 持仓与申赎"
        extra={<SourceBadge status={prof.status} error={prof.error} onRefresh={prof.refresh} loading={prof.loading} />}
      />

      {/* 基金列表 */}
      <div className="relative mb-1">
        <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="搜索基金名称 / 代码"
          className="w-full rounded-xl border border-line bg-ink-900/70 py-2.5 pl-9 pr-4 text-[13px] text-white placeholder:text-faint focus:border-accent/40 focus:outline-none"
        />
      </div>
      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {list.map((f) => {
          const p = M.mockFundProfile(f.code);
          return (
            <div key={f.code} onClick={() => setProfileCode(f.code)} className="cursor-pointer">
              <FundCard
                fund={p}
                onClick={() => setProfileCode(f.code)}
              />
            </div>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.6fr_1fr]">
        {/* 净值 + 收益 */}
        <Card className="p-5">
          <SectionHeader title="净值走势" subtitle="近 180 天" icon={PieChart} extra={<span className="tnum text-[11px] text-faint">{navData[navData.length - 1] ? `单位净值 ${navData[navData.length - 1].unitNav.toFixed(3)}` : "--"}</span>} />
          <LineChart series={[{ name: "单位净值", color: "#22d3ee", data: navData.map((n) => ({ time: n.time, value: n.unitNav })), fill: true }]} height={240} yFmt={(v) => v.toFixed(2)} />
          <div className="mt-4 flex flex-wrap gap-2">
            {returns.data.slice(0, 6).map((r, i) => (
              <div key={i} className="flex-1 basis-[120px] rounded-xl border border-line bg-white/[0.02] p-2.5">
                <div className="text-[10px] text-faint">{r.label}</div>
                <div className={cn("tnum mt-0.5 text-[14px] font-semibold", r.value >= 0 ? "text-up" : "text-down")}>{fmtPct(r.value)}</div>
                {r.rank != null && <div className="mt-0.5 text-[9.5px] text-faint">排名 {r.rank}/{r.total}</div>}
              </div>
            ))}
          </div>
        </Card>

        {/* 持仓 */}
        <Card className="p-5">
          <SectionHeader title="前十大持仓" subtitle="持有市值占比" icon={Building2} />
          <div className="max-h-[420px] space-y-1 overflow-auto pr-1">
            {holdings.data.slice(0, 10).map((h, i) => (
              <div key={h.thscode} className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 hover:bg-white/[0.03]">
                <div className="flex min-w-0 items-center gap-2">
                  <span className={cn("tnum flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-bold", i < 3 ? "bg-gold/15 text-gold" : "bg-white/5 text-mute")}>{i + 1}</span>
                  <div className="min-w-0">
                    <div className="truncate text-[12.5px] text-white/85">{h.name}</div>
                    <div className="tnum text-[10px] text-faint">{h.ticker}</div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="tnum text-[11px] text-mute">{h.weight.toFixed(2)}%</span>
                  <span className={cn("tnum w-16 text-right text-[11px]", h.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(h.changePct)}</span>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* QDII 额度 */}
      <Card className="p-5">
        <SectionHeader title="QDII 额度" subtitle="可开放额度 / 已使用额度" icon={Gauge} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {(Array.isArray(quota.data) ? quota.data : []).slice(0, 3).map((x: any, i: number) => (
            <div key={x.label ?? i} className="rounded-xl border border-line bg-white/[0.02] p-3.5">
              <div className="text-[10.5px] text-faint">{x.label ?? "--"}</div>
              <div className="tnum mt-1 text-[17px] font-semibold text-white/90">{x.value ?? "--"}</div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[10.5px] text-faint">数据来源：/fund/quota/list · 演示口径</p>
      </Card>

      {/* ETF 资金流 + 申赎 */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1fr_1fr]">
        <Card className="p-5">
          <SectionHeader title="ETF 净流入" subtitle="近 30 日" icon={TrendingUp} />
          <LineChart series={[{ name: "净流入", color: "#10b981", data: etfFlow.data.map((f) => ({ time: f.time, value: f.main })), fill: true }]} height={200} showLegend={false} yFmt={(v) => (Math.abs(v) >= 1e8 ? `${(v / 1e8).toFixed(1)}亿` : `${(v / 1e4).toFixed(0)}万`)} />
        </Card>
        <Card className="p-5">
          <SectionHeader title="基金申购 · 赎回" subtitle="在售 / 即将申购" icon={BadgeCheck} extra={
            <Tabs
              size="sm"
              tabs={[{ key: "active", label: "在售" }, { key: "upcoming", label: "即将申购" }]}
              active={status}
              onChange={(k) => setStatus(k as "active" | "upcoming")}
            />
          } />
          <div className="max-h-[200px] space-y-2 overflow-auto">
            {offerings.data.slice(0, 6).map((o, i) => (
              <div key={i} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-white/[0.02] px-3 py-2">
                <div className="min-w-0">
                  <div className="truncate text-[12px] text-white/85">{o.name}</div>
                  <div className="tnum text-[10px] text-faint">{o.ticker} · {o.manager}</div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="tnum text-[11px] text-white/85">{o.startDate} ~ {o.endDate}</div>
                  <div className="text-[10px] text-gold">{o.raiseTarget}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      </div>

      {/* 基金详情链接 */}
      <div className="grid grid-cols-1 gap-2 md:grid-cols-3">
        {FUND_LIST.slice(0, 3).map((f) => (
          <Link key={f.code} href={`/fund/${encodeURIComponent(f.code)}`} className="group flex items-center justify-between rounded-xl border border-line bg-white/[0.02] p-4 transition-all hover:border-accent/30 hover:shadow-glow">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-violet/10 text-violet"><PieChart size={15} /></span>
              <div className="min-w-0">
                <div className="truncate text-[13px] text-white/85 group-hover:text-accent">{f.name}</div>
                <div className="tnum text-[10.5px] text-faint">{f.code}</div>
              </div>
            </div>
            <ArrowRight size={14} className="shrink-0 text-faint group-hover:text-accent" />
          </Link>
        ))}
      </div>
    </div>
  );
}
