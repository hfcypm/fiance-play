"use client";

import React from "react";
import Link from "next/link";
import {
  Activity, ArrowRight, BarChart3, Flame, Gauge,
  TrendingUp, Zap, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtMoney, fmtPct, fmtPrice, fmtTime, fmtAgo } from "@/lib/format";
import { Card, SectionHeader, ChangeText, SourceBadge, Sparkline, ProgressBar, LiveGate } from "@/components/ui";
import { QuoteTable, PoolTable, HotTable, DragonTigerTable, NewsList } from "@/components/tables";
import { LineChart, Donut } from "@/components/charts";
import { MarketTicker } from "@/components/shell";
import { useLive } from "@/hooks/useLive";
import * as Q from "@/lib/queries";
import * as N from "@/lib/normalize";
import type { Candle, Quote } from "@/lib/types";

function RadialGauge({ value, size = 132, label }: { value: number; size?: number; label: string }) {
  const r = (size - 16) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--chart-grid)" strokeWidth="9" />
        <circle
          cx={size / 2} cy={size / 2} r={r} fill="none"
          stroke="url(#gaugeGrad)" strokeWidth="9" strokeLinecap="round"
          strokeDasharray={`${(pct / 100) * c} ${c}`}
          className="transition-all duration-1000"
        />
        <defs>
          <linearGradient id="gaugeGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#22d3ee" />
            <stop offset="100%" stopColor="#818cf8" />
          </linearGradient>
        </defs>
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="tnum text-2xl font-bold text-white">{pct.toFixed(1)}<span className="text-xs text-mute">%</span></span>
        <span className="text-[10px] text-faint">{label}</span>
      </div>
    </div>
  );
}

function IndexHero({ code, name, icon: Icon, quote }: { code: string; name: string; icon: LucideIcon; quote?: Quote }) {
  const kline = useLive<Candle[]>(
    "/api/a-share-index/prices/historical",
    { thscode: code, interval: "1d" },
    [],
    N.normalizeKline,
    { rangeDays: 120 },
  );
  const q = quote && quote.last != null ? quote : undefined;
  const closes = kline.data.map((c) => c.close);
  const up = (q?.changePct ?? 0) >= 0;
  return (
    <Link href={`/indices/${encodeURIComponent(code)}`} className="block">
      <Card hover className="group h-full p-4">
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] text-faint">
              <Icon size={12} className="text-accent" />
              <span className="truncate">{name}</span>
            </div>
            <div className="tnum mt-1.5 text-[26px] font-bold leading-none tracking-tight text-white">
              {q ? fmtPrice(q.last, 2) : "--"}
            </div>
            <div className="mt-1.5 flex items-center gap-2">
              {q ? (
                <>
                  <ChangeText value={q.changePct} className="text-[12.5px] font-semibold" />
                  <span className={cn("tnum text-[11px]", up ? "text-up" : "text-down")}>{(q.change ?? 0) > 0 ? "+" : ""}{fmtPrice(q.change)}</span>
                </>
              ) : (
                <span className="text-[11px] text-faint">努力加载中....</span>
              )}
            </div>
          </div>
          <div className="pt-1">
            {closes.length > 0 && <Sparkline data={closes} width={92} height={40} positive={up} />}
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-line/70 pt-2.5 text-[10px]">
          <div><div className="text-faint">最高</div><div className="tnum mt-0.5 text-up">{q ? fmtPrice(q.high) : "--"}</div></div>
          <div><div className="text-faint">最低</div><div className="tnum mt-0.5 text-down">{q ? fmtPrice(q.low) : "--"}</div></div>
          <div><div className="text-faint">成交额</div><div className="tnum mt-0.5 text-white/80">{q && q.amount != null ? fmtMoney(q.amount) : "--"}</div></div>
        </div>
      </Card>
    </Link>
  );
}

