"use client";

import React from "react";
import Link from "next/link";
import { BarChart3, Search, Zap, ArrowRight, Landmark, Waves, TrendingUp } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtPct, fmtPrice } from "@/lib/format";
import { Card, PageHeader, SectionHeader, SourceBadge, Tabs, LiveGate, Badge } from "@/components/ui";
import { useIndexQuotes, useIndexCatalogWithQuotes, useNewConcepts } from "@/lib/queries";

type Tag = "cn_concept" | "industry" | "region" | "tszs";

const TAGS: { key: Tag; label: string }[] = [
  { key: "cn_concept", label: "A 股概念" },
  { key: "industry", label: "行业指数" },
  { key: "region", label: "区域指数" },
  { key: "tszs", label: "特色指数" },
];

const TAG_LABEL: Record<string, string> = {
  cn_concept: "A 股概念",
  industry: "行业指数",
  region: "区域指数",
  tszs: "特色指数",
};

export default function IndicesPage() {
  const [tag, setTag] = React.useState<Tag>("cn_concept");
  const [q, setQ] = React.useState("");
  const index = useIndexQuotes({ refreshMs: 30000 });
  const catalog = useIndexCatalogWithQuotes(tag);
  const newConc = useNewConcepts();

  const rows = React.useMemo(() => {
    const needle = q.trim().toLowerCase();
    const list = catalog.data.filter((c) => !needle || c.name.toLowerCase().includes(needle) || c.ticker.toLowerCase().includes(needle));
    return list;
  }, [catalog.data, q]);

  const top = React.useMemo(() => {
    return rows
      .filter((c) => c.last != null && c.changePct != null)
      .slice()
      .sort((a, b) => (b.changePct ?? 0) - (a.changePct ?? 0))
      .slice(0, 10);
  }, [rows]);

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "指数与板块" }]}
        title="指数与板块"
        subtitle="主要指数实时行情 · 概念 / 行业 / 区域 / 特色指数库"
        extra={<SourceBadge status={index.status} error={index.error} updatedAt={index.updatedAt} onRefresh={index.refresh} loading={index.loading} />}
      />

      {/* 主要指数 */}
      <LiveGate state={index} height={110}>
        {(quotes) => (
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {quotes.slice(0, 8).map((i) => (
              <Link key={i.thscode} href={`/indices/${encodeURIComponent(i.thscode)}`} className="group rounded-2xl border border-line bg-white/[0.02] p-4 transition-all hover:-translate-y-0.5 hover:border-accent/30 hover:shadow-glow">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate text-[12px] text-mute group-hover:text-white/85">{i.name}</span>
                  <BarChart3 size={13} className="shrink-0 text-accent/70" />
                </div>
                <div className="tnum mt-2 text-[20px] font-bold leading-none text-white">{fmtPrice(i.last)}</div>
                <div className={cn("tnum mt-1 text-[11.5px]", i.changePct == null ? "text-faint" : i.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(i.changePct)}</div>
              </Link>
            ))}
          </div>
        )}
      </LiveGate>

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
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-3">
            <Tabs size="sm" tabs={TAGS.map((t) => ({ key: t.key, label: t.label }))} active={tag} onChange={(k) => setTag(k as Tag)} />
            {catalog.quotesError && <span className="text-xs text-gold">报价更新失败：{catalog.quotesError}</span>}
            {catalog.quotesLoading && <span className="text-[11px] text-faint">努力加载中....</span>}
          </div>
          <div className="max-h-[520px] overflow-auto">
            <LiveGate state={catalog} emptyCheck={(d) => d.length === 0} height={200}>
              {(list) => {
                const filtered = rows;
                if (!filtered.length) return <div className="py-12 text-center text-[12.5px] text-mute">未找到匹配「{q}」的指数</div>;
                return filtered.map((c) => (
                  <Link key={c.thscode} href={`/indices/${encodeURIComponent(c.thscode)}`} className="group flex items-center justify-between border-b border-line/50 px-5 py-3 transition-colors hover:bg-white/[0.03]">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="truncate text-[13px] text-white/85 group-hover:text-accent">{c.name}</span>
                        <span className="tnum text-[10.5px] text-faint">{c.ticker}</span>
                      </div>
                      <div className="mt-0.5 text-[10.5px] text-faint">{TAG_LABEL[tag]}</div>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 pl-3">
                      <span className="tnum text-[12.5px] text-white/85">{c.last != null ? fmtPrice(c.last) : "--"}</span>
                      <span className={cn("tnum w-16 text-right text-[12px]", c.last != null ? (c.changePct == null ? "text-faint" : c.changePct >= 0 ? "text-up" : "text-down") : "text-faint")}>
                        {c.last != null ? fmtPct(c.changePct) : "--"}
                      </span>
                      <ArrowRight size={13} className="text-faint opacity-0 transition-opacity group-hover:opacity-100" />
                    </div>
                  </Link>
                ));
              }}
            </LiveGate>
          </div>
        </Card>

        {/* 右侧: 强弱榜 + 新上榜 */}
        <div className="space-y-4">
          <Card className="p-5">
            <SectionHeader title="涨幅榜" subtitle={`${TAG_LABEL[tag]} · 按当日涨跌幅排序`} icon={Zap} extra={<Badge tone="accent">{top.length} / 10</Badge>} />
            {top.length ? (
              <div className="space-y-1.5">
                {top.map((c, i) => (
                  <Link key={c.thscode} href={`/indices/${encodeURIComponent(c.thscode)}`} className="flex items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-white/[0.03]">
                    <div className="flex min-w-0 items-center gap-2.5">
                      <span className={cn("tnum flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10.5px] font-bold", i < 3 ? "bg-up-soft text-up" : "bg-white/5 text-mute")}>{i + 1}</span>
                      <span className="truncate text-[12.5px] text-white/85">{c.name}</span>
                    </div>
                    <span className="tnum shrink-0 text-[12px] font-medium text-up">{fmtPct(c.changePct)}</span>
                  </Link>
                ))}
              </div>
            ) : (
              <div className="flex items-center gap-2 py-6 text-[12px] text-faint"><TrendingUp size={14} /> 正在拉取板块实时行情…</div>
            )}
          </Card>
          <Card className="p-5">
            <SectionHeader title="新上概念" subtitle="新发布概念指数（AI 客户端专用接口）" icon={Waves} />
            <LiveGate state={newConc} height={120}>
              {(list) => (
                <div className="space-y-2">
                  {list.slice(0, 8).map((c) => (
                    <Link key={c.thscode} href={`/indices/${encodeURIComponent(c.thscode)}`} className="flex items-center justify-between rounded-lg px-2 py-1.5 hover:bg-white/[0.03]">
                      <span className="truncate text-[12.5px] text-white/85">{c.name}</span>
                      <span className={cn("tnum shrink-0 text-[11.5px]", c.changePct == null ? "text-faint" : c.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(c.changePct)}</span>
                    </Link>
                  ))}
                </div>
              )}
            </LiveGate>
          </Card>
        </div>
      </div>

      {index.data.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {index.data.map((i) => (
            <Link key={i.thscode} href={`/indices/${encodeURIComponent(i.thscode)}`} className="rounded-xl border border-line bg-white/[0.02] px-3 py-2 text-[12px] text-mute transition-colors hover:border-accent/30 hover:text-accent">
              {i.name}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
