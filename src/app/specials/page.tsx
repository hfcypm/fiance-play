"use client";

import React from "react";
import Link from "next/link";
import { Flame, TrendingUp, AlertTriangle, Activity, Zap, BarChart3, Gauge, Crosshair, Radar, Search, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtMoney, fmtPct, fmtPrice, fmtTime, fmtDateTime } from "@/lib/format";
import { Card, PageHeader, SectionHeader, SourceBadge, Badge, ProgressBar, Tabs, LiveGate } from "@/components/ui";
import { LineChart } from "@/components/charts";
import { PoolTable, HotTable, DragonTigerTable } from "@/components/tables";
import {
  useLimitStats, useLimitUpPool, useLimitDownPool, useLimitBreakPool, useLimitLadder,
  useDragonTiger, useHotList, useAbnormalMonitor, useAuctionSnapshot, useAuctionOpportunities,
  useSkyrocket, useChipShape, useTurnoverPrediction, useDragonTigerDepartments, useAnomalyList,
  useLatestTradingDay, dateToShanghaiMs, useDragonTigerClassic, useAuctionBenchmark,
  useAuctionOpportunityDates, useHotListHistory, useHotRankTrend, useStockQuotes,
} from "@/lib/queries";
import { mergeHotQuotes } from "@/lib/normalize";

const TABS = [
  { key: "limit", label: "涨停统计", icon: TrendingUp },
  { key: "pools", label: "涨跌停池", icon: Flame },
  { key: "ladder", label: "连板天梯", icon: Gauge },
  { key: "dragon", label: "龙虎榜", icon: BarChart3 },
  { key: "hot", label: "热股榜", icon: Zap },
  { key: "abnormal", label: "异动监控", icon: AlertTriangle },
  { key: "auction", label: "竞价风向", icon: Crosshair },
  { key: "chip", label: "筹码形态", icon: Radar },
  { key: "prediction", label: "成交额预测", icon: Activity },
  { key: "skyrocket", label: "飙升榜", icon: Zap },
  { key: "opportunities", label: "竞价机会", icon: Crosshair },
  { key: "departments", label: "营业部龙虎榜", icon: BarChart3 },
  { key: "anomalies", label: "异动分析", icon: AlertTriangle },
] as const;

type TabKey = (typeof TABS)[number]["key"];
const TAG_OPTIONS = [
  { code: "LIMIT_UP", label: "涨停" },
  { code: "LIMIT_DOWN", label: "跌停" },
  { code: "SHARP_RISE", label: "大涨" },
  { code: "SHARP_FALL", label: "大跌" },
  { code: "RAPID_RALLY", label: "快速拉升" },
  { code: "RAPID_DECLINE", label: "快速下挫" },
];

function shiftDate(yyyyMmDd: string, days: number): string {
  const t = Date.parse(`${yyyyMmDd}T00:00:00Z`);
  if (!Number.isFinite(t)) return yyyyMmDd;
  return new Date(t + days * 86400_000).toISOString().slice(0, 10);
}