function SentimentPanel() {
  const latestDay = Q.useLatestTradingDay();
  const stats = Q.useLimitStats(latestDay);
  const ladder = Q.useLimitLadder();
  const limitDown = Q.useLimitDownPool(Q.dateToShanghaiMs(latestDay));
  return (
    <Card className="flex h-full flex-col p-5">
      <SectionHeader title="市场情绪" subtitle={`涨停强度与连板结构 · ${latestDay}`} icon={Gauge} extra={<SourceBadge status={stats.status} error={stats.error} updatedAt={stats.updatedAt} onRefresh={stats.refresh} loading={stats.loading} />} />
      <LiveGate state={stats} height={250}>
        {(s) => (
          <>
            <div className="flex items-center gap-5">
              <RadialGauge value={s.sealRate} label="封板率" />
              <div className="grid flex-1 grid-cols-3 gap-2.5">
                <div className="rounded-xl border border-up/20 bg-up-soft p-2.5">
                  <div className="text-[10px] text-up/80">涨停</div>
                  <div className="tnum mt-0.5 text-xl font-bold text-up">{s.limitUpCount}</div>
                </div>
                <div className="rounded-xl border border-line bg-white/[0.02] p-2.5">
                  <div className="text-[10px] text-mute">炸板</div>
                  <div className="tnum mt-0.5 text-xl font-bold text-white/85">{s.openCount}</div>
                </div>
                <div className="rounded-xl border border-down/20 bg-down-soft p-2.5">
                  <div className="text-[10px] text-down/80">跌停</div>
                  <div className="tnum mt-0.5 text-xl font-bold text-down">{limitDown.fresh ? limitDown.data.length : "--"}</div>
                </div>
              </div>
            </div>
            <div className="mt-4">
              <div className="mb-2 flex items-center justify-between text-[11px] text-faint">
                <span>连板档位分布</span>
                {ladder.fresh && <span className="tnum">共 {ladder.data.length} 只</span>}
              </div>
              <div className="space-y-2">
                {s.levels.map((l) => (
                  <div key={l.level} className="flex items-center gap-2">
                    <span className="w-12 shrink-0 text-[10.5px] text-mute">{l.level}</span>
                    <ProgressBar value={l.count} max={Math.max(...s.levels.map((x) => x.count), 1)} tone={l.level === "首板" ? "accent" : "up"} className="flex-1" />
                    <span className="tnum w-6 shrink-0 text-right text-[10.5px] text-white/80">{l.count}</span>
                  </div>
                ))}
              </div>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 border-t border-line/70 pt-3 text-[10.5px]">
              <div className="flex justify-between"><span className="text-faint">触及涨停</span><span className="tnum text-white/80">{s.touchedCount} 家</span></div>
              <div className="flex justify-between"><span className="text-faint">封板率</span><span className="tnum text-accent">{fmtPct(s.sealRate, 1, false)}</span></div>
            </div>
          </>
        )}
      </LiveGate>
    </Card>
  );
}

function WidthPanel() {
  const mkt = Q.useMarketBreadth();
  const { up, down, flat, unavailable } = mkt.data;
  const total = up + down + flat;
  const ratio = total ? (up / total) * 100 : 0;
  return (
    <Card className="flex h-full flex-col p-5">
      <SectionHeader title="涨跌分布" subtitle="全市场 A 股 · 按有效报价计算" icon={BarChart3} extra={<SourceBadge status={mkt.status} updatedAt={mkt.data.fetchedAt || mkt.updatedAt} error={mkt.error} onRefresh={mkt.refresh} loading={mkt.loading} />} />
      <LiveGate state={mkt} height={220} emptyCheck={(d) => d.total === 0}>
        {() => (
          <>
            <div className="flex justify-center py-1">
              <Donut
                centerValue={total ? `${ratio.toFixed(0)}%` : "--"}
                centerLabel="上涨占比"
                valueFmt={(v) => `${v.toLocaleString("zh-CN")} 只`}
                items={[
                  { name: "上涨", value: up, color: "#f43f5e" },
                  { name: "下跌", value: down, color: "#10b981" },
                  { name: "平盘", value: flat, color: "#64748b" },
                ]}
              />
            </div>
            <div className="mt-4 space-y-2 border-t border-line/70 pt-3 text-[11px]">
              {[
                { l: "上涨家数", v: `${up}`, c: "text-up" },
                { l: "下跌家数", v: `${down}`, c: "text-down" },
                { l: "平盘家数", v: `${flat}`, c: "text-mute" },
                { l: "无有效报价", v: `${unavailable} 只`, c: "text-mute" },
                { l: "有效样本 / 总数", v: `${total} / ${mkt.data.total} 只`, c: "text-accent" },
              ].map((x) => (
                <div key={x.l} className="flex justify-between"><span className="text-faint">{x.l}</span><span className={cn("tnum", x.c)}>{x.v}</span></div>
              ))}
            </div>
          </>
        )}
      </LiveGate>
    </Card>
  );
}

