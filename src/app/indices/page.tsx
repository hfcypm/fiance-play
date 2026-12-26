"use client";

import React from "react";
import Link from "next/link";
import { BarChart3, Search, Zap, ArrowRight, Landmark, Waves } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtPct, fmtPrice } from "@/lib/format";
import { Card, PageHeader, SectionHeader, SourceBadge, Tabs } from "@/components/ui";
import { BarList } from "@/components/charts";
import { QuoteTable } from "@/components/tables";
import { useIndexQuotes, useIndexCatalog, useNewConcepts } from "@/lib/queries";
import * as M from "@/lib/mock";

type Tag = "cn_concept" | "cn_fund" | "cn_industry" | "hk" | "us";

const TAGS: { key: Tag; label: string }[] = [
  { key: "cn_concept", label: "A 股概念" },
  { key: "cn_fund", label: "A 股基金" },
  { key: "cn_industry", label: "A 股行业" },
  { key: "hk", label: "港股" },
  { key: "us", label: "美股" },
];

export default function IndicesPage() {
  const [tag, setTag] = React.useState<Tag>("cn_concept");
  const [q, setQ] = React.useState("");
  const index = useIndexQuotes({ refreshMs: 30000 });
  const catalog = useIndexCatalog(tag);
  const newConc = useNewConcepts();

  const rows = React.useMemo(() => {
    const needle = q.trim().toLowerCase();
    return catalog.data.filter((c) => !needle || c.name.toLowerCase().includes(needle) || c.ticker.toLowerCase().includes(needle));
  }, [catalog.data, q]);

  const top = rows.slice(0, 10);

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "指数与板块" }]}
        title="指数与板块"
        subtitle="主要指数实时行情 · 概念 / 板块 / 行业指数库"
        extra={<SourceBadge status={index.status} error={index.error} onRefresh={index.refresh} loading={index.loading} />}
      />

      {/* 主要指数 */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {index.data.slice(0, 8).map((i) => (
          <Link key={i.thscode} href={`/indices/${encodeURIComponent(i.thscode)}`} className="group rounded-2xl border border-line bg-white/[0.02] p-4 transition-all hover:-translate-y-0.5 hover:border-accent/30 hover:shadow-glow">
            <div className="flex items-center justify-between gap-2">
              <span className="truncate text-[12px] text-mute group-hover:text-white/85">{i.name}</span>
              <BarChart3 size={13} className="shrink-0 text-accent/70" />
            </div>
            <div className="tnum mt-2 text-[20px] font-bold leading-none text-white">{fmtPrice(i.last)}</div>
            <div className={cn("tnum mt-1 text-[11.5px]", i.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(i.changePct)}</div>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.5fr_1fr]">
        {/* 分类库 */}
        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div className="flex items-center gap-2">
              <Landmark size={15} className="text-accent" />
              <span className="text-[14px] font-semibold text-white/90">板块 / 概念指数库</span>
              <span className="tnum text-[11px] text-faint">{rows.length} 个</span>
            </div>
            <div className="relative w-full sm:w-56">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="搜索板块 / 概念"
                className="w-full rounded-xl border border-line bg-ink-900/70 py-2 pl-8 pr-3 text-[12px] text-white placeholder:text-faint focus:border-accent/40 focus:outline-none"
              />
            </div>
          </div>
          <div className="border-b border-line px-5 py-3">
            <Tabs
              size="sm"
              tabs={TAGS.map((t) => ({ key: t.key, label: t.label }))}
              active={tag}
              onChange={(k) => setTag(k as Tag)}
            />
          </div>
          <div className="max-h-[520px] overflow-auto">
            {rows.map((c) => (
              <Link key={c.thscode} href={`/indices/${encodeURIComponent(c.thscode)}`} className="group flex items-center justify-between border-b border-line/50 px-5 py-3 transition-colors hover:bg-white/[0.03]">
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <span className="truncate text-[13px] text-white/85 group-hover:text-accent">{c.name}</span>
                    <span className="tnum text-[10.5px] text-faint">{c.ticker}</span>
                  </div>
                  <div className="mt-0.5 text-[10.5px] text-faint">{c.tag}</div>
                </div>
                <div className="flex shrink-0 items-center gap-3 pl-3">
                  <span className="tnum text-[12.5px] text-white/85">{fmtPrice(c.last)}</span>
                  <span className={cn("tnum w-16 text-right text-[12px]", c.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(c.changePct)}</span>
                  <ArrowRight size={13} className="text-faint opacity-0 transition-opacity group-hover:opacity-100" />
                </div>
              </Link>
            ))}
          </div>
        </Card>

        {/* 右侧: 强弱榜 + 新上榜 */}
        <div className="space-y-4">
          <Card className="p-5">
            <SectionHeader title="涨幅榜" subtitle="当日涨幅前十" icon={Zap} />
            <BarList
              tone="up"
              items={top.map((c) => ({ name: c.name, value: c.changePct, hint: c.ticker }))}
              fmt={(v) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`}
            />
          </Card>
          <Card className="p-5">
            <SectionHeader title="新上概念" subtitle="刚刚新建的概念" icon={Waves} extra={<span className="text-[11px] text-faint">{newConc.data.length} 个</span>} />
            <div className="space-y-2">
              {newConc.data.slice(0, 8).map((c) => (
                <Link key={c.thscode} href={`/indices/${encodeURIComponent(c.thscode)}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-white/[0.03]">
                  <span className="truncate text-[12.5px] text-white/85">{c.name}</span>
                  <span className={cn("tnum shrink-0 text-[11.5px]", c.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(c.changePct)}</span>
                </Link>
              ))}
            </div>
          </Card>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {index.data.map((i) => (
          <Link key={i.thscode} href={`/indices/${encodeURIComponent(i.thscode)}`} className="rounded-xl border border-line bg-white/[0.02] px-3 py-2 text-[12px] text-mute transition-colors hover:border-accent/30 hover:text-accent">
            {i.name}
          </Link>
        ))}
      </div>
    </div>
  );
}
