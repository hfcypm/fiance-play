"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ChevronRight, CandlestickChart, Activity, Layers, Flag, CalendarDays, Clock, Users, Building2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtPct, fmtPrice, fmtNum, fmtDateTime } from "@/lib/format";
import { Card, SectionHeader, SourceBadge, Badge, KV, LiveGate } from "@/components/ui";
import { CandleChart, LineChart } from "@/components/charts";
import {
  useFuturesDetail, useFuturesKline, useFuturesIntraday, useFuturesBasis, useFuturesWarehouse,
  useFuturesCalendar, useFuturesSessionTimeline, useFuturesMainBasis, useFuturesContractPositions,
  useLatestTradingDay, useFuturesCompanies, useFuturesContractHistorical, isoDate,
} from "@/lib/queries";

const TABS = [
  { key: "kline", label: "日 K", icon: CandlestickChart },
  { key: "intraday", label: "分时", icon: Activity },
  { key: "basis", label: "基差", icon: Layers },
  { key: "warehouse", label: "仓单", icon: Flag },
  { key: "positions", label: "合约持仓", icon: Users },
  { key: "company", label: "公司持仓", icon: Building2 },
  { key: "calendar", label: "交易日程", icon: CalendarDays },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function FuturesDetailPage() {
  const params = useParams<{ code: string }>();
  const code = decodeURIComponent(params.code ?? "").toUpperCase();
  const [tab, setTab] = React.useState<TabKey>("kline");
  const latestDay = useLatestTradingDay();
  const [customDate, setPosDate] = React.useState("");
  const posDate = customDate || latestDay;
  const [companySel, setCompanySel] = React.useState("");
  const [companyStart, setCompanyStart] = React.useState(() => isoDate(-90));

  const detail = useFuturesDetail(code);
  const kline = useFuturesKline(code);
  const intraday = useFuturesIntraday(code);
  const basis = useFuturesBasis(code, { enabled: tab === "basis" });
  const mainBasis = useFuturesMainBasis({ enabled: tab === "basis" });
  const warehouse = useFuturesWarehouse(tab === "warehouse" ? code : "");
  const calendar = useFuturesCalendar(tab === "calendar" ? code : "");
  const timeline = useFuturesSessionTimeline(code);
  const pos = useFuturesContractPositions(tab === "positions" ? code : "", detail.data?.variety ?? "", posDate);
  const companies = useFuturesCompanies({ enabled: tab === "company" });
  React.useEffect(() => {
    if (!companySel && companies.data.length) setCompanySel(companies.data[0].name);
  }, [companies.data, companySel]);
  const companyHistory = useFuturesContractHistorical(tab === "company" ? code : "", detail.data?.variety ?? "", companySel, companyStart, { enabled: tab === "company" });

  const d = detail.data;
  const candles = kline.status === "live" && kline.fresh ? kline.data : [];
  const lastC = candles[candles.length - 1];
  const prevC = candles[candles.length - 2];
  const lastTick = intraday.data[intraday.data.length - 1];
  const lastPrice = lastTick?.price || lastC?.close || 0;
  const prevClose = prevC?.close || lastPrice;
  const chg = lastPrice && prevClose ? lastPrice - prevClose : 0;
  const chgPct = prevClose ? (chg / prevClose) * 100 : 0;
  const up = chg >= 0;

  return (
    <div className="animate-fade-up space-y-5">
      <div className="flex items-center gap-1.5 text-[11.5px] text-faint">
        <Link href="/futures" className="flex items-center gap-1 hover:text-accent"><ArrowLeft size={12} /> 期货</Link>
        <ChevronRight size={11} />
        <span className="text-white/85">{d?.name ?? code}</span>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2.5"><h1 className="text-[22px] font-bold tracking-tight text-white">{d?.name ?? code}</h1>{d?.variety && <Badge tone="accent">{d.variety}</Badge>}</div>
              <div className="tnum mt-1 text-[11.5px] text-faint">{code} · {d?.exchange || "—"} · 最后交易日 {d?.lastTradeDate || d?.expireDate || "—"}</div>
            </div>
            <SourceBadge status={detail.status} error={detail.error} updatedAt={detail.updatedAt} onRefresh={detail.refresh} loading={detail.loading} />
          </div>
          {detail.error && <div className="mt-3 text-[12px] text-gold">{detail.error}</div>}
          <div className="mt-4 flex flex-wrap items-end gap-4">
            <div className="tnum text-[36px] font-bold leading-none text-white">{lastPrice ? fmtPrice(lastPrice) : "--"}</div>
            <div className={cn("pb-1 text-[14px] font-semibold", up ? "text-up" : "text-down")}>{lastPrice ? `${chg > 0 ? "+" : ""}${fmtPrice(chg)} (${fmtPct(chgPct)})` : "--"}</div>
          </div>
          <div className="mt-4 grid grid-cols-3 gap-3 border-t border-line/70 pt-3">
            <div><div className="text-[10.5px] text-faint">最新成交量</div><div className="tnum mt-0.5 text-[15px] text-white/90">{lastC ? fmtNum(lastC.volume, 0) : "--"}</div></div>
            <div><div className="text-[10.5px] text-faint">日K成交额</div><div className="tnum mt-0.5 text-[15px] text-white/90">{lastC ? fmtNum(lastC.amount / 1e8, 2) + " 亿" : "--"}</div></div>
            <div><div className="text-[10.5px] text-faint">上市日期</div><div className="tnum mt-0.5 text-[15px] text-white/90">{d?.listDate || "--"}</div></div>
          </div>
        </Card>
        <div className="space-y-3">
          <Card className="p-4">
            <SectionHeader title="合约资料" icon={CandlestickChart} />
            <KV k="合约名称" v={d?.name ?? "--"} />
            <KV k="所属品种" v={d ? `${d.varietyName || d.variety} (${d.variety})` : "--"} />
            <KV k="上市日期" v={d?.listDate || "--"} />
            <KV k="最后交易日" v={d?.lastTradeDate || "--"} />
            <KV k="最后交割日" v={d?.lastDeliveryDate || "--"} />
          </Card>
          <Card className="p-4">
            <SectionHeader title="交易时段" subtitle="calendar/session-timeline" icon={Clock} />
            <LiveGate state={timeline} emptyCheck={(t) => !t.sessions.length} height={60}>
              {(t) => (
                <div className="space-y-1.5 text-[12px]">
                  {t.sessions.map((s, i) => <div key={i} className="flex justify-between"><span className="text-mute">{s.label}</span><span className="tnum text-white/85">{s.start} ~ {s.end}</span></div>)}
                </div>
              )}
            </LiveGate>
          </Card>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} className={cn("flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-[12.5px] font-medium transition-all", tab === t.key ? "border-accent/40 bg-accent/12 text-accent" : "border-line text-mute hover:border-line-strong hover:text-white/85")}>
            <t.icon size={13} /> {t.label}
          </button>
        ))}
      </div>

      {tab === "kline" && (
        <Card className="p-4">
          <SectionHeader title="日 K 线" subtitle="最近一年日线（time_period=day_1）" icon={CandlestickChart} extra={<SourceBadge status={kline.status} error={kline.error} updatedAt={kline.updatedAt} onRefresh={kline.refresh} loading={kline.loading} />} />
          <LiveGate state={kline} emptyCheck={(c) => !c.length} height={320}>
            {(cs) => <CandleChart candles={cs} height={380} showVolume />}
          </LiveGate>
        </Card>
      )}

      {tab === "intraday" && (
        <Card className="p-5">
          <SectionHeader title="分时走势" subtitle="session=intraday" icon={Activity} extra={<SourceBadge status={intraday.status} error={intraday.error} updatedAt={intraday.updatedAt} onRefresh={intraday.refresh} loading={intraday.loading} />} />
          <LiveGate state={intraday} emptyCheck={(t) => !t.length} emptyTitle="当前交易日暂无分时数据（非交易时段或合约当日未开盘）" height={240}>
            {(rows) => <LineChart series={[{ name: "价格", color: "#22d3ee", data: rows.map((p) => ({ time: p.time, value: p.price })), fill: true }, { name: "均价", color: "#f5a623", data: rows.map((p) => ({ time: p.time, value: p.avgPrice })), dashed: true }]} height={280} yFmt={(v) => fmtPrice(v)} />}
          </LiveGate>
        </Card>
      )}

      {tab === "basis" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.5fr_1fr]">
            <Card className="p-5">
              <SectionHeader title="历史基差走势" subtitle="现货价与期货收盘价差（basis/historical）" icon={Layers} />
              <LiveGate state={basis} emptyCheck={(b) => !b.length} height={240}>
                {(rows) => (
                  <LineChart
                    series={[
                      { name: "基差", color: "#818cf8", data: rows.map((b) => ({ time: b.time, value: b.basis })), fill: true },
                      { name: "基差率(%)", color: "#22d3ee", data: rows.map((b) => ({ time: b.time, value: b.basisPct })), dashed: true },
                    ]}
                    height={260}
                  />
                )}
              </LiveGate>
            </Card>
            <Card className="p-5">
              <SectionHeader title="最近基差记录" subtitle="最新 10 期" icon={Layers} />
              <LiveGate state={basis} emptyCheck={(b) => !b.length} height={200}>
                {(rows) => (
                  <div className="max-h-72 space-y-1.5 overflow-auto text-[12px]">
                    {[...rows].reverse().slice(0, 10).map((b, i) => (
                      <div key={i} className="flex items-center justify-between rounded-lg border border-line/60 px-2.5 py-2">
                        <span className="tnum text-mute">{new Date(b.time + 8 * 3600_000).toISOString().slice(0, 10)}</span>
                        <span className="tnum text-white/85">期 {b.futuresPrice} / 现 {b.spotPrice}</span>
                        <span className={cn("tnum font-semibold", b.basis >= 0 ? "text-up" : "text-down")}>{b.basis} ({b.basisPct.toFixed(2)}%)</span>
                      </div>
                    ))}
                  </div>
                )}
              </LiveGate>
            </Card>
          </div>
          <Card className="overflow-hidden p-0">
            <div className="border-b border-line px-5 py-3.5 text-[13px] font-semibold text-white/90">全品种主连最新基差参考</div>
            <LiveGate state={mainBasis} emptyCheck={(r) => !r.length} height={120}>
              {(rows) => (
                <div className="max-h-80 overflow-auto">
                  <table className="w-full border-collapse text-[12px]">
                    <thead><tr className="border-b border-line text-left text-faint"><th className="px-5 py-2">品种 / 主连</th><th className="px-3 py-2 text-right">现货价</th><th className="px-3 py-2 text-right">期货收盘</th><th className="px-5 py-2 text-right">基差（基差率）</th></tr></thead>
                    <tbody>{rows.slice(0, 40).map((r, i) => <tr key={`${r.thscode}-${i}`} className="border-b border-line/50"><td className="px-5 py-2 text-white/85">{r.variety || r.name} <span className="tnum text-[10px] text-faint">{r.thscode}</span></td><td className="tnum px-3 py-2 text-right text-mute">{r.spot}</td><td className="tnum px-3 py-2 text-right text-mute">{r.close}</td><td className={cn("tnum px-5 py-2 text-right", r.basis >= 0 ? "text-up" : "text-down")}>{r.basis} ({r.basisPct.toFixed(2)}%)</td></tr>)}</tbody>
                  </table>
                </div>
              )}
            </LiveGate>
          </Card>
        </div>
      )}

      {tab === "warehouse" && (
        <Card className="p-5">
          <SectionHeader title="仓单历史" subtitle="近 45 天注册仓单量与变化" icon={Flag} />
          <LiveGate state={warehouse} emptyCheck={(r) => !r.length} height={200}>
            {(rows) => (
              <div className="space-y-4">
                <LineChart series={[{ name: "仓单量", color: "#f5a623", data: [...rows].reverse().map((r) => ({ time: Date.parse(r.date), value: r.receipt })), fill: true }]} height={200} yFmt={(v) => fmtNum(v, 0)} />
                <div className="max-h-72 space-y-1.5 overflow-auto">
                  {rows.slice(0, 30).map((r, i) => <div key={i} className="flex items-center justify-between border-b border-line/50 py-2 text-[12px]"><span className="tnum text-white/85">{r.date}</span><div className="flex gap-4"><span className="tnum text-white">仓单 {fmtNum(r.receipt, 0)}</span><span className={cn("tnum w-20 text-right", r.change >= 0 ? "text-up" : "text-down")}>{r.change >= 0 ? "+" : ""}{fmtNum(r.change, 0)}</span></div></div>)}
                </div>
              </div>
            )}
          </LiveGate>
        </Card>
      )}

      {tab === "positions" && (
        <Card className="p-5">
          <SectionHeader title="合约持仓排名（多空会员明细）" subtitle={`${code} · ${posDate}`} icon={Users} extra={<input type="date" value={posDate} onChange={(e) => setPosDate(e.target.value)} className="rounded-lg border border-line bg-ink-900 px-2 py-1 text-[12px] text-white" />} />
          <LiveGate state={pos} emptyCheck={(p) => !p.length} emptyTitle="该日期暂无此合约持仓明细" height={180}>
            {(rows) => (
              <div className="max-h-[440px] overflow-auto">
                <table className="w-full border-collapse text-[12px]">
                  <thead><tr className="border-b border-line text-left text-faint"><th className="py-2">排名/会员</th><th className="py-2 text-right">多仓</th><th className="py-2 text-right">空仓</th><th className="py-2 text-right">净持仓</th></tr></thead>
                  <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-line/50"><td className="py-2 text-white/85">{r.member || r.name || `#${r.rank}`}</td><td className="tnum py-2 text-right text-up">{fmtNum(r.buy, 0)}</td><td className="tnum py-2 text-right text-down">{fmtNum(r.sell, 0)}</td><td className={cn("tnum py-2 text-right", r.net >= 0 ? "text-up" : "text-down")}>{fmtNum(r.net, 0)}</td></tr>)}</tbody>
                </table>
              </div>
            )}
          </LiveGate>
        </Card>
      )}

      {tab === "company" && (
        <Card className="p-5">
          <SectionHeader
            title="期货公司合约历史持仓"
            subtitle={`contract-historical · ${code} · 品种 ${detail.data?.variety || "--"} · 起始日期须在近一年内`}
            icon={Building2}
            extra={
              <div className="flex flex-wrap items-center justify-end gap-2">
                <select value={companySel} onChange={(e) => setCompanySel(e.target.value)} className="max-w-44 rounded-lg border border-line bg-ink-900 px-2 py-1 text-[12px] text-white">
                  {!companies.data.length && <option value="">期货公司加载中…</option>}
                  {companies.data.map((c) => <option key={c.id || c.name} value={c.name}>{c.name}</option>)}
                </select>
                <input type="date" value={companyStart} min={isoDate(-365)} max={isoDate(0)} onChange={(e) => setCompanyStart(e.target.value)} className="rounded-lg border border-line bg-ink-900 px-2 py-1 text-[12px] text-white" />
              </div>
            }
          />
          <LiveGate state={companyHistory} emptyCheck={(d) => !d.positions.length && !d.averages.length} emptyTitle="该区间暂无该公司持仓记录" emptyHint="请确认合约、品种与所选期货公司匹配，且起始日期在近一年内。" height={200}>
            {(d) => (
              <div className="space-y-4">
                <div className="tnum text-[11px] text-faint">区间 {d.startDate || companyStart} ~ {d.endDate || isoDate(0)} · 持仓 {d.positions.length} 条 · 均价 {d.averages.length} 条</div>
                <div className="max-h-[420px] overflow-auto">
                  <table className="w-full border-collapse text-[12px]">
                    <thead><tr className="border-b border-line text-left text-faint"><th className="py-2 pr-3">日期</th><th className="py-2 pr-3 text-right">成交量</th><th className="py-2 pr-3 text-right">多仓</th><th className="py-2 pr-3 text-right">多仓变化</th><th className="py-2 pr-3 text-right">空仓</th><th className="py-2 pr-3 text-right">空仓变化</th><th className="py-2 pr-3 text-right">净仓</th><th className="py-2 text-right">净仓变化</th></tr></thead>
                    <tbody>
                      {d.positions.map((r, i) => (
                        <tr key={`${r.date}-${i}`} className="border-b border-line/50">
                          <td className="tnum py-2 pr-3 text-mute">{r.date || "--"}</td>
                          <td className="tnum py-2 pr-3 text-right text-white/85">{fmtNum(r.volume, 0)}</td>
                          <td className="tnum py-2 pr-3 text-right text-up">{fmtNum(r.longPosition, 0)}</td>
                          <td className={cn("tnum py-2 pr-3 text-right", r.longPositionChange >= 0 ? "text-up" : "text-down")}>{r.longPositionChange > 0 ? "+" : ""}{fmtNum(r.longPositionChange, 0)}</td>
                          <td className="tnum py-2 pr-3 text-right text-down">{fmtNum(r.shortPosition, 0)}</td>
                          <td className={cn("tnum py-2 pr-3 text-right", r.shortPositionChange >= 0 ? "text-up" : "text-down")}>{r.shortPositionChange > 0 ? "+" : ""}{fmtNum(r.shortPositionChange, 0)}</td>
                          <td className={cn("tnum py-2 pr-3 text-right", r.netPosition >= 0 ? "text-up" : "text-down")}>{r.netPosition > 0 ? "+" : ""}{fmtNum(r.netPosition, 0)}</td>
                          <td className={cn("tnum py-2 text-right", r.netPositionChange >= 0 ? "text-up" : "text-down")}>{r.netPositionChange > 0 ? "+" : ""}{fmtNum(r.netPositionChange, 0)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {d.averages.length > 0 && (
                  <div>
                    <div className="mb-2 text-[11px] text-faint">公司多空持仓均价（与持仓序列独立，不按位置关联）</div>
                    <LineChart
                      series={[
                        { name: "多头均价", color: "#22d3ee", data: d.averages.filter((a) => a.longAvg != null).map((a) => ({ time: Date.parse(a.date), value: a.longAvg as number })), fill: true },
                        { name: "空头均价", color: "#f5a623", data: d.averages.filter((a) => a.shortAvg != null).map((a) => ({ time: Date.parse(a.date), value: a.shortAvg as number })) },
                      ]}
                      height={220}
                      yFmt={(v) => fmtPrice(v)}
                    />
                  </div>
                )}
                {d.positions.length === 0 && d.averages.length > 0 && <div className="text-[11px] text-faint">该区间仅返回均价序列，未返回逐日持仓明细。</div>}
              </div>
            )}
          </LiveGate>
        </Card>
      )}

      {tab === "calendar" && (
        <Card className="p-5">
          <SectionHeader title="未来交易日程" subtitle="近 30 天该合约可交易日期（trading-schedule）" icon={CalendarDays} />
          <LiveGate state={calendar} emptyCheck={(c) => !c.length} height={140}>
            {(rows) => <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">{rows.map((d, i) => <div key={i} className="rounded-xl border border-line bg-white/[0.02] p-3 text-center"><div className="tnum text-[13px] text-white/90">{d.date}</div><div className="mt-1 text-[10.5px] text-down">交易日</div></div>)}</div>}
          </LiveGate>
        </Card>
      )}
    </div>
  );
}