function PredictionPanel() {
  const p = Q.useTurnoverPrediction();
  return (
    <Card className="flex h-full flex-col p-5">
      <SectionHeader title="成交额预测" subtitle="上游 AI 客户端专用数据" icon={Activity} extra={<SourceBadge status={p.status} error={p.error} updatedAt={p.updatedAt} onRefresh={p.refresh} loading={p.loading} />} />
      <LiveGate state={p} height={200}>
        {(list) => {
          const last = list[list.length - 1];
          const series = [
            { name: "预测成交额", color: "#22d3ee", data: list.map((d) => ({ time: d.time, value: d.predicted })), fill: true },
            { name: "实际成交额", color: "#818cf8", data: list.map((d) => ({ time: d.time, value: d.actual })), width: 1.4 },
          ];
          return (
            <>
              <div className="tnum mb-2 text-[11px] text-faint">
                当日预测 <span className="text-accent">{fmtMoney(last?.predicted ?? 0)}</span>
                <span className="mx-2 text-line-strong">|</span>
                实际 <span className="text-white/85">{fmtMoney(last?.actual ?? 0)}</span>
              </div>
              <LineChart series={series} height={170} yFmt={(v) => fmtMoney(v)} xFmt={(t) => fmtTime(t)} />
            </>
          );
        }}
      </LiveGate>
    </Card>
  );
}

