"use client";

import React from "react";
import { Flame, TrendingUp, AlertTriangle, Activity, Zap, BarChart3, Gauge, Crosshair, Radar } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtMoney, fmtPct, fmtPrice, fmtTime } from "@/lib/format";
import { Card, PageHeader, SectionHeader, SourceBadge, Badge, ProgressBar, Tabs } from "@/components/ui";
import { LineChart } from "@/components/charts";
import { PoolTable, HotTable, DragonTigerTable } from "@/components/tables";
import {
  useLimitStats, useLimitUpPool, useLimitDownPool, useLimitBreakPool, useLimitLadder,
  useDragonTiger, useHotList, useAbnormalMonitor, useAuctionSnapshot, useAuctionOpportunities,
  useSkyrocket, useChipShape, useTurnoverPrediction, useDragonTigerDepartments, useAnomalyList,
} from "@/lib/queries";
import Link from "next/link";

const TABS = [
  { key: "limit", label: "涨停统计", icon: TrendingUp },
  { key: "pools", label: "涨跌停池", icon: Flame },
  { key: "ladder", label: "连板天梯", icon: Gauge },
  { key: "dragon", label: "龙虎榜", icon: BarChart3 },
  { key: "hot", label: "热股榜", icon: Zap },
  { key: "abnormal", label: "异动监控", icon: AlertTriangle },
  { key: "auction", label: "竞价筛选", icon: Crosshair },
  { key: "chip", label: "筹码形态", icon: Radar },
  { key: "prediction", label: "成交额预测", icon: Activity },
  { key: "skyrocket", label: "飙升榜", icon: Zap },
  { key: "opportunities", label: "竞价机会", icon: Crosshair },
  { key: "departments", label: "营业部龙虎榜", icon: BarChart3 },
  { key: "anomalies", label: "异动分析", icon: AlertTriangle },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function SpecialsPage() {
  const [tab, setTab] = React.useState<TabKey>("limit");
  const [limitBoard, setLimitBoard] = React.useState<"all" | "main" | "gem" | "star">("all");

  const stats = useLimitStats({ refreshMs: 30000 });
  const limitUp = useLimitUpPool({ refreshMs: 30000 });
  const limitDown = useLimitDownPool();
  const limitBreak = useLimitBreakPool();
  const ladder = useLimitLadder();
  const dragon = useDragonTiger(limitBoard);
  const hot = useHotList("day");
  const abnormal = useAbnormalMonitor();
  const auction = useAuctionSnapshot(["600519.SH", "300750.SZ", "000858.SZ", "601318.SH"]);
  const chip = useChipShape();
  const prediction = useTurnoverPrediction();
  const skyrocket = useSkyrocket();
  const opportunities = useAuctionOpportunities();
  const departments = useDragonTigerDepartments();
  const anomalyList = useAnomalyList();

  const s = stats.data;

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "特色数据" }]}
        title="市场特色数据"
        subtitle="涨停统计 · 连板天梯 · 龙虎榜 · 热股榜 · 异动监控 · 竞价 · 筹码 · 预测"
        extra={<SourceBadge status={stats.status} error={stats.error} onRefresh={stats.refresh} loading={stats.loading} />}
      />

      <Tabs
        tabs={TABS.map((t) => ({ key: t.key as string, label: t.label }))}
        active={tab}
        onChange={(k) => setTab(k as TabKey)}
      />

      {/* 涨停统计 */}
      {tab === "limit" && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.4fr_1fr]">
          <Card className="p-5">
            <SectionHeader title="涨停统计" subtitle="当日涨停 / 跌停 / 炸板" icon={TrendingUp} />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { l: "涨停", v: s.limitUpCount, tone: "up" },
                { l: "炸板", v: s.openCount, tone: "gold" },
                { l: "触及涨停", v: s.touchedCount, tone: "accent" },
                { l: "封板率", v: `${s.sealRate.toFixed(1)}%`, tone: "violet" },
              ].map((x) => (
                <div key={x.l} className="rounded-xl border border-line bg-white/[0.02] p-4">
                  <div className="text-[10.5px] text-faint">{x.l}</div>
                  <div className={cn("tnum mt-1 text-[22px] font-bold", x.tone === "up" ? "text-up" : x.tone === "gold" ? "text-gold" : x.tone === "accent" ? "text-accent" : "text-violet")}>{x.v}</div>
                </div>
              ))}
            </div>
            <div className="mt-5">
              <div className="mb-2 text-[11.5px] text-mute">连板档位分布</div>
              <div className="space-y-2.5">
                {s.levels.map((l) => (
                  <div key={l.level} className="flex items-center gap-3">
                    <span className="w-12 shrink-0 text-[11px] text-mute">{l.level}</span>
                    <ProgressBar value={l.count} max={Math.max(...s.levels.map((x) => x.count), 1)} tone={l.level === "首板" ? "accent" : "up"} className="flex-1" />
                    <span className="tnum w-6 shrink-0 text-right text-[11.5px] text-white/85">{l.count}</span>
                  </div>
                ))}
              </div>
            </div>
          </Card>
          <Card className="p-5">
            <SectionHeader title="精确板数" subtitle="2 板及以上" icon={Gauge} />
            <div className="space-y-2">
              {s.exactBoards.slice(0, 8).map((b) => (
                <div key={b.boards} className="flex items-center justify-between rounded-lg border border-line bg-white/[0.02] px-3.5 py-2.5">
                  <span className="flex items-center gap-2 text-[13px] text-white/85">
                    <Badge tone={b.boards >= 4 ? "gold" : b.boards >= 3 ? "up" : "accent"}>{b.boards} 板</Badge>
                  </span>
                  <span className="tnum text-[14px] font-semibold text-white/90">{b.count} 家</span>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {/* 涨跌停池 */}
      {tab === "pools" && (
        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
            <span className="text-[14px] font-semibold text-white/90">涨停 / 跌停 / 炸板股票池</span>
          </div>
          <div className="grid grid-cols-1 gap-0 lg:grid-cols-3">
            <div className="border-b border-line lg:border-b-0 lg:border-r">
              <div className="border-b border-line/60 px-4 py-2.5 text-[11.5px] font-semibold text-up">涨停 · {limitUp.data.length}</div>
              <PoolTable rows={limitUp.data.slice(0, 10)} kind="up" />
            </div>
            <div className="border-b border-line lg:border-b-0 lg:border-r">
              <div className="border-b border-line/60 px-4 py-2.5 text-[11.5px] font-semibold text-down">跌停 · {limitDown.data.length}</div>
              <PoolTable rows={limitDown.data.slice(0, 10)} kind="down" />
            </div>
            <div>
              <div className="border-b border-line/60 px-4 py-2.5 text-[11.5px] font-semibold text-gold">炸板 · {limitBreak.data.length}</div>
              <PoolTable rows={limitBreak.data.slice(0, 10)} kind="break" />
            </div>
          </div>
        </Card>
      )}

      {/* 连板天梯 */}
      {tab === "ladder" && (
        <Card className="p-5">
          <SectionHeader title="连板天梯" subtitle="连续涨停梯队" icon={Gauge} />
          <div className="flex flex-wrap gap-2.5">
            {ladder.data.map((r, i) => (
              <div key={`${r.thscode}-${i}`} className="flex items-center gap-3 rounded-xl border border-line bg-white/[0.02] px-4 py-3">
                <span className={cn("tnum flex h-10 w-10 items-center justify-center rounded-xl text-[15px] font-bold", r.continueDays >= 3 ? "bg-gold/15 text-gold" : r.continueDays >= 2 ? "bg-up/15 text-up" : "bg-accent/10 text-accent")}>
                  {r.continueDays || "—"}
                </span>
                <div className="min-w-0">
                  <div className="truncate text-[12.5px] text-white/85">{r.name}</div>
                  <div className="tnum text-[10px] text-faint">{r.thscode} · {r.limitTime}</div>
                </div>
                <span className="tnum ml-2 text-[12px] text-white/90">{fmtPrice(r.last)}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* 龙虎榜 */}
      {tab === "dragon" && (
        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
            <span className="text-[14px] font-semibold text-white/90">龙虎榜</span>
            <div className="flex gap-2">
              {(["all", "main", "gem", "star"] as const).map((k) => (
                <button key={k} onClick={() => setLimitBoard(k)} className={cn("rounded-lg px-3 py-1.5 text-[11.5px] transition-colors", limitBoard === k ? "bg-accent/15 text-accent" : "text-mute hover:bg-white/5 hover:text-white/85")}>
                  {k === "all" ? "全部" : k === "main" ? "主板" : k === "gem" ? "创业板" : "科创板"}
                </button>
              ))}
            </div>
          </div>
          <DragonTigerTable rows={dragon.data} />
        </Card>
      )}

      {/* 热股榜 */}
      {tab === "hot" && (
        <Card className="overflow-hidden p-0">
          <div className="border-b border-line px-5 py-3.5"><span className="text-[14px] font-semibold text-white/90">热股榜</span></div>
          <HotTable rows={hot.data} />
        </Card>
      )}

      {/* 异动监控 */}
      {tab === "abnormal" && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {abnormal.data.map((a, i) => (
            <Link key={`${a.thscode}-${i}`} href={`/stock/${encodeURIComponent(a.thscode)}`} className="rounded-2xl border border-line bg-white/[0.02] p-4 transition-all hover:-translate-y-0.5 hover:border-accent/30">
              <div className="flex items-center justify-between">
                <Badge tone="gold">{a.monitorLabel || "异动"}</Badge>
                <span className="tnum text-[10px] text-faint">{a.startTime}</span>
              </div>
              <div className="mt-2 text-[13.5px] font-semibold text-white/90">{a.name}</div>
              <div className="tnum mt-0.5 text-[10.5px] text-faint">{a.thscode}</div>
              <p className="mt-2 line-clamp-2 text-[11.5px] leading-relaxed text-mute">{a.reason}</p>
              <div className="mt-2 flex items-center justify-between">
                <span className={cn("tnum text-[12px] font-semibold", a.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(a.changePct)}</span>
                <span className="tnum text-[11px] text-mute">{fmtPrice(a.last)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* 竞价筛选 */}
      {tab === "auction" && (
        <Card className="p-5">
          <SectionHeader title="集合竞价机会" subtitle="竞价异动名单" icon={Crosshair} />
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
            {auction.data.map((a) => (
              <div key={a.thscode} className="rounded-xl border border-line bg-white/[0.02] p-3.5">
                <div className="truncate text-[12.5px] font-medium text-white/85">{a.name}</div>
                <div className="tnum mt-1 text-[22px] font-bold text-white">{fmtPrice(a.last)}</div>
                <div className={cn("tnum mt-0.5 text-[11px]", a.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(a.changePct)}</div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* 筹码形态 */}
      {tab === "chip" && (
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5"><span className="text-[14px] font-semibold text-white/90">筹码形态股票</span></div>
          <div className="max-h-[420px] overflow-auto">
            {chip.data.map((c, i) => (
              <Link key={`${c.thscode}-${i}`} href={`/stock/${encodeURIComponent(c.thscode)}`} className="flex items-center justify-between border-b border-line/50 px-5 py-3 hover:bg-white/[0.03]">
                <div className="min-w-0">
                  <div className="truncate text-[13px] text-white/85">{c.name}</div>
                  <div className="tnum text-[10px] text-faint">{c.thscode}</div>
                </div>
                <Badge tone="violet">{c.monitorLabel || "密集"}</Badge>
              </Link>
            ))}
          </div>
        </Card>
      )}

      {/* 飙升榜 */}
      {tab === "skyrocket" && (
        <Card className="overflow-hidden p-0">
          <div className="border-b border-line px-5 py-3.5"><span className="text-[14px] font-semibold text-white/90">飙升榜</span></div>
          <HotTable rows={skyrocket.data} />
        </Card>
      )}

      {/* 竞价机会筛选 */}
      {tab === "opportunities" && (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {opportunities.data.map((o, i) => (
            <Link key={`${o.thscode}-${i}`} href={`/stock/${encodeURIComponent(o.thscode)}`} className="rounded-2xl border border-line bg-white/[0.02] p-4 transition-all hover:-translate-y-0.5 hover:border-accent/30">
              <div className="flex items-center justify-between">
                <Badge tone="gold">{o.monitorLabel || "竞价"}</Badge>
                <span className="tnum text-[10px] text-faint">{o.startTime}</span>
              </div>
              <div className="mt-2 text-[13.5px] font-semibold text-white/90">{o.name}</div>
              <div className="tnum mt-0.5 text-[10.5px] text-faint">{o.thscode}</div>
              <p className="mt-2 line-clamp-2 text-[11.5px] leading-relaxed text-mute">{o.reason}</p>
              <div className="mt-2 flex items-center justify-between">
                <span className={cn("tnum text-[12px] font-semibold", o.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(o.changePct)}</span>
                <span className="tnum text-[11px] text-mute">{fmtPrice(o.last)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* 营业部龙虎榜 */}
      {tab === "departments" && (
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5"><span className="text-[14px] font-semibold text-white/90">营业部龙虎榜</span><span className="tnum text-[11px] text-faint">{departments.data.length} 条</span></div>
          <DragonTigerTable rows={departments.data} />
        </Card>
      )}

      {/* 异动分析列表 */}
      {tab === "anomalies" && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
          {anomalyList.data.map((a, i) => (
            <Link key={`${a.thscode}-${i}`} href={`/stock/${encodeURIComponent(a.thscode)}`} className="rounded-2xl border border-line bg-white/[0.02] p-4 transition-all hover:-translate-y-0.5 hover:border-accent/30">
              <div className="flex items-center justify-between">
                <Badge tone="accent">{a.monitorLabel || a.monitorType || "异动"}</Badge>
                <span className="tnum text-[10px] text-faint">{a.startTime}</span>
              </div>
              <div className="mt-2 text-[13.5px] font-semibold text-white/90">{a.name}</div>
              <div className="tnum mt-0.5 text-[10.5px] text-faint">{a.thscode}</div>
              <p className="mt-2 line-clamp-2 text-[11.5px] leading-relaxed text-mute">{a.reason || "—"}</p>
              <div className="mt-2 flex items-center justify-between">
                <span className={cn("tnum text-[12px] font-semibold", a.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(a.changePct)}</span>
                <span className="tnum text-[11px] text-mute">{fmtPrice(a.last)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}

      {/* 成交额预测 */}
      {tab === "prediction" && (
        <Card className="p-5">
          <SectionHeader title="全市场成交额预测" subtitle="分时 · 预测 vs 实际" icon={Activity} extra={<span className="tnum text-[11px] text-faint">{prediction.data.length} 点</span>} />
          <LineChart
            series={[
              { name: "预测", color: "#22d3ee", data: prediction.data.map((d) => ({ time: d.time, value: d.predicted })), fill: true },
              { name: "实际", color: "#f5a623", data: prediction.data.map((d) => ({ time: d.time, value: d.actual })) },
            ]}
            height={300}
            yFmt={(v) => fmtMoney(v)}
            xFmt={(t) => fmtTime(t)}
          />
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { l: "预测全天", v: fmtMoney(prediction.data[prediction.data.length - 1]?.predicted ?? 0) },
              { l: "实际", v: fmtMoney(prediction.data[prediction.data.length - 1]?.actual ?? 0) },
              { l: "上界", v: fmtMoney(prediction.data[prediction.data.length - 1]?.upper ?? 0) },
              { l: "下界", v: fmtMoney(prediction.data[prediction.data.length - 1]?.lower ?? 0) },
            ].map((x) => (
              <div key={x.l} className="rounded-xl border border-line bg-white/[0.02] p-3"><div className="text-[10.5px] text-faint">{x.l}</div><div className="tnum mt-1 text-[14px] font-semibold text-white/90">{x.v}</div></div>
            ))}
          </div>
        </Card>
      )}

      <div className="pb-4 text-center text-[10.5px] text-faint">数据来源：同花顺金融数据服务 · 不构成投资建议</div>
    </div>
  );
}
