"use client";

import React from "react";
import Link from "next/link";
import { Newspaper, Flame, CalendarDays, Activity, FileText, ArrowRight, Zap } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtAgo, fmtDateTime } from "@/lib/format";
import { Card, PageHeader, SectionHeader, SourceBadge, Badge, Tabs } from "@/components/ui";
import { NewsList } from "@/components/tables";
import { useNewsFlash, useTopics, useEvents, useAnomalyAnalysis, useHkIpo, useTradingCalendar } from "@/lib/queries";

const TABS = [
  { key: "flash", label: "实时快讯", icon: Zap },
  { key: "topics", label: "专题研究", icon: Flame },
  { key: "events", label: "事件与研报", icon: CalendarDays },
  { key: "anomaly", label: "异动分析", icon: Activity },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function NewsPage() {
  const [tab, setTab] = React.useState<TabKey>("flash");
  const flash = useNewsFlash(21103, { refreshMs: 15000 });
  const topics = useTopics();
  const events = useEvents();
  const anomalies = useAnomalyAnalysis();

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "资讯事件" }]}
        title="资讯中心"
        subtitle="实时快讯 · 深度专题 · 事件 · 异动分析"
        extra={<SourceBadge status={flash.status} error={flash.error} onRefresh={flash.refresh} loading={flash.loading} />}
      />

      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} className={cn("flex shrink-0 items-center gap-1.5 rounded-xl border px-4 py-2 text-[12.5px] font-medium transition-all", tab === t.key ? "border-accent/40 bg-accent/12 text-accent" : "border-line text-mute hover:border-line-strong hover:text-white/85")}>
            <t.icon size={13} /> {t.label}
          </button>
        ))}
      </div>

      {tab === "flash" && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.4fr_1fr]">
          <Card className="p-5">
            <SectionHeader title="实时快讯" subtitle="最新资讯" icon={Zap} extra={<span className="tnum text-[11px] text-faint">{flash.data.length} 条</span>} />
            <NewsList items={flash.data.slice(0, 20)} dense />
          </Card>
          <div className="space-y-4">
            <Card className="p-5">
              <SectionHeader title="热门专题" icon={Flame} />
              <div className="space-y-2.5">
                {topics.data.slice(0, 6).map((t) => (
                  <Link key={t.id} href="/news" className="group block rounded-xl border border-line bg-white/[0.02] p-3 transition-colors hover:border-accent/30">
                    <div className="text-[12.5px] font-medium text-white/85 group-hover:text-accent">{t.title}</div>
                    <div className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-mute">{t.summary}</div>
                    <div className="mt-1.5 flex items-center gap-2 text-[10px] text-faint"><span>{t.source}</span><span>·</span><span>{fmtAgo(t.time)}</span></div>
                  </Link>
                ))}
              </div>
            </Card>
            <Card className="p-5">
              <SectionHeader title="重要事件" icon={CalendarDays} />
              <div className="space-y-2">
                {events.data.slice(0, 5).map((e) => (
                  <div key={e.id} className="flex items-start gap-2.5">
                    <Badge tone={e.grading === "S" ? "gold" : "accent"} className="mt-0.5">{e.grading}</Badge>
                    <div className="min-w-0">
                      <div className="truncate text-[12.5px] text-white/85">{e.name}</div>
                      <div className="tnum text-[10px] text-faint">{e.time}</div>
                    </div>
                  </div>
                ))}
              </div>
            </Card>
          </div>
        </div>
      )}

      {tab === "topics" && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {topics.data.map((t) => (
            <Link key={t.id} href="/news" className="group rounded-2xl border border-line bg-white/[0.02] p-4 transition-all hover:-translate-y-0.5 hover:border-accent/30 hover:shadow-glow">
              <div className="flex items-center justify-between">
                <span className="text-[13.5px] font-semibold text-white/90 group-hover:text-accent">{t.title}</span>
                <Flame size={13} className="text-gold" />
              </div>
              <p className="mt-2 line-clamp-3 text-[11.5px] leading-relaxed text-mute">{t.summary}</p>
              <div className="mt-3 flex items-center gap-2 text-[10px] text-faint">
                <span>{t.source}</span><span>·</span><span>{fmtAgo(t.time)}</span><span>·</span><span>热度 {t.heat}</span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {tab === "events" && (
        <Card className="overflow-hidden p-0">
          <div className="border-b border-line px-5 py-3.5"><span className="text-[14px] font-semibold text-white/90">事件与研报日历</span></div>
          <div className="max-h-[560px] overflow-auto">
            {events.data.map((e) => (
              <div key={e.id} className="flex items-start gap-3 border-b border-line/50 px-5 py-3.5">
                <div className="flex w-12 shrink-0 flex-col items-center">
                  <span className="text-[11px] text-gold">{e.time.slice(5)}</span>
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Badge tone={e.grading === "S" ? "gold" : e.grading === "A" ? "accent" : "neutral"}>{e.grading}</Badge>
                    <span className="text-[13.5px] font-medium text-white/90">{e.name}</span>
                  </div>
                  <p className="mt-1 text-[11.5px] leading-relaxed text-mute">{e.summary}</p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] text-faint">
                    {e.industries.map((i) => <span key={i} className="rounded bg-white/5 px-1.5 py-0.5">{i}</span>)}
                    {e.concepts.map((c) => <span key={c} className="rounded bg-accent/10 px-1.5 py-0.5 text-accent">{c}</span>)}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === "anomaly" && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {anomalies.data.map((a, i) => (
            <Link key={`${a.thscode}-${i}`} href={`/stock/${encodeURIComponent(a.thscode)}`} className="rounded-2xl border border-line bg-white/[0.02] p-4 transition-all hover:-translate-y-0.5 hover:border-accent/30">
              <div className="flex items-center justify-between">
                <Badge tone="accent">{a.tagName}</Badge>
                <span className="tnum text-[10px] text-faint">{a.time}</span>
              </div>
              <div className="mt-2 text-[13.5px] font-semibold text-white/90">{a.name}</div>
              <div className="tnum mt-0.5 text-[10.5px] text-faint">{a.thscode}</div>
              <p className="mt-2 line-clamp-2 text-[11.5px] leading-relaxed text-mute">{a.analysis}</p>
            </Link>
          ))}
        </div>
      )}

      <div className="pb-4 text-center text-[10.5px] text-faint">数据来源：同花顺金融数据服务 · 不构成投资建议</div>
    </div>
  );
}
