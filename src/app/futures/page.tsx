"use client";

import React from "react";
import Link from "next/link";
import { CandlestickChart, Search, ArrowRight, TrendingUp, Layers, Globe, Users } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtPct, fmtNum, fmtPrice, fmtMoney } from "@/lib/format";
import { Card, PageHeader, SectionHeader, SourceBadge, Tabs, LiveGate, Badge } from "@/components/ui";
import {
  useFuturesVarietiesWithQuote, useFuturesContracts, useFuturesPositions,
  useFuturesF10, useFuturesVarietyPlates, useLatestTradingDay, type FuturesListMode,
} from "@/lib/queries";

export default function FuturesPage() {
  const [q, setQ] = React.useState("");
  const [exchange, setExchange] = React.useState("all");
  const [mode, setMode] = React.useState<FuturesListMode>("main");
  const [plateFilter, setPlateFilter] = React.useState<string | null>(null);
  const [posDate, setPosDate] = React.useState("");
  const latestDay = useLatestTradingDay();
  React.useEffect(() => { if (!posDate && latestDay) setPosDate(latestDay); }, [latestDay, posDate]);

  const varieties = useFuturesVarietiesWithQuote(latestDay);
  const contracts = useFuturesContracts(mode);
  const positions = useFuturesPositions(posDate || undefined);
  const f10 = useFuturesF10("CU");
  const plates = useFuturesVarietyPlates();

  const exchanges = React.useMemo(() => Array.from(new Set(contracts.data.map((c) => c.exchange).filter(Boolean))), [contracts.data]);

  const list = contracts.data.filter((c) => {
    const needle = q.trim().toLowerCase();
    if (exchange !== "all" && c.exchange !== exchange) return false;
    return !needle || c.name.toLowerCase().includes(needle) || c.thscode.toLowerCase().includes(needle) || c.variety.toLowerCase().includes(needle);
  });

  const vList = varieties.data.filter((v) => {
    if (!plateFilter) return true;
    const plate = plates.data.find((p) => p.name === plateFilter);
    return plate ? plate.varieties.includes(v.code) || plate.varieties.some((pv) => v.name.includes(pv)) : true;
  });

  const topGainers = React.useMemo(
    () => [...varieties.data].filter((v) => v.last > 0).sort((a, b) => b.changePct - a.changePct).slice(0, 10),
    [varieties.data],
  );

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "期货" }]}
        title="期货"
        subtitle="品种行情（主力合约真实收盘价与涨跌幅）· 主力/次主力/主连合约 · 品种多空持仓"
        extra={<SourceBadge status={varieties.status} error={varieties.error} onRefresh={varieties.refresh} loading={varieties.loading} />}
      />

      <SectionHeader title="品种主力行情" subtitle={`行情日期 ${posDate || latestDay} · 点击品种进入其主力合约详情`} icon={CandlestickChart} />
      <LiveGate state={varieties} emptyCheck={(d) => !d.length} height={120}>
        {() => (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5 xl:grid-cols-8">
            {vList.slice(0, 24).map((v) => (
              <Link key={v.thscode || v.code} href={`/futures/${encodeURIComponent(v.thscode)}`} className="group rounded-xl border border-line bg-white/[0.02] p-3 transition-all hover:-translate-y-0.5 hover:border-accent/30 hover:shadow-glow">
                <div className="truncate text-[12.5px] text-white/85 group-hover:text-accent">{v.name}</div>
                <div className="tnum mt-0.5 truncate text-[10px] text-faint">{v.thscode} · {v.exchange}</div>
                <div className="tnum mt-1.5 text-[14px] font-semibold text-white/90">{v.last ? fmtPrice(v.last) : "--"}</div>
                <div className={cn("tnum text-[10.5px]", v.changePct >= 0 ? "text-up" : "text-down")}>{v.last ? fmtPct(v.changePct) : "--"}</div>
              </Link>
            ))}
          </div>
        )}
      </LiveGate>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
            <div className="flex items-center gap-2"><CandlestickChart size={15} className="text-accent" /><span className="text-[14px] font-semibold text-white/90">合约目录</span><span className="tnum text-[11px] text-faint">{list.length} 个</span></div>
            <div className="relative w-full sm:w-56">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索合约 / 品种代码" className="w-full rounded-xl border border-line bg-ink-900/70 py-1.5 pl-8 pr-3 text-[12px] text-white placeholder:text-faint focus:border-accent/40 focus:outline-none" />
            </div>
          </div>
          <div className="space-y-2 border-b border-line px-5 py-2.5">
            <Tabs size="sm" tabs={[{ key: "main", label: "主力合约" }, { key: "secondary", label: "次主力" }, { key: "continuous", label: "主连" }, { key: "list", label: "全部合约" }, { key: "commodity", label: "商品板块指数" }]} active={mode} onChange={(k) => setMode(k as FuturesListMode)} />
            {exchanges.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                <button onClick={() => setExchange("all")} className={cn("rounded px-2 py-1 text-[10.5px]", exchange === "all" ? "bg-accent/15 text-accent" : "text-mute")}>全部交易所</button>
                {exchanges.map((ex) => <button key={ex} onClick={() => setExchange(ex)} className={cn("rounded px-2 py-1 text-[10.5px]", exchange === ex ? "bg-accent/15 text-accent" : "text-mute")}>{ex}</button>)}
              </div>
            )}
          </div>
          <LiveGate state={contracts} emptyCheck={(d) => list.length === 0} emptyTitle="无匹配合约" height={200}>
            {() => (
              <div className="max-h-[480px] overflow-auto">
                <table className="w-full border-collapse text-[12px]">
                  <thead><tr className="border-b border-line text-left text-faint"><th className="px-5 py-2.5">名称 / 代码</th><th className="px-3 py-2.5">交易所</th><th className="px-3 py-2.5">到期/最后交易日</th><th className="px-3 py-2.5 text-right">保证金率</th><th className="px-5 py-2.5 text-right">详情</th></tr></thead>
                  <tbody>
                    {list.slice(0, 100).map((c) => {
                      const href = c.thscode.endsWith(".TI") ? `/indices/${encodeURIComponent(c.thscode)}` : `/futures/${encodeURIComponent(c.thscode)}`;
                      return (
                        <tr key={c.thscode} className="border-b border-line/50 hover:bg-white/[0.02]">
                          <td className="px-5 py-2.5"><Link href={href} className="text-white/90 hover:text-accent">{c.name}</Link><div className="tnum text-[10px] text-faint">{c.thscode}</div></td>
                          <td className="px-3 py-2.5"><Badge tone="neutral">{c.exchange || "--"}</Badge></td>
                          <td className="tnum px-3 py-2.5 text-mute">{(c.expireDate && c.expireDate !== "--" ? c.expireDate : null) || c.lastTradeDate || "--"}</td>
                          <td className="tnum px-3 py-2.5 text-right text-mute">{c.marginRate != null ? `${(c.marginRate <= 1 ? c.marginRate * 100 : c.marginRate).toFixed(1)}%` : "--"}</td>
                          <td className="px-5 py-2.5 text-right"><Link href={href} className="text-accent"><ArrowRight size={13} className="ml-auto" /></Link></td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </LiveGate>
        </Card>

        <Card className="p-5">
          <SectionHeader title="品种涨幅榜" subtitle="按品种日持仓接口返回的主力涨跌幅排序" icon={TrendingUp} />
          <div className="space-y-2">
            {topGainers.map((v, i) => (
              <Link key={v.thscode || v.code} href={`/futures/${encodeURIComponent(v.thscode)}`} className="flex items-center justify-between rounded-lg border border-line bg-white/[0.02] px-3 py-2.5 transition-all hover:border-accent/30">
                <div className="flex items-center gap-2.5">
                  <span className={cn("tnum flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-bold", i < 3 ? "bg-gold/15 text-gold" : "bg-white/5 text-mute")}>{i + 1}</span>
                  <div><div className="text-[12.5px] text-white/85">{v.name}</div><div className="tnum text-[9.5px] text-faint">{v.thscode} · 收盘 {fmtPrice(v.last)}</div></div>
                </div>
                <span className={cn("tnum text-[12.5px] font-semibold", v.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(v.changePct)}</span>
              </Link>
            ))}
            {!topGainers.length && <div className="py-8 text-center text-[12px] text-faint">品种行情计算中…</div>}
          </div>
        </Card>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.4fr_1fr]">
        <Card className="p-5">
          <SectionHeader title="品种多空持仓排行" subtitle="positions/variety-daily 全品种汇总持仓" icon={Users} extra={<input type="date" value={posDate} onChange={(e) => setPosDate(e.target.value)} className="rounded-lg border border-line bg-ink-900 px-2 py-1 text-[12px] text-white" />} />
          <LiveGate state={positions} emptyCheck={(d) => !d.length} emptyTitle="所选日期无持仓数据（非交易日或无发布）" height={160}>
            {(rows) => (
              <div className="max-h-[360px] overflow-auto">
                <table className="w-full border-collapse text-[12px]">
                  <thead><tr className="border-b border-line text-left text-faint"><th className="py-2 pr-3">品种</th><th className="py-2 pr-3 text-right">成交量</th><th className="py-2 pr-3 text-right">多仓</th><th className="py-2 pr-3 text-right">空仓</th><th className="py-2 text-right">净仓</th></tr></thead>
                  <tbody>{rows.slice(0, 40).map((r, i) => { const raw = r.raw as any; return (
                    <tr key={`${r.name}-${i}`} className="border-b border-line/50">
                      <td className="py-2 pr-3 text-white/85">{r.name || r.member}<div className="text-[10px] text-faint">{raw?.variety_code}</div></td>
                      <td className="tnum py-2 pr-3 text-right text-mute">{fmtNum(Number(raw?.volume ?? 0), 0)}</td>
                      <td className="tnum py-2 pr-3 text-right text-up">{fmtNum(r.buy, 0)}</td>
                      <td className="tnum py-2 pr-3 text-right text-down">{fmtNum(r.sell, 0)}</td>
                      <td className={cn("tnum py-2 text-right", r.net >= 0 ? "text-up" : "text-down")}>{r.net > 0 ? "+" : ""}{fmtNum(r.net, 0)}</td>
                    </tr>
                  ); })}</tbody>
                </table>
              </div>
            )}
          </LiveGate>
        </Card>
        <div className="space-y-4">
          <Card className="p-5">
            <SectionHeader title="品种板块" subtitle="点击筛选上方品种卡" icon={Layers} />
            <LiveGate state={plates} emptyCheck={(d) => !d.length} height={100}>
              {(rows) => (
                <div className="flex flex-wrap gap-2">
                  {rows.map((p) => <button key={p.name} onClick={() => setPlateFilter(plateFilter === p.name ? null : p.name)} className={cn("rounded-lg border px-3 py-2 text-[12px]", plateFilter === p.name ? "border-accent/40 bg-accent/10 text-accent" : "border-line text-white/85")}>{p.name} <span className="tnum text-[10px] text-faint">{p.count}</span></button>)}
                </div>
              )}
            </LiveGate>
          </Card>
          <Card className="p-5">
            <SectionHeader title="期货 F10 基本面指标" subtitle="fundamentals/indicators-historical" icon={Globe} />
            <LiveGate state={f10} height={130}>
              {() => <div />}
            </LiveGate>
          </Card>
        </div>
      </div>
    </div>
  );
}