export default function SpecialsPage() {
  const [tab, setTab] = React.useState<TabKey>("limit");
  const latestDay = useLatestTradingDay();
  const [poolDate, setPoolDate] = React.useState("");
  React.useEffect(() => { if (!poolDate && latestDay) setPoolDate(latestDay); }, [latestDay, poolDate]);
  React.useEffect(() => {
    if (typeof window === "undefined") return;
    const sp = new URLSearchParams(window.location.search);
    const t = sp.get("tab");
    if (t && TABS.some((x) => x.key === t)) setTab(t as TabKey);
    const dept = sp.get("dept");
    if (dept) { setDeptId(dept); setTab("departments"); }
  }, []);

  const poolDateMs = poolDate ? dateToShanghaiMs(poolDate) : undefined;
  const stats = useLimitStats(poolDate || undefined, { refreshMs: 60000 });
  const limitUp = useLimitUpPool(poolDateMs);
  const limitDown = useLimitDownPool(poolDateMs);
  const limitBreak = useLimitBreakPool(poolDateMs);
  const ladder = useLimitLadder();

  const [boardType, setBoardType] = React.useState("all");
  const dragon = useDragonTiger(boardType);

  const [hotPeriod, setHotPeriod] = React.useState("day");
  const [hotHistoryDate, setHotHistoryDate] = React.useState("");
  const hot = useHotList(hotPeriod);
  const hotHist = useHotListHistory(hotHistoryDate);
  const activeHotState = hotHistoryDate ? hotHist : hot;
  const hotCodes = activeHotState.data.slice(0, 50).map((h) => h.thscode);
  const hotQuotes = useStockQuotes(hotCodes);
  const hotMerged = mergeHotQuotes(activeHotState.data, hotQuotes.data);
  const [trendStock, setTrendStock] = React.useState<{ code: string; name: string } | null>(null);
  const hotTrend = useHotRankTrend(trendStock?.code ?? "");

  const [abState, setAbState] = React.useState("current");
  const abnormal = useAbnormalMonitor(abState);

  const benchmark = useAuctionBenchmark();
  const auctionCodes = benchmark.data.slice(0, 12).map((b) => b.thscode);
  const auction = useAuctionSnapshot(auctionCodes);

  const chip = useChipShape();
  const prediction = useTurnoverPrediction();
  const [skyPeriod, setSkyPeriod] = React.useState("hour");
  const skyrocket = useSkyrocket(skyPeriod);
  const skyCodes = skyrocket.data.slice(0, 50).map((h) => h.thscode);
  const skyQuotes = useStockQuotes(skyCodes);
  const skyMerged = mergeHotQuotes(skyrocket.data, skyQuotes.data);

  const oppDates = useAuctionOpportunityDates();
  const [oppDate, setOppDate] = React.useState("");
  React.useEffect(() => { if (!oppDate && oppDates.data.length) setOppDate(oppDates.data[0]); }, [oppDates.data, oppDate]);
  const opportunities = useAuctionOpportunities(oppDate || undefined);

  const [deptInput, setDeptInput] = React.useState("");
  const [deptId, setDeptId] = React.useState("Q1218139C1");
  const deptHistory = useDragonTigerDepartments(deptId);
  const deptClassic = useDragonTigerClassic(deptId);

  const [tagSet, setTagSet] = React.useState<string[]>([]);
  const toggleTag = (c: string) => setTagSet((prev) => (prev.includes(c) ? prev.filter((x) => x !== c) : [...prev, c]));
  const anomalyList = useAnomalyList(tagSet.join(","));

  const s = stats.data;

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "特色数据" }]}
        title="市场特色数据"
        subtitle="涨停强度 · 连板天梯 · 龙虎榜 · 热度榜 · 竞价风向标 · 营业部追踪（全部实时接口）"
        extra={<SourceBadge status={stats.status} error={stats.error} onRefresh={stats.refresh} loading={stats.loading} />}
      />

      <Tabs tabs={TABS.map((t) => ({ key: t.key as string, label: t.label }))} active={tab} onChange={(k) => setTab(k as TabKey)} />

      {(tab === "limit" || tab === "pools") && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-line bg-white/[0.02] px-4 py-3 text-[12px]">
          <span className="text-faint">交易日期：</span>
          <input type="date" value={poolDate} onChange={(e) => setPoolDate(e.target.value)} className="rounded-lg border border-line bg-ink-900 px-2.5 py-1.5 text-white" />
          <button onClick={() => setPoolDate(shiftDate(poolDate, -1))} className="rounded-lg border border-line px-2.5 py-1 text-mute hover:text-white">前一天</button>
          <button onClick={() => setPoolDate(shiftDate(poolDate, 1))} className="rounded-lg border border-line px-2.5 py-1 text-mute hover:text-white">后一天</button>
          <button onClick={() => setPoolDate(latestDay)} className="rounded-lg border border-accent/30 bg-accent/10 px-2.5 py-1 text-accent">最近交易日（{latestDay}）</button>
          <span className="text-[11px] text-faint">非交易日不传日期会回退自然日导致空池，已默认锁定最近交易日</span>
        </div>
      )}

      {tab === "limit" && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.4fr_1fr]">
          <Card className="p-5">
            <SectionHeader title={`涨停统计（${s.date || poolDate}）`} subtitle="当日涨停 / 炸板 / 触板与封板率" icon={TrendingUp} />
            <LiveGate state={stats} height={180}>
              {() => (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                      { l: "涨停家数", v: s.limitUpCount, cls: "text-up" },
                      { l: "炸板家数", v: s.openCount, cls: "text-gold" },
                      { l: "触及涨停", v: s.touchedCount, cls: "text-accent" },
                      { l: "封板率", v: `${s.sealRate.toFixed(1)}%`, cls: "text-violet" },
                    ].map((x) => (
                      <div key={x.l} className="rounded-xl border border-line bg-white/[0.02] p-4">
                        <div className="text-[10.5px] text-faint">{x.l}</div>
                        <div className={cn("tnum mt-1 text-[22px] font-bold", x.cls)}>{x.v}</div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-5 space-y-2.5">
                    <div className="text-[11.5px] text-mute">连板档位分布</div>
                    {s.levels.map((l) => (
                      <div key={l.level} className="flex items-center gap-3">
                        <span className="w-20 shrink-0 text-[11px] text-mute">{l.level}</span>
                        <ProgressBar value={l.count} max={Math.max(...s.levels.map((x) => x.count), 1)} tone={l.level === "首板" ? "accent" : "up"} className="flex-1" />
                        <span className="tnum w-8 shrink-0 text-right text-[11.5px] text-white/85">{l.count}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </LiveGate>
          </Card>
          <Card className="p-5">
            <SectionHeader title="精确连板梯队" subtitle="各板数股票家数" icon={Gauge} />
            <LiveGate state={stats} emptyCheck={(d) => !d.exactBoards.length} height={160}>
              {(d) => (
                <div className="max-h-80 space-y-2 overflow-auto">
                  {d.exactBoards.map((b) => (
                    <div key={b.boards} className="flex items-center justify-between rounded-lg border border-line bg-white/[0.02] px-3.5 py-2.5">
                      <Badge tone={b.boards >= 4 ? "gold" : b.boards >= 3 ? "up" : "accent"}>{b.boards} 连板</Badge>
                      <span className="tnum text-[14px] font-semibold text-white/90">{b.count} 家</span>
                    </div>
                  ))}
                </div>
              )}
            </LiveGate>
          </Card>
        </div>
      )}

      {tab === "pools" && (
        <div className="space-y-4">
          <Card className="overflow-hidden p-0">
            <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
              <span className="text-[14px] font-semibold text-up">涨停股票池</span>
              <SourceBadge status={limitUp.status} error={limitUp.error} onRefresh={limitUp.refresh} loading={limitUp.loading} />
            </div>
            <LiveGate state={limitUp} emptyCheck={(d) => !d.length} emptyTitle={`${poolDate} 涨停池为空`} emptyHint="当日无涨停数据或非交易日，可切换上方日期。" height={140}>
              {(rows) => <PoolTable rows={rows} kind="up" />}
            </LiveGate>
          </Card>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Card className="overflow-hidden p-0">
              <div className="border-b border-line px-5 py-3.5 text-[13px] font-semibold text-down">跌停股票池（{limitDown.data.length}）</div>
              <LiveGate state={limitDown} emptyCheck={(d) => !d.length} emptyTitle="当日无跌停股票" height={120}>
                {(rows) => <PoolTable rows={rows.slice(0, 30)} kind="down" />}
              </LiveGate>
            </Card>
            <Card className="overflow-hidden p-0">
              <div className="border-b border-line px-5 py-3.5 text-[13px] font-semibold text-gold">炸板股票池（{limitBreak.data.length}）</div>
              <LiveGate state={limitBreak} emptyCheck={(d) => !d.length} emptyTitle="当日无炸板股票" height={120}>
                {(rows) => <PoolTable rows={rows.slice(0, 30)} kind="break" />}
              </LiveGate>
            </Card>
          </div>
        </div>
      )}

      {tab === "ladder" && (
        <Card className="p-5">
          <SectionHeader title="连板天梯" subtitle="近 30 日连板梯队（按日期与板数排列）" icon={Gauge} extra={<SourceBadge status={ladder.status} error={ladder.error} onRefresh={ladder.refresh} loading={ladder.loading} />} />
          <LiveGate state={ladder} emptyCheck={(d) => !d.length} height={200}>
            {(rows) => {
              const byDate = new Map<string, typeof rows>();
              for (const r of rows) {
                const d = r.tradeDate || r.limitTime;
                if (!byDate.has(d)) byDate.set(d, []);
                byDate.get(d)!.push(r);
              }
              return (
                <div className="max-h-[600px] space-y-5 overflow-auto pr-1">
                  {Array.from(byDate.entries()).map(([date, list]) => (
                    <div key={date}>
                      <div className="mb-2 flex items-center gap-2 text-[12px] font-semibold text-white/85">
                        <Badge tone="gold">{date}</Badge>
                        <span className="text-[11px] font-normal text-faint">最高 {Math.max(...list.map((x) => x.continueDays))} 板 · 共 {list.length} 只连板股</span>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {list.map((r, i) => (
                          <Link key={`${r.thscode}-${i}`} href={`/stock/${encodeURIComponent(r.thscode)}`} className="flex items-center gap-2 rounded-xl border border-line bg-white/[0.02] px-3 py-2 transition-colors hover:border-accent/30">
                            <span className={cn("tnum flex h-7 w-7 items-center justify-center rounded-lg text-[12px] font-bold", r.continueDays >= 5 ? "bg-gold/15 text-gold" : r.continueDays >= 3 ? "bg-up/15 text-up" : "bg-accent/10 text-accent")}>{r.continueDays}</span>
                            <div>
                              <div className="text-[12px] text-white/90">{r.name}</div>
                              <div className="tnum text-[10px] text-faint">{r.thscode}</div>
                            </div>
                          </Link>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              );
            }}
          </LiveGate>
        </Card>
      )}

      {tab === "dragon" && (
        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
            <span className="text-[14px] font-semibold text-white/90">龙虎榜（board_type 白名单）</span>
            <div className="flex gap-2">
              {([["all", "全部"], ["org", "机构榜"], ["hot_money", "游资榜"]] as const).map(([k, label]) => (
                <button key={k} onClick={() => setBoardType(k)} className={cn("rounded-lg px-3 py-1.5 text-[11.5px] transition-colors", boardType === k ? "bg-accent/15 text-accent" : "text-mute hover:bg-white/5 hover:text-white/85")}>{label}</button>
              ))}
            </div>
          </div>
          <LiveGate state={dragon} emptyCheck={(d) => !d.length} height={160}>
            {(rows) => <DragonTigerTable rows={rows} />}
          </LiveGate>
        </Card>
      )}

      {tab === "hot" && (
        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
            <div>
              <span className="text-[14px] font-semibold text-white/90">热股榜</span>
              <span className="ml-2 text-[11px] text-faint">点击任意行查看近 14 日热度排名走势</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Tabs size="sm" tabs={[{ key: "day", label: "24小时榜" }, { key: "hour", label: "小时榜" }]} active={hotPeriod} onChange={(k) => { setHotPeriod(k); setHotHistoryDate(""); }} />
              <input type="date" value={hotHistoryDate} onChange={(e) => setHotHistoryDate(e.target.value)} title="查询历史热股榜（一年内）" className="rounded-lg border border-line bg-ink-900 px-2 py-1 text-[12px] text-white" />
              {hotHistoryDate && <button onClick={() => setHotHistoryDate("")} className="text-[11px] text-accent">返回实时</button>}
            </div>
          </div>
          <LiveGate state={activeHotState} emptyCheck={(d) => !d.length} height={200}>
            {() => (
              <div onClick={(e) => {
                const tr = (e.target as HTMLElement).closest("tr");
                if (!tr) return;
                const link = tr.querySelector('a[href^="/stock/"]');
                if (link) {
                  const code = decodeURIComponent(link.getAttribute("href")!.split("/stock/")[1] ?? "");
                  const item = hotMerged.find((h) => h.thscode === code);
                  if (item) setTrendStock({ code: item.thscode, name: item.name });
                }
              }}>
                <HotTable rows={hotMerged} />
              </div>
            )}
          </LiveGate>
        </Card>
      )}

      {tab === "skyrocket" && (
        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
            <span className="text-[14px] font-semibold text-white/90">飙升榜</span>
            <Tabs size="sm" tabs={[{ key: "hour", label: "小时飙升" }, { key: "day", label: "日飙升" }]} active={skyPeriod} onChange={setSkyPeriod} />
          </div>
          <LiveGate state={skyrocket} emptyCheck={(d) => !d.length} height={160}>
            {() => <HotTable rows={skyMerged} />}
          </LiveGate>
        </Card>
      )}

      {tab === "abnormal" && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <Tabs size="sm" tabs={[{ key: "current", label: "当前异动监控" }, { key: "history", label: "历史异动监控" }]} active={abState} onChange={setAbState} />
            <SourceBadge status={abnormal.status} error={abnormal.error} onRefresh={abnormal.refresh} loading={abnormal.loading} />
          </div>
          <LiveGate state={abnormal} emptyCheck={(d) => !d.length} height={160}>
            {(rows) => (
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
                {rows.map((a, i) => (
                  <Link key={`${a.thscode}-${i}`} href={`/stock/${encodeURIComponent(a.thscode)}`} className="rounded-2xl border border-line bg-white/[0.02] p-4 transition-all hover:-translate-y-0.5 hover:border-accent/30">
                    <div className="flex items-center justify-between">
                      <Badge tone={a.monitorType === 2 ? "violet" : "gold"}>{a.monitorLabel || "监控"}</Badge>
                      <span className="tnum text-[10.5px] text-faint">{a.startTime}</span>
                    </div>
                    <div className="mt-2 text-[13.5px] font-semibold text-white/90">{a.name || a.thscode}</div>
                    <div className="tnum mt-0.5 text-[10.5px] text-faint">{a.thscode}{a.endTime ? ` · 监控至 ${a.endTime}` : ""}</div>
                    {a.reason && <p className="mt-2 line-clamp-2 text-[11.5px] text-mute">{a.reason}</p>}
                  </Link>
                ))}
              </div>
            )}
          </LiveGate>
        </div>
      )}

      {tab === "auction" && (
        <div className="space-y-4">
          <Card className="overflow-hidden p-0">
            <div className="border-b border-line px-5 py-3.5"><span className="text-[14px] font-semibold text-white/90">短线风向标竞价基准</span></div>
            <LiveGate state={benchmark} emptyCheck={(d) => !d.length} height={140}>
              {(rows) => (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-[12px]">
                    <thead><tr className="border-b border-line text-left text-faint"><th className="px-4 py-2.5">名称 / 代码</th><th className="px-4 py-2.5 text-right">竞价涨幅</th><th className="px-4 py-2.5 text-left">题材标签</th></tr></thead>
                    <tbody>
                      {rows.map((r) => (
                        <tr key={r.thscode} className="border-b border-line/50">
                          <td className="px-4 py-2.5"><Link href={`/stock/${encodeURIComponent(r.thscode)}`} className="font-medium text-white/90 hover:text-accent">{r.name}</Link><div className="tnum text-[10px] text-faint">{r.thscode}</div></td>
                          <td className={cn("tnum px-4 py-2.5 text-right font-semibold", r.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(r.changePct)}</td>
                          <td className="px-4 py-2.5 text-mute">{r.heat}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </LiveGate>
          </Card>
          <Card className="p-5">
            <SectionHeader title="风向标集合竞价成交快照" subtitle="上方风向标个股的竞价价格与成交（stage=final）" icon={Crosshair} />
            <LiveGate state={auction} emptyCheck={(d) => !d.length} height={100}>
              {(rows) => (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {rows.map((a) => (
                    <Link key={a.thscode} href={`/stock/${encodeURIComponent(a.thscode)}`} className="rounded-xl border border-line bg-white/[0.02] p-3.5 hover:border-accent/30">
                      <div className="truncate text-[12px] text-white/85">{a.thscode}</div>
                      <div className="tnum mt-1 text-[18px] font-bold text-white">{fmtPrice(a.last)}</div>
                      <div className={cn("tnum text-[11px]", a.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(a.changePct)} · {fmtMoney(a.amount)}</div>
                    </Link>
                  ))}
                </div>
              )}
            </LiveGate>
          </Card>
        </div>
      )}

      {tab === "opportunities" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2 text-[12px]">
            <span className="text-faint">竞价机会日期（来自可选交易日接口）：</span>
            <select value={oppDate} onChange={(e) => setOppDate(e.target.value)} className="rounded-lg border border-line bg-ink-900 px-3 py-1.5 text-white">
              {oppDates.data.map((d) => <option key={d} value={d}>{d}</option>)}
            </select>
            <SourceBadge status={opportunities.status} error={opportunities.error} onRefresh={opportunities.refresh} loading={opportunities.loading} />
          </div>
          <LiveGate state={opportunities} emptyCheck={(d) => !d.length} emptyTitle="所选日期暂无竞价机会记录" height={160}>
            {(rows) => (
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
                {rows.map((o, i) => (
                  <Link key={`${o.thscode}-${i}`} href={`/stock/${encodeURIComponent(o.thscode)}`} className="rounded-2xl border border-line bg-white/[0.02] p-4 transition-all hover:-translate-y-0.5 hover:border-accent/30">
                    <div className="flex items-center justify-between">
                      <Badge tone="gold">{o.warnName || "竞价机会"}</Badge>
                      <span className="tnum text-[10px] text-faint">{o.warnTime ? fmtTime(o.warnTime) : ""}</span>
                    </div>
                    <div className="mt-2 text-[13.5px] font-semibold text-white/90">{o.name}</div>
                    <div className="tnum mt-0.5 text-[10.5px] text-faint">{o.thscode}</div>
                    <div className="mt-2 flex items-center justify-between text-[12px]">
                      <span className="tnum text-white/85">竞价价 {fmtPrice(o.bidPrice)}</span>
                      <span className={cn("tnum font-semibold", o.bidChangeRatio >= 0 ? "text-up" : "text-down")}>{fmtPct(o.bidChangeRatio)}</span>
                    </div>
                    <div className="mt-1.5 text-[10.5px] text-faint">竞价金额 {fmtMoney(o.bidAmount)}{o.relatedBlock ? ` · 板块 ${o.relatedBlock}` : ""}</div>
                  </Link>
                ))}
              </div>
            )}
          </LiveGate>
        </div>
      )}

      {tab === "departments" && (
        <div className="space-y-4">
          <Card className="p-5">
            <SectionHeader title="查询营业部席位" subtitle="支持任意真实 department_id（如 Q1218139C1、T000027098、THS59）" icon={Search} />
            <div className="flex flex-wrap gap-2">
              <input value={deptInput} onChange={(e) => setDeptInput(e.target.value)} placeholder="输入 department_id 回车查询" onKeyDown={(e) => { if (e.key === "Enter" && deptInput.trim()) setDeptId(deptInput.trim()); }} className="w-72 rounded-xl border border-line bg-ink-900 px-3 py-2 font-mono text-[12px] text-white" />
              <button onClick={() => { if (deptInput.trim()) setDeptId(deptInput.trim()); }} className="rounded-xl bg-accent/15 px-4 py-2 text-[12px] text-accent">查询</button>
              {["Q1218139C1", "THS59", "T000027098"].map((id) => (
                <button key={id} onClick={() => setDeptId(id)} className={cn("rounded-lg px-2.5 py-1.5 font-mono text-[11px]", deptId === id ? "bg-accent/15 text-accent" : "bg-white/5 text-mute")}>{id}</button>
              ))}
            </div>
          </Card>
          <Card className="p-5">
            <SectionHeader title="经典战绩" subtitle={`department_id = ${deptId}`} icon={BarChart3} />
            <LiveGate state={deptClassic} height={90}>
              {(d) => (
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-4 text-[12px]">
                  <div><div className="text-faint">营业部名称</div><div className="mt-1 text-white/90">{d.departmentName || "--"}</div></div>
                  <div><div className="text-faint">代表个股</div><div className="mt-1 text-white/90">{d.stockName ? <Link href={`/stock/${encodeURIComponent(d.thscode)}`} className="text-accent hover:underline">{d.stockName}</Link> : "--"}</div></div>
                  <div><div className="text-faint">连板战绩</div><div className="mt-1 text-gold font-semibold">{d.boardPattern || "--"}</div></div>
                  <div><div className="text-faint">个股代码</div><div className="tnum mt-1 text-white/85">{d.thscode || "--"}</div></div>
                </div>
              )}
            </LiveGate>
          </Card>
          <Card className="overflow-hidden p-0">
            <div className="border-b border-line px-5 py-3.5"><span className="text-[14px] font-semibold text-white/90">历史上榜记录</span></div>
            <LiveGate state={deptHistory} emptyCheck={(d) => !d.length} height={140}>
              {(rows) => (
                <div className="max-h-[440px] overflow-auto">
                  <table className="w-full border-collapse text-[12px]">
                    <thead><tr className="border-b border-line text-left text-faint"><th className="px-4 py-2.5">日期</th><th className="px-4 py-2.5">名称 / 代码</th><th className="px-4 py-2.5 text-right">涨跌幅</th><th className="px-4 py-2.5 text-right">净买入额</th></tr></thead>
                    <tbody>
                      {rows.map((r, i) => (
                        <tr key={`${r.thscode}-${i}`} className="border-b border-line/50">
                          <td className="tnum px-4 py-2.5 text-mute">{r.tradeDate}</td>
                          <td className="px-4 py-2.5"><Link href={`/stock/${encodeURIComponent(r.thscode)}`} className="text-white/90 hover:text-accent">{r.name}</Link><div className="tnum text-[10px] text-faint">{r.thscode}</div></td>
                          <td className={cn("tnum px-4 py-2.5 text-right", r.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(r.changePct)}</td>
                          <td className={cn("tnum px-4 py-2.5 text-right", r.netBuy >= 0 ? "text-up" : "text-down")}>{fmtMoney(r.netBuy)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </LiveGate>
          </Card>
        </div>
      )}

      {tab === "anomalies" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[12px] text-faint">异动类型（OR 关系）：</span>
            {TAG_OPTIONS.map((t) => (
              <button key={t.code} onClick={() => toggleTag(t.code)} className={cn("rounded-lg px-2.5 py-1.5 text-[11.5px] transition-colors", tagSet.includes(t.code) ? "bg-accent/15 text-accent" : "bg-white/5 text-mute hover:text-white/85")}>{t.label}</button>
            ))}
            {tagSet.length > 0 && <button onClick={() => setTagSet([])} className="text-[11px] text-accent">清空</button>}
          </div>
          <LiveGate state={anomalyList} emptyCheck={(d) => !d.length} emptyTitle="今日暂无异动解读记录" emptyHint="anomaly-analysis-list 仅返回当日盘中实时异动解读；非交易时段或收盘后为空属正常。" height={160}>
            {(rows) => (
              <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 xl:grid-cols-3">
                {rows.map((a, i) => (
                  <Link key={`${a.thscode}-${i}`} href={`/stock/${encodeURIComponent(a.thscode)}`} className="rounded-2xl border border-line bg-white/[0.02] p-4 transition-all hover:border-accent/30">
                    <div className="flex items-center justify-between"><Badge tone="accent">{a.monitorLabel || "异动"}</Badge><div className="flex flex-wrap gap-1">{(a.keywords ?? []).slice(0, 3).map((k) => <span key={k} className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-mute">{k}</span>)}</div></div>
                    <div className="mt-2 text-[13.5px] font-semibold text-white/90">{a.name}</div>
                    <div className="tnum mt-0.5 text-[10.5px] text-faint">{a.thscode}</div>
                    <p className="mt-2 text-[12px] leading-relaxed text-mute">{a.reason}</p>
                  </Link>
                ))}
              </div>
            )}
          </LiveGate>
        </div>
      )}

      {tab === "chip" && (
        <Card className="p-5">
          <SectionHeader title="筹码形态选股" subtitle="chip-shape-stocks" icon={Radar} />
          <LiveGate state={chip} emptyCheck={(d) => !d.length} height={200}>
            {(rows) => (
              <div className="space-y-2">
                {rows.map((r, i) => <Link key={`${r.thscode}-${i}`} href={`/stock/${encodeURIComponent(r.thscode)}`} className="flex items-center justify-between rounded-lg border border-line px-4 py-2.5 text-[12.5px] text-white/85 hover:border-accent/30"><span>{r.name || r.thscode}</span><Badge tone="violet">{r.monitorLabel || "形态"}</Badge></Link>)}
              </div>
            )}
          </LiveGate>
        </Card>
      )}

      {tab === "prediction" && (
        <Card className="p-5">
          <SectionHeader title="全市场成交额预测" subtitle="turnover-prediction-snapshot" icon={Activity} />
          <LiveGate state={prediction} emptyCheck={(d) => !d.length} height={220}>
            {(rows) => (
              <LineChart
                series={[
                  { name: "预测", color: "#22d3ee", data: rows.map((d) => ({ time: d.time, value: d.predicted })), fill: true },
                  { name: "实际", color: "#f5a623", data: rows.map((d) => ({ time: d.time, value: d.actual })) },
                ]}
                height={300}
                yFmt={(v) => fmtMoney(v)}
                xFmt={(t) => fmtTime(t)}
              />
            )}
          </LiveGate>
        </Card>
      )}

      {trendStock && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/75 p-4 backdrop-blur-sm" onClick={() => setTrendStock(null)}>
          <div className="w-full max-w-2xl rounded-2xl border border-line bg-ink-900 p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between">
              <div><h3 className="text-[16px] font-bold text-white">{trendStock.name} · 热度排名走势</h3><div className="text-[11px] text-faint">{trendStock.code} · 排名数值越低代表热度越高</div></div>
              <button onClick={() => setTrendStock(null)} className="rounded-md border border-line p-1 text-mute"><X size={15} /></button>
            </div>
            <LiveGate state={hotTrend} emptyCheck={(d) => !d.length} height={200}>
              {(rows) => (
                <LineChart
                  series={[{ name: "排名", color: "#22d3ee", data: rows.map((r) => ({ time: r.time, value: r.rank })), fill: true }]}
                  height={280}
                  yFmt={(v) => String(Math.round(v))}
                />
              )}
            </LiveGate>
          </div>
        </div>
      )}

      <div className="pb-4 text-center text-[10.5px] text-faint">数据来源：金融数据服务实时接口 · 不构成投资建议</div>
    </div>
  );
}
