"use client";

import React from "react";
import Link from "next/link";
import { Flame, CalendarDays, Activity, Zap, X, Clock } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtAgo } from "@/lib/format";
import { Card, PageHeader, SectionHeader, SourceBadge, Badge } from "@/components/ui";
import { NewsList } from "@/components/tables";
import { useNewsFlash, useTopics, useEvents, useAnomalyAnalysis, useArticle } from "@/lib/queries";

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
  const [seq, setSeq] = React.useState<string | null>(null);
  const article = useArticle(seq ?? "");
  const close = () => setSeq(null);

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
            <ul className="space-y-2">{flash.data.slice(0, 20).map((n) => <li key={n.id}><button onClick={() => setSeq(n.id)} className="block w-full rounded-xl border border-line bg-white/[0.02] px-4 py-3 text-left transition-colors hover:border-accent/30"><div className="line-clamp-2 text-[13px] text-white/85">{n.title}</div><div className="mt-1 flex items-center gap-2 text-[10.5px] text-faint"><span>{n.source}</span><span>·</span><span>{fmtAgo(n.time)}</span></div></button></li>)}</ul>
          </Card>
          <div className="space-y-4">
            <Card className="p-5">
              <SectionHeader title="热门专题" icon={Flame} />
              <div className="space-y-2.5">
                {topics.data.slice(0, 6).map((t) => (
                  <button key={t.id} onClick={() => setSeq(t.id)} className="group block w-full rounded-xl border border-line bg-white/[0.02] p-3 text-left transition-colors hover:border-accent/30">
                    <div className="text-[12.5px] font-medium text-white/85 group-hover:text-accent">{t.title}</div>
                    <div className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-mute">{t.summary}</div>
                    <div className="mt-1.5 flex items-center gap-2 text-[10px] text-faint"><span>{t.source}</span><span>·</span><span>{fmtAgo(t.time)}</span></div>
                  </button>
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
            <button key={t.id} onClick={() => setSeq(t.id)} className="group rounded-2xl border border-line bg-white/[0.02] p-4 text-left transition-all hover:-translate-y-0.5 hover:border-accent/30 hover:shadow-glow">
              <div className="flex items-center justify-between">
                <span className="text-[13.5px] font-semibold text-white/90 group-hover:text-accent">{t.title}</span>
                <Flame size={13} className="text-gold" />
              </div>
              <p className="mt-2 line-clamp-3 text-[11.5px] leading-relaxed text-mute">{t.summary}</p>
              <div className="mt-3 flex items-center gap-2 text-[10px] text-faint">
                <span>{t.source}</span><span>·</span><span>{fmtAgo(t.time)}</span><span>·</span><span>热度 {t.heat}</span>
              </div>
            </button>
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

      {/* 文章详情浮层 */}
      {seq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/70 p-4 backdrop-blur-sm" onClick={close}>
          <div className="max-h-[85vh] w-full max-w-2xl overflow-auto rounded-2xl border border-line bg-ink-900 p-6 shadow-glow" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <Badge tone={article.data.isFlash ? "accent" : "violet"}>{article.data.isFlash ? "快讯" : "专题"}</Badge>
                <h2 className="mt-2 text-[18px] font-bold leading-snug text-white">{article.data.title || "—"}</h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10.5px] text-faint">
                  <span>{article.data.source}</span>
                  <span>·</span>
                  <span>{article.data.author || "同花顺财经"}</span>
                  <span>·</span>
                  <Clock size={11} />
                  <span>{article.data.publishTime ? fmtAgo(article.data.publishTime) : ""}</span>
                </div>
              </div>
              <button onClick={close} className="shrink-0 rounded-md border border-line p-1.5 text-mute transition-colors hover:text-white"><X size={16} /></button>
            </div>
            <p className="mt-4 line-clamp-4 text-[13px] leading-relaxed text-mute">{article.data.summary}</p>
            <div className="mt-4 border-t border-line/60 pt-4 text-[13px] leading-loose text-white/85">{article.data.content || "暂无正文内容（演示）"}</div>
            <SourceBadge status={article.status} error={article.error} onRefresh={article.refresh} loading={article.loading} />
          </div>
        </div>
      )}

      <div className="pb-4 text-center text-[10.5px] text-faint">数据来源：同花顺金融数据服务 · 不构成投资建议</div>
    </div>
  );
}
