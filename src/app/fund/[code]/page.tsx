"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ChevronRight, PieChart, TrendingUp, BarChart3, Users, Banknote, Wallet, Activity, Building2, CircleDollarSign, Gauge, FlaskConical } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtMoney, fmtPct, fmtNum } from "@/lib/format";
import { Card, SectionHeader, KV, SourceBadge, Badge } from "@/components/ui";
import { LineChart, Donut, BarList } from "@/components/charts";
import { useFundProfile, useFundNav, useFundReturns, useFundHoldings, useFundAlloc, useFundIndustry, useFundHolders, useFundManagers, useFundDividends, useFundMarket, useFundKline, useFundFinancials, useFundDrawdowns, useFundNews, useFundDiagnostics, useFundBacktest, useFundBacktestIndicators } from "@/lib/queries";

const TABS = [
  { key: "overview", label: "概况", icon: PieChart },
  { key: "performance", label: "收益走势", icon: TrendingUp },
  { key: "holdings", label: "持仓", icon: BarChart3 },
  { key: "allocation", label: "资产配置", icon: Wallet },
  { key: "holders", label: "持有人", icon: Users },
  { key: "dividend", label: "分红", icon: Banknote },
  { key: "manager", label: "经理", icon: Building2 },
  { key: "backtest", label: "回测", icon: FlaskConical },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function FundDetailPage() {
  const params = useParams<{ code: string }>();
  const code = decodeURIComponent(params.code ?? "").toUpperCase();
  const [tab, setTab] = React.useState<TabKey>("overview");

  const prof = useFundProfile(code);
  const nav = useFundNav(code);
  const returns = useFundReturns(code);
  const drawdowns = useFundDrawdowns(code);
  const holdings = useFundHoldings(code);
  const alloc = useFundAlloc(code);
  const industry = useFundIndustry(code);
  const holders = useFundHolders(code);
  const managers = useFundManagers(code);
  const dividends = useFundDividends(code);
  const market = useFundMarket(code);
  const kline = useFundKline(code);
  const financials = useFundFinancials(code);
  const news = useFundNews(code);
  const diagnostics = useFundDiagnostics(code);
  const backtest = useFundBacktest(code);
  const backtestIndicators = useFundBacktestIndicators();

  const p = prof.data;
  const q = market.data?.[0] ?? null;

  return (
    <div className="animate-fade-up space-y-5">
      <div className="flex items-center gap-1.5 text-[11.5px] text-faint">
        <Link href="/fund" className="flex items-center gap-1 hover:text-accent"><ArrowLeft size={12} /> 公募基金</Link>
        <ChevronRight size={11} />
        <span className="text-white/85">{p?.name ?? code}</span>
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="truncate text-[22px] font-bold tracking-tight text-white">{p?.name ?? code}</h1>
              <Badge tone="violet">{p?.fundType ?? "基金"}</Badge>
            </div>
            <div className="tnum mt-1 text-[11.5px] text-faint">{code} · {p?.manager} · {p?.companyName}</div>
          </div>
          <SourceBadge status={prof.status} error={prof.error} onRefresh={prof.refresh} loading={prof.loading} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { l: "单位净值", v: nav.data[nav.data.length - 1]?.unitNav ?? null, fmt: (v: number) => v.toFixed(3) },
            { l: "复权净值", v: nav.data[nav.data.length - 1]?.adjNav ?? null, fmt: (v: number) => v.toFixed(3) },
            { l: "单位净值涨幅", v: nav.data[nav.data.length - 1]?.changePct ?? null, fmt: (v: number) => fmtPct(v) },
            { l: "估值成交价", v: q?.last ?? null, fmt: (v: number) => fmtMoney(v) },
          ].map((x) => (
            <div key={x.l} className="rounded-xl border border-line bg-white/[0.02] p-3">
              <div className="text-[10.5px] text-faint">{x.l}</div>
              <div className="tnum mt-1 text-[16px] font-semibold text-white/90">{x.v == null ? "--" : x.fmt(x.v)}</div>
            </div>
          ))}
        </div>
      </Card>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} className={cn("flex shrink-0 items-center gap-1.5 rounded-xl border px-3.5 py-2 text-[12.5px] font-medium transition-all", tab === t.key ? "border-accent/40 bg-accent/12 text-accent" : "border-line text-mute hover:border-line-strong hover:text-white/85")}>
            <t.icon size={13} /> {t.label}
          </button>
        ))}
      </div>

      {tab === "overview" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <SectionHeader title="基金信息" icon={PieChart} />
            <KV k="成立日期" v={p?.establishDate ?? "--"} />
            <KV k="管理人" v={p?.manager ?? "--"} />
            <KV k="托管人" v={p?.custodian ?? "--"} />
            <KV k="公司" v={p?.companyName ?? "--"} />
            <KV k="风险等级" v={p?.riskLevel ?? "--"} />
            <KV k="基准指数" v={p?.benchmark ?? "--"} />
            <KV k="费率" v={p?.purchase ?? "--"} />
            <KV k="分红规则" v={p?.dividend ?? "--"} />
          </Card>
          <Card className="p-5">
            <SectionHeader title="市场动态" icon={Activity} />
            <KV k="最新成交价" v={q ? fmtMoney(q.last) : "--"} />
            <KV k="涨跌额" v={q ? (q.change > 0 ? "+" : "") + fmtNum(q.change, 3) : "--"} />
            <KV k="涨跌幅" v={q ? fmtPct(q.changePct) : "--"} />
            <KV k="成交量" v={q ? fmtNum(q.volume, 0) : "--"} />
            <KV k="换手率" v={q ? `${q.turnover.toFixed(2)}%` : "--"} />
            <div className="mt-3 border-t border-line/60 pt-2">
              <div className="text-[10.5px] text-faint">最近公告</div>
              {news.data.slice(0, 3).map((n) => (
                <div key={n.id} className="mt-1.5 truncate text-[11.5px] text-white/80">{n.title}</div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === "performance" && (
        <>
          <Card className="p-5">
            <SectionHeader title="净值曲线" subtitle="近 180 天" icon={TrendingUp} extra={<span className="tnum text-[11px] text-faint">单位净值 · 复权净值</span>} />
            <LineChart
              series={[
                { name: "单位净值", color: "#22d3ee", data: nav.data.map((n) => ({ time: n.time, value: n.unitNav })), fill: true },
                { name: "复权净值", color: "#818cf8", data: nav.data.map((n) => ({ time: n.time, value: n.adjNav })), dashed: true },
              ]}
              height={280}
              yFmt={(v) => v.toFixed(2)}
            />
          </Card>
          <Card className="p-5">
            <SectionHeader title="回报梯度" subtitle="按周期收益率 · 排名" icon={BarChart3} />
            <div className="grid grid-cols-2 gap-2.5 md:grid-cols-4">
              {returns.data.slice(0, 8).map((r, i) => (
                <div key={i} className="rounded-xl border border-line bg-white/[0.02] p-3">
                  <div className="text-[10.5px] text-faint">{r.label}</div>
                  <div className={cn("tnum mt-1 text-[17px] font-semibold", r.value >= 0 ? "text-up" : "text-down")}>{fmtPct(r.value)}</div>
                  {r.rank != null && <div className="mt-0.5 text-[9.5px] text-faint">排名 {r.rank}/{r.total}</div>}
                </div>
              ))}
            </div>
          </Card>
        </>
      )}

      {tab === "holdings" && (
        <Card className="p-5">
          <SectionHeader title="前十大持仓" subtitle="持有股票明细" icon={BarChart3} extra={<span className="tnum text-[11px] text-faint">共 {holdings.data.length} 只</span>} />
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-[12px]">
              <thead>
                <tr className="border-b border-line text-left text-[10.5px] font-medium text-faint">
                  <th className="py-2.5 pr-3">排名</th>
                  <th className="py-2.5 pr-3">名称</th>
                  <th className="py-2.5 pr-3 text-right">持股市值</th>
                  <th className="py-2.5 pr-3 text-right">持股占比</th>
                  <th className="py-2.5 text-right">涨跌幅</th>
                </tr>
              </thead>
              <tbody>
                {holdings.data.slice(0, 15).map((h, i) => (
                  <tr key={h.thscode} className="border-b border-line/50">
                    <td className="py-2.5 pr-3"><span className={cn("tnum flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold", i < 3 ? "bg-gold/15 text-gold" : "bg-white/5 text-mute")}>{i + 1}</span></td>
                    <td className="py-2.5 pr-3">
                      <div className="text-white/90">{h.name}</div>
                      <div className="tnum text-[10px] text-faint">{h.ticker}</div>
                    </td>
                    <td className="tnum py-2.5 pr-3 text-right text-white/85">{fmtMoney(h.marketValue)}</td>
                    <td className="tnum py-2.5 pr-3 text-right text-white/85">{h.weight.toFixed(2)}%</td>
                    <td className={cn("tnum py-2.5 text-right", h.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(h.changePct)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {tab === "allocation" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <SectionHeader title="资产配置" subtitle="权益 / 债券 / 现金" icon={PieChart} />
            <Donut
              centerValue={`${alloc.data.slice(0, 2).reduce((a, b) => a + b.value, 0).toFixed(0)}%`}
              centerLabel="权益+债"
              items={alloc.data.slice(0, 5).map((a) => ({ name: a.name, value: a.value }))}
            />
          </Card>
          <Card className="p-5">
            <SectionHeader title="行业配置" subtitle="持仓行业分布" icon={BarChart3} />
            <BarList items={industry.data.map((i) => ({ name: i.name, value: i.value }))} tone="accent" fmt={(v) => `${v.toFixed(1)}%`} />
          </Card>
        </div>
      )}

      {tab === "holders" && (
        <Card className="p-5">
          <SectionHeader title="前十大持有人" subtitle="机构 / 个人持仓" icon={Users} />
          <div className="space-y-2">
            {holders.data.slice(0, 10).map((h, i) => (
              <div key={i} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white/[0.02] px-4 py-3">
                <div className="flex min-w-0 items-center gap-3">
                  <span className={cn("tnum flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[11px] font-bold", i < 3 ? "bg-gold/15 text-gold" : "bg-white/5 text-mute")}>{i + 1}</span>
                  <div className="min-w-0">
                    <div className="truncate text-[13px] text-white/85">{h.holderName}</div>
                    <div className="text-[10.5px] text-faint">{h.holderType} · {h.reportDate}</div>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="tnum text-[13px] text-white/85">{h.weight.toFixed(2)}%</div>
                  <div className="tnum text-[10px] text-faint">{fmtNum(h.shares, 0)} 份</div>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {tab === "dividend" && (
        <Card className="p-5">
          <SectionHeader title="分红送股" subtitle="近一年分红记录" icon={Banknote} />
          <div className="space-y-2">
            {dividends.data.map((d, i) => (
              <div key={i} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white/[0.02] px-4 py-3">
                <div>
                  <div className="text-[13px] text-white/85">{d.type || "分红"}</div>
                  <div className="tnum text-[10.5px] text-faint">{d.date}</div>
                </div>
                <div className="tnum text-[15px] font-semibold text-gold">{d.value.toFixed(3)} 元</div>
              </div>
            ))}
            {dividends.data.length === 0 && <div className="py-10 text-center text-[12px] text-faint">暂无分红记录</div>}
          </div>
        </Card>
      )}

      {tab === "manager" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <SectionHeader title="基金经理" icon={Building2} />
            {managers.data.map((m, i) => (
              <div key={i} className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[15px] font-semibold text-white/90">{m.name}</span>
                  <Badge tone="violet">{m.style}</Badge>
                </div>
                <KV k="任职时长" v={m.tenure} />
                <KV k="管理规模" v={fmtMoney(m.totalAum)} />
                <KV k="所管理基金" v={`${m.fundCount} 只`} />
                <KV k="最佳回报" v={fmtPct(m.bestReturn)} />
                <KV k="管理公司" v={m.company} />
              </div>
            ))}
          </Card>
          <Card className="p-5">
            <SectionHeader title="基金财务指标" icon={CircleDollarSign} />
            <div className="grid grid-cols-2 gap-2.5">
              {financials.data.slice(0, 8).map((f, i) => (
                <div key={i} className="rounded-lg border border-line bg-white/[0.02] px-3 py-2.5">
                  <div className="truncate text-[10.5px] text-faint">{f.name}</div>
                  <div className="tnum mt-0.5 text-[14px] font-medium text-white/90">{f.value == null ? "--" : (f.unit === "%" ? `${f.value.toFixed(2)}%` : fmtMoney(f.value))}</div>
                </div>
              ))}
            </div>
          </Card>
          <Card className="p-5 lg:col-span-2">
            <SectionHeader title="诊断评分" subtitle="择时 / 选股 / 风控" icon={Gauge} />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              {(diagnostics.data as any[]).map((d: any, i: number) => (
                <div key={i} className="rounded-xl border border-line bg-white/[0.02] p-3.5">
                  <div className="flex items-center justify-between">
                    <span className="text-[12px] text-white/85">{d.name}</span>
                    <span className="tnum text-[16px] font-bold text-accent">{d.value}<span className="text-[10px] text-faint">/100</span></span>
                  </div>
                  <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-white/5">
                    <div className="h-full rounded-full bg-gradient-to-r from-accent to-accent-2" style={{ width: `${Math.min(100, d.value)}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      )}

      {tab === "backtest" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.4fr_1fr]">
          <Card className="p-5">
            <SectionHeader title="回测结果" subtitle="在线模拟 · 近一年买入" icon={FlaskConical} extra={<SourceBadge status={backtest.status} error={backtest.error} onRefresh={backtest.refresh} loading={backtest.loading} />} />
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { l: "总收益率", v: backtest.data.total_return, fmt: (v?: number) => (v == null ? "--" : fmtPct(v)) },
                { l: "年化收益", v: backtest.data.annual_return, fmt: (v?: number) => (v == null ? "--" : fmtPct(v)) },
                { l: "最大回撤", v: backtest.data.max_drawdown, fmt: (v?: number) => (v == null ? "--" : fmtPct(v)) },
                { l: "胜率", v: backtest.data.win_rate, fmt: (v?: number) => (v == null ? "--" : `${v.toFixed(1)}%`) },
              ].map((x) => (
                <div key={x.l} className="rounded-xl border border-line bg-white/[0.02] p-3">
                  <div className="text-[10.5px] text-faint">{x.l}</div>
                  <div className={cn("tnum mt-1 text-[17px] font-semibold", x.l === "最大回撤" ? "text-down" : "text-white/90")}>{x.fmt(x.v ?? 0)}</div>
                </div>
              ))}
            </div>
            <div className="mt-4 border-t border-line/60 pt-3 text-[11px] text-mute">
              <span className="text-faint">可选指标：</span> {(backtestIndicators.data as any[]).map((i: any, idx: number) => <span key={idx} className="ml-1.5 inline-block rounded bg-white/5 px-2 py-0.5 text-[10.5px] text-mute">{i.indicator}</span>)}
            </div>
          </Card>
          <Card className="p-5">
            <SectionHeader title="最大回撤" subtitle="近一年" icon={Activity} />
            <div className="space-y-2">
              {drawdowns.data.slice(0, 6).map((r, i) => (
                <div key={i} className="flex items-center justify-between rounded-lg border border-line bg-white/[0.02] px-3 py-2.5">
                  <span className="text-[12px] text-white/85">{r.label}</span>
                  <span className="tnum text-[12px] text-down">{fmtPct(r.value)}</span>
                </div>
              ))}
              {drawdowns.data.length === 0 && <div className="py-8 text-center text-[12px] text-faint">暂无回撤数据</div>}
            </div>
          </Card>
        </div>
      )}

      <div className="pb-4 text-center text-[10.5px] text-faint">数据来源：同花顺金融数据服务 · 演示口径 · 不构成投资建议</div>
    </div>
  );
}
