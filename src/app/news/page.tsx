"use client";

import React from "react";
import { createPortal } from "react-dom";
import DOMPurify from "dompurify";
import { Flame, CalendarDays, Activity, Zap, X, Clock, ExternalLink } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtAgo, fmtTime, fmtDateTime } from "@/lib/format";
import { Card, PageHeader, SectionHeader, SourceBadge, Badge, LiveGate } from "@/components/ui";
import { useNewsFlash, useTopics, useEvents, useAnomalyAnalysis, useArticle, isoDate } from "@/lib/queries";
import { dayHeader, dayKeyOf, useFlashFeed } from "@/modules/news/useFlashFeed";

const TABS = [
  { key: "flash", label: "实时快讯", icon: Zap },
  { key: "topics", label: "专题研究", icon: Flame },
  { key: "events", label: "事件与研报", icon: CalendarDays },
  { key: "anomaly", label: "异动分析", icon: Activity },
] as const;

type TabKey = (typeof TABS)[number]["key"];

/** 快讯公开栏目（上游 tag_id） */
const FLASH_CHANNELS = [
  { id: 21103, label: "A股" },
  { id: 34843, label: "公告" },
  { id: 33775, label: "期货" },
  { id: 21111, label: "异动" },
  { id: 21105, label: "港股" },
  { id: 21107, label: "美股" },
] as const;

function sanitizeHtml(html: string): string {
  return DOMPurify.sanitize(html, {
    ALLOWED_TAGS: ["p", "br", "span", "strong", "em", "b", "i", "a", "ul", "ol", "li", "h2", "h3", "table", "tbody", "tr", "td", "th", "img", "blockquote"],
    ALLOWED_ATTR: ["href", "src", "alt", "title", "colspan", "rowspan"],
    ALLOWED_URI_REGEXP: /^https?:\/\//i,
  });
}

const DOMAIN_LABEL: Record<string, string> = {
  FUTURES: "期货",
  STOCK: "股票",
  A_SHARE: "A 股",
  HK: "港股",
  US: "美股",
  BOND: "债券",
  COMMODITY: "商品",
  INDEX: "指数",
};