export default function DashboardPage() {
  const index = Q.useIndexQuotes({ refreshMs: 30000 });
  const latestDay = Q.useLatestTradingDay();
  const limitUp = Q.useLimitUpPool(Q.dateToShanghaiMs(latestDay));
  const hot = Q.useHotList();
  const hotQuotes = Q.useStockQuotes(hot.data.map((h) => h.thscode));
  const dragon = Q.useDragonTiger();
  const flash = Q.useNewsFlash(21103);
  const topics = Q.useTopics();
  const catalog = Q.useIndexCatalogWithQuotes("cn_concept");

  const hotRows = React.useMemo(() => N.mergeHotQuotes(hot.data, hotQuotes.data), [hot.data, hotQuotes.data]);
  const topConcepts = React.useMemo(
    () => catalog.data.filter((c) => c.last != null && c.changePct != null).slice().sort((a, b) => (b.changePct ?? 0) - (a.changePct ?? 0)).slice(0, 8),
    [catalog.data],
  );

  const findIdx = (code: string) => index.data.find((x) => x.thscode === code);

  return (
    <div className="animate-fade-up space-y-5">
      <MarketTicker quotes={index.data.map((q) => ({ thscode: q.thscode, name: q.name, last: q.last, changePct: q.changePct }))} />

      <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-white">
            市场总览 <span className="text-gradient">Market Overview</span>
          </h1>
          <p className="mt-1 text-[12.5px] text-mute">
            A 股、指数、涨跌停、资金与资讯的一体化终端视图 · 交易日 {latestDay}
          </p>
        </div>
        <SourceBadge status={index.status} error={index.error} updatedAt={index.updatedAt} onRefresh={index.refresh} loading={index.loading} />
      </div>

      {/* 指数英雄区 */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <IndexHero code="000001.SH" name="上证指数" icon={BarChart3} quote={findIdx("000001.SH")} />
        <IndexHero code="399001.SZ" name="深证成指" icon={BarChart3} quote={findIdx("399001.SZ")} />
        <IndexHero code="399006.SZ" name="创业板指" icon={TrendingUp} quote={findIdx("399006.SZ")} />
        <IndexHero code="000300.SH" name="沪深300" icon={Activity} quote={findIdx("000300.SH")} />
      </div>

      {/* 情绪 + 预测 */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <SentimentPanel />
        <PredictionPanel />
        <WidthPanel />
      </div>

      {/* 指数列表 */}
      <Card className="p-5">
        <SectionHeader
          title="指数表现"
          subtitle="主要指数实时行情"
          icon={BarChart3}
          extra={<Link href="/indices" className="flex items-center gap-1 text-[12px] text-accent hover:underline">指数中心 <ArrowRight size={12} /></Link>}
        />
        <QuoteTable quotes={index.data} defaultSort="changePct" showStar={false} rows={10} />
      </Card>

      {/* 涨停池 + 热股榜 */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <SectionHeader
            title="涨停股票池"
            subtitle={`${latestDay} · 封板强度与连板梯队`}
            icon={Flame}
            extra={<Link href="/specials?tab=pools" className="flex items-center gap-1 text-[12px] text-accent hover:underline">特色数据 <ArrowRight size={12} /></Link>}
          />
          <LiveGate state={limitUp} height={180}>
            {(rows) => <PoolTable rows={rows.slice(0, 10)} kind="up" />}
          </LiveGate>
        </Card>
        <Card className="p-5">
          <SectionHeader title="热股榜" subtitle="市场热度排名" icon={Zap} extra={<Link href="/specials?tab=hot" className="flex items-center gap-1 text-[12px] text-accent hover:underline">更多 <ArrowRight size={12} /></Link>} />
          <LiveGate state={hot} height={180}>
            {() => <HotTable rows={hotRows.slice(0, 10)} />}
          </LiveGate>
        </Card>
      </div>

      {/* 龙虎榜 + 快讯 */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <SectionHeader title="龙虎榜" subtitle="机构与游资动向" icon={BarChart3} extra={<Link href="/specials?tab=dragon" className="flex items-center gap-1 text-[12px] text-accent hover:underline">完整榜单 <ArrowRight size={12} /></Link>} />
          <LiveGate state={dragon} height={180}>
            {(rows) => <DragonTigerTable rows={rows.slice(0, 10)} />}
          </LiveGate>
        </Card>
        <Card className="p-5">
          <SectionHeader title="实时快讯" subtitle="实时快讯" icon={Zap} extra={<Link href="/news" className="flex items-center gap-1 text-[12px] text-accent hover:underline">资讯中心 <ArrowRight size={12} /></Link>} />
          <LiveGate state={flash} height={180}>
            {(items) => <NewsList items={items.slice(0, 8)} dense />}
          </LiveGate>
        </Card>
      </div>

      {/* 热门专题 + 概念指数 */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <SectionHeader title="热门深度专题" subtitle="深度专题研究（点击跳转原文）" icon={Flame} extra={<Link href="/news?tab=topics" className="flex items-center gap-1 text-[12px] text-accent hover:underline">全部专题 <ArrowRight size={12} /></Link>} />
          <LiveGate state={topics} height={120}>
            {(list) => (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {list.slice(0, 6).map((t) => (
                  t.url && t.url !== "#" ? (
                    <a key={t.id} href={t.url} target="_blank" rel="noreferrer" className="group rounded-xl border border-line bg-white/[0.015] p-3.5 transition-all hover:-translate-y-0.5 hover:border-accent/30 hover:bg-accent/[0.03]">
                      <div className="text-[12.5px] font-medium leading-snug text-white/85 group-hover:text-accent">{t.title}</div>
                      <div className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-mute">{(t.summary || "").replace(/->/g, " → ")}</div>
                      <div className="mt-2.5 flex items-center gap-2 text-[10px] text-faint">
                        <span>{t.source}</span><span>·</span><span>{fmtAgo(t.time)}</span>
                      </div>
                    </a>
                  ) : (
                    <div key={t.id} className="rounded-xl border border-line bg-white/[0.015] p-3.5">
                      <div className="text-[12.5px] font-medium leading-snug text-white/85">{t.title}</div>
                      <div className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-mute">{(t.summary || "").replace(/->/g, " → ")}</div>
                    </div>
                  )
                ))}
              </div>
            )}
          </LiveGate>
        </Card>
        <Card className="p-5">
          <SectionHeader title="热门概念" subtitle="概念指数涨幅领先" icon={Zap} extra={<Link href="/indices" className="flex items-center gap-1 text-[12px] text-accent hover:underline">指数中心 <ArrowRight size={12} /></Link>} />
          <LiveGate state={catalog} height={160}>
            {() => (
              topConcepts.length ? (
                <div className="space-y-1">
                  {topConcepts.map((c) => (
                    <Link key={c.thscode} href={`/indices/${encodeURIComponent(c.thscode)}`} className="flex items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-white/[0.03]">
                      <span className="flex min-w-0 items-center gap-2 text-[12.5px] text-white/85">
                        <span className="truncate">{c.name}</span>
                        <span className="tnum text-[10px] text-faint">{c.ticker}</span>
                      </span>
                      <span className={cn("tnum shrink-0 text-[12px]", (c.changePct ?? 0) >= 0 ? "text-up" : "text-down")}>{fmtPct(c.changePct)}</span>
                    </Link>
                  ))}
                </div>
              ) : (
                <div className="py-8 text-center text-[12px] text-faint">努力加载中....</div>
              )
            )}
          </LiveGate>
        </Card>
      </div>

      <div className="pb-4 pt-2 text-center text-[10.5px] text-faint">
        数据来源：金融数据服务 · 行情口径以交易所披露为准 · 本页面仅供研究参考，不构成投资建议
      </div>
    </div>
  );
}
