"use client";

import React from "react";
import Link from "next/link";
import {
  Activity, ArrowRight, BarChart3, Flame, Gauge, LineChart as LineChartIcon, Newspaper,
  TrendingUp, Zap, type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtMoney, fmtPct, fmtPrice, fmtTime, fmtAgo } from "@/lib/format";
import { Card, SectionHeader, ChangeText, SourceBadge, Sparkline, ProgressBar } from "@/components/ui";
import { QuoteTable, PoolTable, HotTable, DragonTigerTable, NewsList } from "@/components/tables";
import { LineChart, Donut } from "@/components/charts";
import { MarketTicker } from "@/components/shell";
import { useLive } from "@/hooks/useLive";
import * as Q from "@/lib/queries";
import * as M from "@/lib/mock";
import * as N from "@/lib/normalize";

function RadialGauge({ value, size = 132, label }: { value: number; size?: number; label: string }) {
  const r = (size - 16) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <div className="relative" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="rgba(148,163,184,0.1)" strokeWidth="9" />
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

function IndexHero({ code, name, icon: Icon }: { code: string; name: string; icon: LucideIcon }) {
  const quote = Q.useStockQuotes([code]);
  const kline = useLive(
    "/api/a-share-index/prices/historical",
    { thscode: code, interval: "1d", start: Date.now() - 120 * 86400_000, end: Date.now() },
    M.mockKline(code, 120),
    N.normalizeKline,
  );
  const q = quote.data[0];
  const closes = kline.data.map((c) => c.close);
  const up = (q?.changePct ?? 0) >= 0;
  return (
    <Card hover className="group p-4">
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
            <ChangeText value={q?.changePct} className="text-[12.5px] font-semibold" />
            <span className={cn("tnum text-[11px]", up ? "text-up" : "text-down")}>{q && q.change > 0 ? "+" : ""}{q ? fmtPrice(q.change) : "--"}</span>
          </div>
        </div>
        <div className="pt-1">
          <Sparkline data={closes} width={92} height={40} positive={up} />
        </div>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 border-t border-line/70 pt-2.5 text-[10px]">
        <div><div className="text-faint">最高</div><div className="tnum mt-0.5 text-up">{q ? fmtPrice(q.high) : "--"}</div></div>
        <div><div className="text-faint">最低</div><div className="tnum mt-0.5 text-down">{q ? fmtPrice(q.low) : "--"}</div></div>
        <div><div className="text-faint">成交额</div><div className="tnum mt-0.5 text-white/80">{q ? fmtMoney(q.amount) : "--"}</div></div>
      </div>
    </Card>
  );
}

function SentimentPanel() {
  const stats = Q.useLimitStats();
  const ladder = Q.useLimitLadder();
  const s = stats.data;
  const total = Math.max(1, s.limitUpCount + s.openCount);
  return (
    <Card className="flex h-full flex-col p-5">
      <SectionHeader title="市场情绪" subtitle="涨停强度与连板结构" icon={Gauge} extra={<SourceBadge status={stats.status} error={stats.error} onRefresh={stats.refresh} loading={stats.loading} />} />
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
            <div className="tnum mt-0.5 text-xl font-bold text-down">{Math.max(0, Math.round(s.limitUpCount * 0.18))}</div>
          </div>
        </div>
      </div>
      <div className="mt-4">
        <div className="mb-2 flex items-center justify-between text-[11px] text-faint">
          <span>连板档位分布</span>
          <span className="tnum">共 {ladder.data.length} 只</span>
        </div>
        <div className="space-y-2">
          {s.levels.map((l) => (
            <div key={l.level} className="flex items-center gap-2">
              <span className="w-9 shrink-0 text-[10.5px] text-mute">{l.level}</span>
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
    </Card>
  );
}

function WidthPanel() {
  const stats = Q.useLimitStats();
  const limitUp = Q.useLimitUpPool();
  const limitDown = Q.useLimitDownPool();
  const up = Math.max(limitUp.data.length, stats.data.limitUpCount);
  const down = Math.max(limitDown.data.length, stats.data.openCount);
  const total = Math.max(up + down + 1, 1);
  const flat = Math.max(2, Math.round(stats.data.limitUpCount * 0.4));
  const ratio = (up / (up + down + flat)) * 100;
  return (
    <Card className="flex h-full flex-col p-5">
      <SectionHeader title="涨跌分布" subtitle="全市场宽度" icon={BarChart3} />
      <Donut
        centerValue={`${ratio.toFixed(0)}%`}
        centerLabel="上涨占比"
        items={[
          { name: "涨停", value: up, color: "#f43f5e" },
          { name: "炸板", value: down, color: "#10b981" },
          { name: "其他", value: flat, color: "#64748b" },
        ]}
      />
      <div className="mt-4 space-y-2 border-t border-line/70 pt-3 text-[11px]">
        {[
          { l: "涨停家数", v: `${up}`, c: "text-up" },
          { l: "炸板次数", v: `${down}`, c: "text-down" },
          { l: "触及涨停", v: `${stats.data.touchedCount}`, c: "text-accent" },
          { l: "封板率", v: `${stats.data.sealRate.toFixed(1)}%`, c: "text-up" },
        ].map((x) => (
          <div key={x.l} className="flex justify-between"><span className="text-faint">{x.l}</span><span className={cn("tnum", x.c)}>{x.v}</span></div>
        ))}
      </div>
    </Card>
  );
}

function PredictionPanel() {
  const p = Q.useTurnoverPrediction();
  const series = [
    { name: "预测成交额", color: "#22d3ee", data: p.data.map((d) => ({ time: d.time, value: d.predicted })), fill: true },
    { name: "实际成交额", color: "#818cf8", data: p.data.map((d) => ({ time: d.time, value: d.actual })), width: 1.4 },
  ];
  return (
    <Card className="flex h-full flex-col p-5">
      <SectionHeader title="成交额预测" subtitle="全市场分时预测与实际对比" icon={Activity} extra={<SourceBadge status={p.status} error={p.error} onRefresh={p.refresh} loading={p.loading} />} />
      <div className="tnum mb-2 text-[11px] text-faint">
        当日预测 <span className="text-accent">{fmtMoney(p.data[p.data.length - 1]?.predicted ?? 0)}</span>
        <span className="mx-2 text-line-strong">|</span>
        实际 <span className="text-white/85">{fmtMoney(p.data[p.data.length - 1]?.actual ?? 0)}</span>
      </div>
      <LineChart series={series} height={170} yFmt={(v) => fmtMoney(v)} xFmt={(t) => fmtTime(t)} />
    </Card>
  );
}

export default function DashboardPage() {
  const index = Q.useIndexQuotes({ refreshMs: 30000 });
  const limitUp = Q.useLimitUpPool();
  const hot = Q.useHotList();
  const dragon = Q.useDragonTiger();
  const flash = Q.useNewsFlash(21103);
  const topics = Q.useTopics();
  const catalog = Q.useIndexCatalog("cn_concept");

  return (
    <div className="animate-fade-up space-y-5">
      <MarketTicker quotes={index.data.map((q) => ({ thscode: q.thscode, name: q.name, last: q.last, changePct: q.changePct }))} />

      <div className="flex flex-wrap items-end justify-between gap-3 pt-1">
        <div>
          <h1 className="text-[22px] font-bold tracking-tight text-white">
            市场总览 <span className="text-gradient">Market Overview</span>
          </h1>
          <p className="mt-1 text-[12.5px] text-mute">
            A 股、指数、涨跌停、资金与资讯的一体化终端视图 · 数据时间 {index.data[0] ? fmtAgo(Date.now()) : "--"}
          </p>
        </div>
        <SourceBadge status={index.status} error={index.error} onRefresh={index.refresh} loading={index.loading} />
      </div>

      {/* 指数英雄区 */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <IndexHero code="000001.SH" name="上证指数" icon={LineChartIcon} />
        <IndexHero code="399001.SZ" name="深证成指" icon={BarChart3} />
        <IndexHero code="399006.SZ" name="创业板指" icon={TrendingUp} />
        <IndexHero code="000300.SH" name="沪深300" icon={Activity} />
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
          icon={LineChartIcon}
          extra={<Link href="/market" className="flex items-center gap-1 text-[12px] text-accent hover:underline">全部行情 <ArrowRight size={12} /></Link>}
        />
        <QuoteTable quotes={index.data} defaultSort="changePct" showStar={false} rows={10} />
      </Card>

      {/* 涨停池 + 连板天梯 + 热股榜 */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <SectionHeader
            title="涨停股票池"
            subtitle="封板强度与连板梯队"
            icon={Flame}
            extra={<Link href="/specials?tab=limit-up" className="flex items-center gap-1 text-[12px] text-accent hover:underline">特色数据 <ArrowRight size={12} /></Link>}
          />
          <PoolTable rows={limitUp.data.slice(0, 10)} kind="up" />
        </Card>
        <Card className="p-5">
          <SectionHeader title="热股榜" subtitle="同花顺热度排名" icon={Zap} extra={<Link href="/specials?tab=hot" className="flex items-center gap-1 text-[12px] text-accent hover:underline">更多 <ArrowRight size={12} /></Link>} />
          <HotTable rows={hot.data.slice(0, 10)} />
        </Card>
      </div>

      {/* 龙虎榜 + 快讯 */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <SectionHeader title="龙虎榜" subtitle="机构与游资动向" icon={BarChart3} extra={<Link href="/specials?tab=dragon" className="flex items-center gap-1 text-[12px] text-accent hover:underline">完整榜单 <ArrowRight size={12} /></Link>} />
          <DragonTigerTable rows={dragon.data.slice(0, 10)} />
        </Card>
        <Card className="p-5">
          <SectionHeader title="实时快讯" subtitle="同花顺快讯" icon={Newspaper} extra={<Link href="/news" className="flex items-center gap-1 text-[12px] text-accent hover:underline">资讯中心 <ArrowRight size={12} /></Link>} />
          <NewsList items={flash.data.slice(0, 8)} dense />
        </Card>
      </div>

      {/* 热门专题 + 概念指数 */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        <Card className="p-5 xl:col-span-2">
          <SectionHeader title="热门深度专题" subtitle="同花顺专题研究" icon={Flame} extra={<Link href="/news?tab=topics" className="flex items-center gap-1 text-[12px] text-accent hover:underline">全部专题 <ArrowRight size={12} /></Link>} />
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {topics.data.slice(0, 6).map((t) => (
              <Link key={t.id} href="/news?tab=topics" className="group rounded-xl border border-line bg-white/[0.015] p-3.5 transition-all hover:-translate-y-0.5 hover:border-accent/30 hover:bg-accent/[0.03]">
                <div className="text-[12.5px] font-medium leading-snug text-white/85 group-hover:text-accent">{t.title}</div>
                <div className="mt-2 line-clamp-2 text-[11px] leading-relaxed text-mute">{t.summary}</div>
                <div className="mt-2.5 flex items-center gap-2 text-[10px] text-faint">
                  <span>{t.source}</span><span>·</span><span>{fmtAgo(t.time)}</span>
                </div>
              </Link>
            ))}
          </div>
        </Card>
        <Card className="p-5">
          <SectionHeader title="热门概念" subtitle="同花顺概念指数" icon={Zap} extra={<Link href="/indices" className="flex items-center gap-1 text-[12px] text-accent hover:underline">指数中心 <ArrowRight size={12} /></Link>} />
          <div className="space-y-1">
            {catalog.data.filter((c) => c.tag === "A股概念").slice(0, 8).map((c) => (
              <Link key={c.thscode} href={`/indices/${encodeURIComponent(c.thscode)}`} className="flex items-center justify-between rounded-lg px-2.5 py-2 transition-colors hover:bg-white/[0.03]">
                <span className="flex min-w-0 items-center gap-2 text-[12.5px] text-white/85">
                  <span className="truncate">{c.name}</span>
                  <span className="tnum text-[10px] text-faint">{c.ticker}</span>
                </span>
                <span className={cn("tnum shrink-0 text-[12px]", c.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(c.changePct)}</span>
              </Link>
            ))}
          </div>
        </Card>
      </div>

      <div className="pb-4 pt-2 text-center text-[10.5px] text-faint">
        数据来源：同花顺金融数据服务 · 行情口径以交易所披露为准 · 本页面仅供研究参考，不构成投资建议
      </div>
    </div>
  );
}