export default function NewsPage() {
  const [tab, setTab] = React.useState<TabKey>("flash");
  const [begin, setBegin] = React.useState(() => isoDate(-7));
  const [end, setEnd] = React.useState(() => isoDate(0));
  const [channel, setChannel] = React.useState<number>(21103);
  const flash = useNewsFlash(channel, { enabled: tab === "flash" });
  const { groups, feed, todayKey, yesterdayKey, hasMore, loadingMore, loadMoreFlash, moreError, refreshError, cancelPage } = useFlashFeed(channel, flash.data, tab === "flash");
  const topics = useTopics({ enabled: tab === "flash" || tab === "topics" });
  const events = useEvents({ enabled: tab === "flash" || tab === "events" });
  const anomalies = useAnomalyAnalysis(begin, end, { enabled: tab === "anomaly" });
  const [seq, setSeq] = React.useState<string | null>(null);
  const article = useArticle(seq ?? "");
  const selected = { flash, topics, events, anomaly: anomalies }[tab];
  const close = () => setSeq(null);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const lastFocus = React.useRef<HTMLElement | null>(null);

  React.useEffect(() => {
    if (!seq) return;
    lastFocus.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      lastFocus.current?.focus();
    };
  }, [seq]);

  React.useEffect(() => {
    const t = new URLSearchParams(window.location.search).get("tab");
    if (t && TABS.some((x) => x.key === t)) setTab(t as TabKey);
  }, []);

  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") setSeq(null); };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const renderTopic = (t: { id: string; title: string; summary: string; source: string; time: number | null; heat: number; url: string }, large = false) => {
    const inner = (
      <>
        <div className="flex items-start justify-between gap-2">
          <span className={cn("font-medium text-white/90 group-hover:text-accent", large ? "text-[13.5px] font-semibold" : "text-[12.5px]")}>{t.title}</span>
          {large && <Flame size={13} className="mt-0.5 shrink-0 text-gold" />}
        </div>
        <p className={cn("mt-2 text-[11.5px] leading-relaxed text-mute", large ? "line-clamp-3" : "line-clamp-2")}>{(t.summary || "").replace(/->/g, " → ")}</p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-[10px] text-faint">
          <span>{t.source}</span><span>·</span><span>{fmtAgo(t.time)}</span>
          {t.url && t.url !== "#" && <ExternalLink size={10} className="ml-auto text-accent/70" />}
        </div>
      </>
    );
    const cls = large
      ? "group rounded-2xl border border-line bg-white/[0.02] p-4 transition-all hover:-translate-y-0.5 hover:border-accent/30 hover:shadow-glow"
      : "group block w-full rounded-xl border border-line bg-white/[0.02] p-3 transition-colors hover:border-accent/30";
    if (t.url && t.url !== "#") {
      return <a key={t.id} href={t.url} target="_blank" rel="noreferrer" className={cn("block", cls)}>{inner}</a>;
    }
    return <div key={t.id} className={cls}>{inner}</div>;
  };

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "资讯事件" }]}
        title="资讯中心"
        subtitle="7×24 实时快讯 · 深度专题 · 事件库 · 市场异动解读"
        extra={<SourceBadge status={selected.status} error={selected.error} updatedAt={selected.updatedAt} onRefresh={selected.refresh} loading={selected.loading} />}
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
            <SectionHeader
              title="实时快讯"
              subtitle="点击快讯查看全文详情 · 支持向更早历史翻页"
              icon={Zap}
              extra={flash.fresh ? <span className="tnum text-[11px] text-faint">已加载 {feed.length} 条</span> : undefined}
            />
            {refreshError && (
              <div className="mb-3 rounded-lg bg-gold/10 px-2.5 py-1.5 text-[11px] text-gold">增量刷新失败：{refreshError}</div>
            )}
            <div className="mb-3 flex flex-wrap gap-1.5">
              {FLASH_CHANNELS.map((c) => (
                <button
                  key={c.id}
                  onClick={() => { if (channel !== c.id) cancelPage(); setChannel(c.id); }}
                  className={cn(
                    "rounded-lg border px-2.5 py-1 text-[11.5px] transition-colors",
                    channel === c.id
                      ? "border-accent/40 bg-accent/12 text-accent"
                      : "border-line text-mute hover:border-line-strong hover:text-white/85",
                  )}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <LiveGate state={flash} emptyCheck={(d) => d.length === 0} height={220} emptyTitle="当前栏目暂无快讯">
              {() => {
                let idx = 0;
                const total = feed.length;
                return (
                <>
                  <ul className="relative">
                    {groups.map((g, gi) => {
                      const h = dayHeader(g.items[0].time, todayKey, yesterdayKey);
                      return (
                        <React.Fragment key={`day-${g.key}`}>
                          {/* 日期分隔节点 */}
                          <li className="relative pb-1.5 pl-7">
                            <span
                              aria-hidden
                              className={cn("absolute left-[7px] w-px bg-line-strong", gi === 0 ? "bottom-0 top-[14px]" : "bottom-0 top-0")}
                            />
                            <span
                              aria-hidden
                              className={cn(
                                "absolute left-[1px] top-[8px] z-10 flex h-[13px] w-[13px] items-center justify-center rounded-full border ring-2 ring-ink-950",
                                h.isToday ? "border-accent bg-ink-950" : "border-accent/50 bg-ink-900",
                              )}
                            >
                              <span className={cn("h-[5px] w-[5px] rounded-full", h.isToday ? "bg-accent" : "bg-accent/60")} />
                            </span>
                            <div className="flex items-center gap-2 py-1">
                              <span
                                className={cn(
                                  "rounded-md px-2 py-0.5 text-[11px] font-semibold",
                                  h.isToday ? "bg-accent/15 text-accent" : "bg-white/[0.05] text-mute",
                                )}
                              >
                                {h.tag}
                              </span>
                              <span className="tnum text-[10.5px] text-faint">{h.sub}</span>
                              <span className="h-px flex-1 bg-line" />
                              <span className="tnum text-[10px] text-faint">{g.items.length} 条</span>
                            </div>
                          </li>
                          {g.items.map((n) => {
                            const i = idx++;
                            const isLast = i === total - 1;
                            const isFirst = i === 0;
                            const isToday = dayKeyOf(n.time) === todayKey;
                            return (
                              <li key={n.seq || n.id} className={cn("relative pl-7", isLast ? "pb-0" : "pb-2.5")}>
                                {/* 物流进度线：竖向连接线 */}
                                <span
                                  aria-hidden
                                  className={cn("absolute left-[7px] w-px bg-line-strong", isLast ? "top-0 h-[20px]" : "bottom-0 top-0")}
                                />
                                {/* 圆角拐弯连接至卡片 */}
                                <span
                                  aria-hidden
                                  className="absolute left-[7px] top-[19px] h-[14px] w-[21px] rounded-bl-[10px] border-b border-l border-line-strong"
                                />
                                {/* 节点圆点 */}
                                <span
                                  aria-hidden
                                  className={cn(
                                    "absolute left-[3px] top-[15px] z-10 h-[9px] w-[9px] rounded-full ring-2 ring-ink-950",
                                    isFirst ? "bg-accent shadow-[0_0_0_3px_rgba(34,211,238,0.18)]" : "border border-accent/60 bg-ink-900",
                                  )}
                                />
                                <button
                                  onClick={() => setSeq(n.id)}
                                  className={cn(
                                    "block w-full rounded-xl border bg-white/[0.02] px-4 py-3 text-left transition-colors hover:border-accent/30",
                                    isToday ? "border-line" : "border-line/70",
                                  )}
                                >
                                  <div className="flex items-start justify-between gap-3">
                                    <div className={cn("min-w-0 flex-1 text-[13px] leading-snug", isToday ? "text-white/90" : "text-white/75")}>{n.title}</div>
                                    <span
                                      className={cn("tnum shrink-0 text-[11px] leading-snug", isToday ? "text-faint" : "text-accent/80")}
                                      title={fmtDateTime(n.time)}
                                    >
                                      {n.time == null ? "--" : isToday ? fmtTime(n.time) : `${dayKeyOf(n.time).slice(5)} ${fmtTime(n.time)}`}
                                    </span>
                                  </div>
                                  {n.summary && n.summary !== n.title && <div className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-mute">{n.summary}</div>}
                                  <div className="mt-1.5 flex items-center gap-2 text-[10.5px] text-faint">
                                    <Badge tone="accent" className="text-[9.5px]">{n.tag}</Badge>
                                    <span>{n.source}</span><span>·</span><span>{fmtAgo(n.time)}</span>
                                  </div>
                                </button>
                              </li>
                            );
                          })}
                        </React.Fragment>
                      );
                    })}
                  </ul>
                  <div className="mt-3 flex items-center justify-between gap-2 border-t border-line/60 pt-3">
                    {moreError ? (
                      <span className="text-[11.5px] text-up">{moreError}</span>
                    ) : hasMore ? (
                      <span className="text-[11px] text-faint">每次加载 20 条更早快讯</span>
                    ) : (
                      <span className="text-[11px] text-faint">已加载全部快讯</span>
                    )}
                    {hasMore && (
                      <button
                        onClick={loadMoreFlash}
                        disabled={loadingMore}
                        className="rounded-lg border border-line px-3 py-1.5 text-[11.5px] text-accent transition-colors hover:border-accent/40 disabled:opacity-50"
                      >
                        {loadingMore ? "努力加载中...." : "加载更多"}
                      </button>
                    )}
                  </div>
                </>
                );
              }}
            </LiveGate>
          </Card>
          <div className="space-y-4">
            <Card className="p-5">
              <SectionHeader title="热门专题" subtitle="点击跳转深度专题原文" icon={Flame} />
              <LiveGate state={topics} height={120}>
                {(list) => <div className="space-y-2.5">{list.slice(0, 6).map((t) => renderTopic(t))}</div>}
              </LiveGate>
            </Card>
            <Card className="p-5">
              <SectionHeader title="重要事件" subtitle="AI 客户端专用数据" icon={CalendarDays} />
              <LiveGate state={events} height={110}>
                {(list) => (
                  <div className="space-y-2">
                    {list.slice(0, 5).map((e) => (
                      <div key={e.id} className="flex items-start gap-2.5">
                        <Badge tone={e.grading === "S" ? "gold" : "accent"} className="mt-0.5">{e.grading}</Badge>
                        <div className="min-w-0">
                          <div className="truncate text-[12.5px] text-white/85">{e.name}</div>
                          <div className="tnum text-[10px] text-faint">{e.time}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </LiveGate>
            </Card>
          </div>
        </div>
      )}

      {tab === "topics" && (
        <LiveGate state={topics} height={220}>
          {(list) => (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {list.map((t) => renderTopic(t, true))}
            </div>
          )}
        </LiveGate>
      )}

      {tab === "events" && (
        <Card className="overflow-hidden p-0">
          <div className="border-b border-line px-5 py-3.5"><span className="text-[14px] font-semibold text-white/90">事件与研报日历</span></div>
          <LiveGate state={events} height={220}>
            {(list) => (
              <div className="max-h-[560px] overflow-auto">
                {list.map((e) => (
                  <div key={e.id} className="flex items-start gap-3 border-b border-line/50 px-5 py-3.5">
                    <div className="flex w-14 shrink-0 flex-col items-center">
                      <span className="text-[11px] text-gold">{e.time.slice(5, 16)}</span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        {e.grading && <Badge tone={e.grading === "S" ? "gold" : e.grading === "A" ? "accent" : "neutral"}>{e.grading}</Badge>}
                        <span className="text-[13.5px] font-medium text-white/90">{e.name}</span>
                      </div>
                      <p className="mt-1 text-[11.5px] leading-relaxed text-mute">{e.summary}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </LiveGate>
        </Card>
      )}

      {tab === "anomaly" && (
        <div className="space-y-4">
          <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div className="flex flex-wrap items-center gap-2.5 text-[12px]">
              <span className="text-mute">日期范围</span>
              <input type="date" value={begin} max={end} onChange={(e) => e.target.value && setBegin(e.target.value)} className="rounded-lg border border-line bg-ink-900/80 px-3 py-1.5 text-white focus:border-accent/40 focus:outline-none" />
              <span className="text-faint">至</span>
              <input type="date" value={end} min={begin} onChange={(e) => e.target.value && setEnd(e.target.value)} className="rounded-lg border border-line bg-ink-900/80 px-3 py-1.5 text-white focus:border-accent/40 focus:outline-none" />
            </div>
            {anomalies.fresh && <span className="tnum text-[11.5px] text-faint">共 {anomalies.data.length} 条异动解读</span>}
          </Card>
          <LiveGate state={anomalies} emptyCheck={(d) => d.length === 0} height={220} emptyTitle="所选日期范围内暂无市场异动解读" emptyHint="可尝试扩大开始与结束日期的间隔后重试。">
            {(list) => (
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                {list.map((a, i) => {
                  const body = (
                    <>
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Badge tone={a.tagName.includes("涨") ? "up" : a.tagName.includes("跌") ? "down" : "accent"}>{a.tagName}</Badge>
                          {a.domain && <span className="text-[10.5px] text-faint">{DOMAIN_LABEL[a.domain] ?? a.domain}</span>}
                        </div>
                        <span className="tnum text-[10.5px] text-faint">{a.time}</span>
                      </div>
                      {a.keywords && a.keywords.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {a.keywords.map((k) => <span key={k} className="rounded-md bg-accent/10 px-2 py-0.5 text-[11px] text-accent">{k}</span>)}
                        </div>
                      )}
                      <p className="mt-3 whitespace-pre-line text-[12.5px] leading-relaxed text-white/85">{a.analysis}</p>
                      {a.linkUrl && (
                        <span className="mt-3 inline-flex items-center gap-1 text-[11.5px] text-accent hover:underline">
                          查看原文 <ExternalLink size={11} />
                        </span>
                      )}
                    </>
                  );
                  return a.linkUrl ? (
                    <a key={`${a.tagName}-${i}`} href={a.linkUrl} target="_blank" rel="noreferrer" className="block rounded-2xl border border-line bg-white/[0.02] p-4 transition-all hover:-translate-y-0.5 hover:border-accent/30">{body}</a>
                  ) : (
                    <div key={`${a.tagName}-${i}`} className="rounded-2xl border border-line bg-white/[0.02] p-4">{body}</div>
                  );
                })}
              </div>
            )}
          </LiveGate>
        </div>
      )}

      {/* 文章详情浮层：挂载到 body，避免页面入场动画的 transform 改变 fixed 定位 */}
      {seq && typeof document !== "undefined" && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/75 p-3 backdrop-blur-sm sm:p-6"
          onClick={close}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="资讯详情"
            className="news-modal-panel flex w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-line bg-ink-900 shadow-glow"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex shrink-0 items-center justify-between gap-3 border-b border-line/60 px-4 py-2.5 sm:px-6 sm:py-3">
              <span className="text-[11px] text-faint">资讯详情</span>
              <button
                ref={closeRef}
                onClick={close}
                aria-label="关闭资讯详情"
                className="-mr-1 flex h-10 w-10 items-center justify-center rounded-lg border border-line text-mute transition-colors hover:text-white active:bg-white/5 sm:h-8 sm:w-8"
              >
                <X size={16} />
              </button>
            </div>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-4 sm:px-6 sm:pb-6">
              <LiveGate state={article} height={200}>
                {(a) => (
                  <>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Badge tone={a.isFlash ? "accent" : "violet"}>{a.isFlash ? "快讯" : "资讯"}</Badge>
                        <h2 className="mt-2 break-words text-[16px] font-bold leading-snug text-white sm:text-[18px]">{a.title || "—"}</h2>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10.5px] text-faint">
                          <span>{a.source}</span>
                          {a.author && <><span>·</span><span>{a.author}</span></>}
                          <span>·</span>
                          <Clock size={11} />
                          <span>{a.publishTime ? fmtDateTime(a.publishTime).slice(5) : ""}</span>
                        </div>
                      </div>
                    </div>
                    {a.summary && <p className="mt-4 rounded-xl bg-white/[0.03] px-3.5 py-3 text-[12.5px] leading-relaxed text-mute sm:px-4">{a.summary}</p>}
                    {a.content ? (
                      <div className="article-body mt-4 border-t border-line/60 pt-4 text-[13.5px] leading-loose text-white/90" dangerouslySetInnerHTML={{ __html: sanitizeHtml(a.content) }} />
                    ) : (
                      <div className="mt-4 border-t border-line/60 pt-4 text-[13px] text-mute">{a.summary || "该资讯暂无更多正文内容"}</div>
                    )}
                  </>
                )}
              </LiveGate>
            </div>
          </div>
        </div>,
        document.body,
      )}

      <div className="pb-4 text-center text-[10.5px] text-faint">数据来源：金融数据服务 · 不构成投资建议</div>
    </div>
  );
}
