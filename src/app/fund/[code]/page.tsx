"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ChevronRight, PieChart, TrendingUp, BarChart3, Users, Banknote, Wallet, Activity, Building2, CircleDollarSign, Gauge, FlaskConical, X } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtMoney, fmtPct, fmtNum, fmtDateTime } from "@/lib/format";
import { Card, SectionHeader, KV, SourceBadge, Badge, ProgressBar, LiveGate, Tabs } from "@/components/ui";
import { LineChart, Donut } from "@/components/charts";
import {
  useFundProfile, useFundNav, useFundReturns, useFundHoldings, useFundAlloc, useFundIndustry,
  useFundHolders, useFundManagers, useFundDividends, useFundMarket, useFundDrawdowns, useFundNews,
  useFundDiagnostics, useFundBacktest, useFundBacktestIndicators, useFundCompany,
  useFundStockReportDates, useFundStockHistory, useFundBondHistory, useFundAllocHistory,
  useFundHolderStructure, useFundManagerPerformance, useFundManagerStyle, useFundManagerExperience,
  useFundFinTables, useFundNavSnapshot, useFundIndicatorsHistorical, type BacktestParams,
} from "@/lib/queries";

const TABS = [
  { key: "overview", label: "概况", icon: PieChart },
  { key: "performance", label: "收益走势", icon: TrendingUp },
  { key: "holdings", label: "持仓", icon: BarChart3 },
  { key: "allocation", label: "资产配置", icon: Wallet },
  { key: "holders", label: "持有人", icon: Users },
  { key: "dividend", label: "分红", icon: Banknote },
  { key: "manager", label: "基金经理", icon: Building2 },
  { key: "finance", label: "财务与诊断", icon: CircleDollarSign },
  { key: "backtest", label: "策略回测", icon: FlaskConical },
] as const;

type TabKey = (typeof TABS)[number]["key"];
const RATE_TYPE: Record<string, string> = { purchase: "申购费率", redeem: "赎回费率", redemption: "赎回费率", management: "管理费", custody: "托管费", service: "销售服务费" };

export default function FundDetailPage() {
  const params = useParams<{ code: string }>();
  const code = decodeURIComponent(params.code ?? "").toUpperCase();
  const [tab, setTab] = React.useState<TabKey>("overview");

  const [navRange, setNavRange] = React.useState("year");
  const [holdMode, setHoldMode] = React.useState<"current" | "stock" | "bond">("current");
  const [reportEndDate, setReportEndDate] = React.useState("");
  const [managerIdSel, setManagerIdSel] = React.useState("");
  const [diagYear, setDiagYear] = React.useState("1");
  const [finKind, setFinKind] = React.useState<"indicators" | "income" | "balance">("indicators");
  const [showCompany, setShowCompany] = React.useState(false);

  // 回测表单状态
  const [indCode, setIndCode] = React.useState("rsi_pct");
  const [buyOp, setBuyOp] = React.useState(">");
  const [buyVal, setBuyVal] = React.useState("0.5");
  const [sellOp, setSellOp] = React.useState("<");
  const [sellVal, setSellVal] = React.useState("0.3");
  const [freq, setFreq] = React.useState("WEEKLY");
  const [maxTimes, setMaxTimes] = React.useState(5);
  const [perAmount, setPerAmount] = React.useState(100);
  const [btParams, setBtParams] = React.useState<BacktestParams | null>(null);

  const prof = useFundProfile(code);
  const nav = useFundNav(code, navRange);
  const navSnap = useFundNavSnapshot(code ? [code] : []);
  const returns = useFundReturns(code);
  const drawdowns = useFundDrawdowns(code);
  const holdings = useFundHoldings(code);
  const alloc = useFundAlloc(code);
  const allocHist = useFundAllocHistory(code);
  const industry = useFundIndustry(code);
  const holders = useFundHolders(code);
  const holderStruct = useFundHolderStructure(code);
  const dividends = useFundDividends(code);
  const market = useFundMarket(code);
  const news = useFundNews(code);
  const diagnostics = useFundDiagnostics(code);
  const finTables = useFundFinTables(code, finKind);
  const reportDates = useFundStockReportDates(code);
  const activeEndDate = reportEndDate || reportDates.data[0]?.endDate || "";
  const stockHist = useFundStockHistory(holdMode === "stock" ? code : "", holdMode === "stock" ? activeEndDate : "");
  const bondHist = useFundBondHistory(holdMode === "bond" ? code : "", holdMode === "bond" ? activeEndDate : "");
  const indicatorsHist = useFundIndicatorsHistorical(tab === "performance" ? code : "");

  const p = prof.data;
  const pReady = prof.status === "live" && prof.fresh && Boolean(p?.name);
  const managerId = managerIdSel || p?.managerList?.[0]?.managerId || "";
  const managers = useFundManagers(tab === "manager" ? managerId : "");
  const mgrPerf = useFundManagerPerformance(tab === "manager" ? managerId : "");
  const mgrStyle = useFundManagerStyle(tab === "manager" ? managerId : "");
  const mgrExp = useFundManagerExperience(tab === "manager" ? managerId : "");
  const company = useFundCompany(showCompany && p?.companyId ? p.companyId : "");

  const backtestIndicators = useFundBacktestIndicators();
  const backtest = useFundBacktest(btParams);
  const selectedIndicator = backtestIndicators.data.find((i) => i.code === indCode);
  const availableOps = (selectedIndicator?.operations || ">,>").split("/").filter(Boolean);

  const runBacktest = () => {
    setBtParams({
      thscode: code,
      buy_conditions: JSON.stringify({ indicator_code: indCode, operator: buyOp, value: Number(buyVal) || 0 }),
      sell_conditions: JSON.stringify({ indicator_code: indCode, operator: sellOp, value: Number(sellVal) || 0 }),
      buy_frequency_type: freq,
      max_buy_times: Math.max(1, Math.round(maxTimes)),
      per_buy_amount: Math.max(1, Math.round(perAmount)),
    });
  };

  const lastNav = nav.data[nav.data.length - 1];
  const unitBase = nav.data[0]?.unitNav || 1;
  const adjBase = nav.data[0]?.adjNav || 1;
  const latestStruct = holderStruct.data[holderStruct.data.length - 1];
  const latestIndHist = (indicatorsHist.data as any[])[0];

  return (
    <div className="animate-fade-up space-y-5">
      <div className="flex items-center gap-1.5 text-[11.5px] text-faint">
        <Link href="/fund" className="flex items-center gap-1 hover:text-accent"><ArrowLeft size={12} /> 公募基金</Link>
        <ChevronRight size={11} />
        <span className="text-white/85">{pReady ? p.name : code}</span>
      </div>

      <Card className="p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[22px] font-bold tracking-tight text-white">{pReady ? p.name : code}</h1>
              {pReady && <Badge tone="violet">{p.fundType}</Badge>}
              {pReady && p.companyName && (
                <button onClick={() => setShowCompany(true)} className="rounded-md bg-accent/10 px-2 py-0.5 text-[11px] text-accent hover:bg-accent/20">{p.companyName}</button>
              )}
            </div>
            <div className="mt-1 text-[11.5px] text-faint">{code} · 基金经理 {pReady ? p.manager : "--"}</div>
          </div>
          <SourceBadge status={prof.status} error={prof.error} onRefresh={prof.refresh} loading={prof.loading} />
        </div>
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            { l: `单位净值（${lastNav ? new Date(lastNav.time + 8 * 3600_000).toISOString().slice(0, 10) : "最新"}）`, v: lastNav ? lastNav.unitNav.toFixed(4) : p?.unitNav != null ? p.unitNav.toFixed(4) : "--" },
            { l: "累计/复权参考净值", v: lastNav ? lastNav.adjNav.toFixed(4) : "--" },
            { l: "净值日涨幅", v: navSnap.data[0]?.changePct != null ? fmtPct(navSnap.data[0].changePct) : "--" },
            { l: "最新规模", v: p?.fundScale != null ? fmtMoney(p.fundScale) : "--" },
          ].map((x) => (
            <div key={x.l} className="rounded-xl border border-line bg-white/[0.02] p-3">
              <div className="text-[10.5px] text-faint">{x.l}</div>
              <div className="tnum mt-1 text-[17px] font-semibold text-white/90">{x.v}</div>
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
            <SectionHeader title="基金档案与交易规则" icon={PieChart} />
            <KV k="成立日期" v={pReady ? p.establishDate : "--"} />
            <KV k="管理人" v={pReady ? p.manager : "--"} />
            <KV k="管理公司" v={pReady ? p.companyName : "--"} />
            <KV k="跟踪指数/基准" v={pReady && p.benchmark ? p.benchmark : "--"} />
            <KV k="管理费/托管费" v={pReady ? p.purchase : "--"} />
            {pReady && p.tradeRules && p.tradeRules.length > 0 && (
              <div className="mt-3 border-t border-line/60 pt-3">
                <div className="mb-2 text-[11px] text-faint">申赎确认时间轴</div>
                <div className="space-y-2">
                  {p.tradeRules.map((t, i) => (
                    <div key={i} className="flex items-center justify-between text-[12px]"><span className="text-mute">{t.title}</span><span className="text-white/85">{t.time}</span></div>
                  ))}
                </div>
              </div>
            )}
          </Card>
          <div className="space-y-4">
            <Card className="p-5">
              <SectionHeader title="费率结构" icon={CircleDollarSign} />
              <LiveGate state={prof} emptyCheck={(d) => !(d.rates && d.rates.length)} height={80}>
                {(d) => (
                  <div className="max-h-52 overflow-auto">
                    <table className="w-full border-collapse text-[12px]">
                      <thead><tr className="border-b border-line text-left text-faint"><th className="py-2">费率类型</th><th className="py-2">档位条件</th><th className="py-2 text-right">标准</th><th className="py-2 text-right">优惠</th></tr></thead>
                      <tbody>
                        {(d.rates ?? []).map((r, i) => (
                          <tr key={i} className="border-b border-line/50"><td className="py-1.5 text-white/85">{RATE_TYPE[r.type] ?? r.type}</td><td className="py-1.5 text-mute">{r.condition}</td><td className="tnum py-1.5 text-right text-mute">{r.standard}</td><td className="tnum py-1.5 text-right text-accent">{r.discounted || "--"}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </LiveGate>
            </Card>
            <Card className="p-5">
              <SectionHeader title="基金相关资讯" icon={Activity} />
              <LiveGate state={news} emptyCheck={(d) => !d.length} height={60}>
                {(list) => <div className="space-y-2">{list.slice(0, 5).map((n) => <div key={n.id} className="truncate text-[12px] text-white/85">{n.title}</div>)}</div>}
              </LiveGate>
            </Card>
            <Card className="p-5">
              <SectionHeader title="场内实时行情（ETF / LOF 适用）" icon={Activity} />
              <LiveGate state={market} emptyCheck={(d) => !d.length || !d[0].last} emptyTitle="该基金无场内实时交易行情" height={80}>
                {(list) => { const q = list[0]; return <div className="grid grid-cols-3 gap-3 text-[12px]"><div><div className="text-faint">最新价</div><div className="tnum mt-1 text-[16px] text-white">{q.last.toFixed(3)}</div></div><div><div className="text-faint">涨跌幅</div><div className={cn("tnum mt-1 text-[16px]", q.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(q.changePct)}</div></div><div><div className="text-faint">成交额</div><div className="tnum mt-1 text-white/85">{fmtMoney(q.amount)}</div></div></div>; }}
              </LiveGate>
            </Card>
          </div>
        </div>
      )}

      {tab === "performance" && (
        <>
          <Card className="p-5">
            <SectionHeader title="净值收益率曲线（起点归一化 0%）" subtitle="单位净值与复权净值各自相对期初的累计涨跌幅" icon={TrendingUp} extra={<Tabs size="sm" tabs={[{ key: "month", label: "近1月" }, { key: "tmonth", label: "近3月" }, { key: "hyear", label: "近6月" }, { key: "year", label: "近1年" }, { key: "tyear", label: "近3年" }]} active={navRange} onChange={setNavRange} />} />
            <LiveGate state={nav} emptyCheck={(d) => !d.length} height={240}>
              {(rows) => {
                const bU = rows[0]?.unitNav || 1;
                const bA = rows[0]?.adjNav || 1;
                return (
                  <LineChart
                    series={[
                      { name: "单位净值涨幅(%)", color: "#22d3ee", data: rows.map((n) => ({ time: n.time, value: Math.round((n.unitNav / bU - 1) * 10000) / 100 })), fill: true },
                      { name: "复权净值涨幅(%)", color: "#818cf8", data: rows.map((n) => ({ time: n.time, value: Math.round((n.adjNav / bA - 1) * 10000) / 100 })), dashed: true },
                    ]}
                    height={280}
                    yFmt={(v) => `${v.toFixed(1)}%`}
                  />
                );
              }}
            </LiveGate>
          </Card>
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <SectionHeader title="回报梯度与同类排名" icon={BarChart3} />
              <LiveGate state={returns} emptyCheck={(d) => !d.length} height={100}>
                {(rows) => (
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    {rows.map((r) => (
                      <div key={r.range} className="rounded-xl border border-line bg-white/[0.02] p-3">
                        <div className="text-[10.5px] text-faint">{r.label}</div>
                        <div className={cn("tnum mt-1 text-[17px] font-semibold", r.value >= 0 ? "text-up" : "text-down")}>{fmtPct(r.value)}</div>
                        {r.rank != null && <div className="mt-0.5 text-[9.5px] text-faint">排名 {r.rank}/{r.total ?? "--"}</div>}
                      </div>
                    ))}
                  </div>
                )}
              </LiveGate>
            </Card>
            <Card className="p-5">
              <SectionHeader title="最大回撤幅度（各区间）" icon={Activity} />
              <LiveGate state={drawdowns} height={100}>
                {(rows) => <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">{rows.map((r) => <div key={r.range} className="rounded-xl border border-line bg-white/[0.02] p-3"><div className="text-[10.5px] text-faint">{r.label}</div><div className="tnum mt-1 text-[16px] font-semibold text-down">{fmtPct(r.value)}</div></div>)}</div>}
              </LiveGate>
            </Card>
          </div>
          {latestIndHist && (
            <Card className="p-5">
              <SectionHeader title="历史行情衍生指标（最新一期）" icon={Gauge} extra={<SourceBadge status={indicatorsHist.status} error={indicatorsHist.error} onRefresh={indicatorsHist.refresh} loading={indicatorsHist.loading} />} />
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-[12px]">
                {Object.entries(latestIndHist).filter(([k, v]) => k !== "thscode" && typeof v === "number").map(([k, v]) => (
                  <div key={k} className="rounded-lg border border-line p-2.5"><div className="font-mono text-[10.5px] text-faint">{k}</div><div className="tnum mt-1 text-white/90">{Number(v).toFixed(4)}</div></div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}

      {tab === "holdings" && (
        <Card className="p-5">
          <SectionHeader
            title="基金持仓明细"
            subtitle="当前前十大重仓 或 指定季度历史股票/债券持仓"
            icon={BarChart3}
            extra={
              <div className="flex flex-wrap items-center gap-2">
                <Tabs size="sm" tabs={[{ key: "current", label: "当前重仓" }, { key: "stock", label: "历史股票" }, { key: "bond", label: "历史债券" }]} active={holdMode} onChange={(k) => setHoldMode(k as "current" | "stock" | "bond")} />
                {holdMode !== "current" && (
                  <select value={activeEndDate} onChange={(e) => setReportEndDate(e.target.value)} className="rounded-lg border border-line bg-ink-900 px-2 py-1 text-[12px] text-white">
                    {reportDates.data.map((r) => <option key={r.endDate} value={r.endDate}>{r.label}</option>)}
                  </select>
                )}
              </div>
            }
          />
          <LiveGate state={holdMode === "current" ? holdings : holdMode === "stock" ? stockHist : bondHist} emptyCheck={(d) => !d.length} height={180}>
            {(list) => (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-[12px]">
                  <thead><tr className="border-b border-line text-left text-[10.5px] text-faint"><th className="py-2.5 pr-3">序号</th><th className="py-2.5 pr-3">证券名称</th><th className="py-2.5 pr-3 text-right">持仓市值</th><th className="py-2.5 pr-3 text-right">占比</th>{holdMode === "current" && <><th className="py-2.5 pr-3 text-right">持股数</th><th className="py-2.5 text-right">区间涨跌</th></>}</tr></thead>
                  <tbody>
                    {list.slice(0, 50).map((h, i) => (
                      <tr key={`${h.thscode}-${i}`} className="border-b border-line/50">
                        <td className="py-2.5 pr-3 text-faint">{i + 1}</td>
                        <td className="py-2.5 pr-3"><Link href={`/stock/${encodeURIComponent(h.thscode)}`} className="text-white/90 hover:text-accent">{h.name || h.thscode}</Link><div className="tnum text-[10px] text-faint">{h.thscode}</div></td>
                        <td className="tnum py-2.5 pr-3 text-right text-white/85">{fmtMoney(h.marketValue)}</td>
                        <td className="tnum py-2.5 pr-3 text-right text-accent">{h.weight.toFixed(2)}%</td>
                        {holdMode === "current" && <><td className="tnum py-2.5 pr-3 text-right text-mute">{fmtNum(h.shares, 0)}</td><td className={cn("tnum py-2.5 text-right", h.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(h.changePct)}</td></>}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </LiveGate>
        </Card>
      )}

      {tab === "allocation" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <SectionHeader title="最新资产配置比例" icon={PieChart} />
              <LiveGate state={alloc} emptyCheck={(d) => !d.length} height={160}>
                {(items) => <Donut centerValue={`${items.reduce((a, b) => a + b.value, 0).toFixed(0)}%`} centerLabel="合计占比" items={items.map((a) => ({ name: `${a.name} ${a.value.toFixed(2)}%`, value: a.value }))} />}
              </LiveGate>
            </Card>
            <Card className="p-5">
              <SectionHeader title="行业配置（最新报告期）" icon={BarChart3} />
              <LiveGate state={industry} emptyCheck={(d) => !d.length} height={160}>
                {(items) => (
                  <div className="space-y-2">
                    {items.slice(0, 10).map((it) => (
                      <div key={it.name} className="flex items-center gap-3 text-[12px]"><span className="w-24 shrink-0 truncate text-mute">{it.name}</span><ProgressBar value={it.value} max={Math.max(...items.map((x) => x.value), 1)} className="flex-1" /><span className="tnum w-12 text-right text-white/85">{it.value.toFixed(2)}%</span></div>
                    ))}
                  </div>
                )}
              </LiveGate>
            </Card>
          </div>
          <Card className="p-5">
            <SectionHeader title="资产配置历史趋势（多报告期）" icon={TrendingUp} />
            <LiveGate state={allocHist} emptyCheck={(d) => !d.length} height={180}>
              {(rows) => <LineChart series={[{ name: "股票%", color: "#22d3ee", data: rows.map((r) => ({ time: r.time, value: r.stock })) }, { name: "债券%", color: "#f5a623", data: rows.map((r) => ({ time: r.time, value: r.bond })) }, { name: "现金存款%", color: "#818cf8", data: rows.map((r) => ({ time: r.time, value: r.deposit })) }]} height={240} yFmt={(v) => `${v.toFixed(1)}%`} />}
            </LiveGate>
          </Card>
        </div>
      )}

      {tab === "holders" && (
        <div className="space-y-4">
          <Card className="p-5">
            <SectionHeader title="持有人结构" subtitle={`报告期 ${latestStruct?.date ?? "--"}`} icon={Users} />
            <LiveGate state={holderStruct} emptyCheck={(d) => !d.length} height={100}>
              {(rows) => { const s = rows[rows.length - 1]; return (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-4">
                    <div><div className="mb-1 flex justify-between text-[12px]"><span className="text-mute">机构持有占比</span><span className="tnum text-accent">{s.instPct.toFixed(2)}%</span></div><ProgressBar value={s.instPct} tone="accent" /></div>
                    <div><div className="mb-1 flex justify-between text-[12px]"><span className="text-mute">个人持有占比</span><span className="tnum text-gold">{s.retailPct.toFixed(2)}%</span></div><ProgressBar value={s.retailPct} tone="gold" /></div>
                  </div>
                  <div className="text-[11.5px] text-mute">持有人户数 {fmtNum(s.holderCount, 0)} · 户均份额 {fmtNum(s.avgShare, 0)}</div>
                </div>
              ); }}
            </LiveGate>
          </Card>
          <Card className="p-5">
            <SectionHeader title="前十大持有人" icon={Users} />
            <LiveGate state={holders} emptyCheck={(d) => !d.length} height={120}>
              {(rows) => (
                <div className="space-y-2">
                  {rows.map((h, i) => (
                    <div key={i} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white/[0.02] px-4 py-3">
                      <div className="min-w-0"><div className="truncate text-[13px] text-white/85">{h.holderName || "持有人"}</div><div className="text-[10.5px] text-faint">{h.holderType} · {h.reportDate}</div></div>
                      <div className="shrink-0 text-right"><div className="tnum text-[13px] text-white/85">{h.weight.toFixed(2)}%</div><div className="tnum text-[10px] text-faint">{fmtNum(h.shares, 0)} 份</div></div>
                    </div>
                  ))}
                </div>
              )}
            </LiveGate>
          </Card>
        </div>
      )}

      {tab === "dividend" && (
        <Card className="p-5">
          <SectionHeader title="分红记录" subtitle="按除息日倒序" icon={Banknote} />
          <LiveGate state={dividends} emptyCheck={(d) => !d.length} height={120}>
            {(rows) => (
              <div className="space-y-2">
                {rows.map((d, i) => (
                  <div key={i} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-white/[0.02] px-4 py-3">
                    <div><div className="text-[13px] font-semibold text-gold">每 10 份派现 {d.value} 元（税前）</div><div className="tnum mt-0.5 text-[11px] text-faint">除息日 {d.date} · 权益登记日 {d.registrationDate && d.registrationDate !== "--" ? d.registrationDate : "--"}</div></div>
                    <Badge tone="neutral">{d.type}</Badge>
                  </div>
                ))}
              </div>
            )}
          </LiveGate>
        </Card>
      )}

      {tab === "manager" && (
        <div className="space-y-4">
          {pReady && p.managerList && p.managerList.length > 1 && (
            <div className="flex flex-wrap gap-2">{p.managerList.map((m) => <button key={m.managerId} onClick={() => setManagerIdSel(m.managerId)} className={cn("rounded-lg px-3 py-1.5 text-[12px]", managerId === m.managerId ? "bg-accent/15 text-accent" : "bg-white/5 text-mute")}>{m.name}</button>)}</div>
          )}
          <LiveGate state={managers} emptyCheck={(d) => !d.length} emptyTitle={pReady ? "未获取到该基金经理档案" : "请先等待基金档案加载完成"} height={140}>
            {(rows) => { const m = rows[0]; return (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <Card className="p-5 lg:col-span-2">
                  <SectionHeader title={`基金经理 · ${m.name}`} subtitle={m.company} icon={Building2} extra={<Badge tone="accent">{m.managerId}</Badge>} />
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    <div className="rounded-lg border border-line p-3"><div className="text-[10.5px] text-faint">任职天数（本基金）</div><div className="tnum mt-1 text-[16px] text-white/90">{p.managerList?.[0]?.tenureDays != null ? `${p.managerList[0].tenureDays} 天` : "--"}</div></div>
                    <div className="rounded-lg border border-line p-3"><div className="text-[10.5px] text-faint">任职回报（本基金）</div><div className="tnum mt-1 text-[16px] text-up">{p.managerList?.[0]?.tenureReturnPct != null ? fmtPct(p.managerList[0].tenureReturnPct) : "--"}</div></div>
                    <div className="rounded-lg border border-line p-3"><div className="text-[10.5px] text-faint">年化回报</div><div className="tnum mt-1 text-[16px] text-white/90">{m.annualReturnPct != null ? fmtPct(m.annualReturnPct) : "--"}</div></div>
                    <div className="rounded-lg border border-line p-3"><div className="text-[10.5px] text-faint">最大/代表区间回报</div><div className="tnum mt-1 text-[16px] text-white/90">{m.maxReturnPct != null ? fmtPct(m.maxReturnPct) : "--"}</div></div>
                  </div>
                  {m.resume && <p className="mt-4 text-[12px] leading-relaxed text-mute">{m.resume}</p>}
                </Card>
                <Card className="p-5 lg:col-span-2">
                  <SectionHeader title="经理任职表现走势" subtitle="近一年经理收益指标" icon={TrendingUp} />
                  <LiveGate state={mgrPerf} emptyCheck={(d) => !d.length} height={180}>
                    {(rows) => <LineChart series={[{ name: "经理收益率(%)", color: "#22d3ee", data: rows.map((x) => ({ time: x.time, value: x.value })), fill: true }]} height={220} yFmt={(v) => `${v.toFixed(2)}%`} />}
                  </LiveGate>
                </Card>
                <Card className="p-5">
                  <SectionHeader title="投资风格" icon={Gauge} />
                  <LiveGate state={mgrStyle} height={120}>
                    {(s) => (
                      <div className="space-y-2 text-[12px]">
                        <div><span className="text-faint">代表基金：</span>{s.repFundCode ? <Link href={`/fund/${encodeURIComponent(s.repFundCode)}`} className="text-accent hover:underline">{s.repFund} ({s.repFundCode})</Link> : (s.repFund || "--")}</div>
                        {s.idea && <p className="leading-relaxed text-mute">{s.idea}</p>}
                        <div className="text-faint">行业配置规模历史分布（按年份）：</div>
                        {s.prefs.slice(0, 6).map((pr, idx) => (
                          <div key={idx} className="flex items-center justify-between rounded-lg border border-line/60 px-3 py-1.5"><span>{pr.reportTag} 年</span><span className="tnum text-white/85">{pr.scale != null ? fmtMoney(pr.scale) : "--"}</span></div>
                        ))}
                      </div>
                    )}
                  </LiveGate>
                </Card>
                <Card className="p-5">
                  <SectionHeader title="重仓资产与投资经历" icon={Building2} />
                  <LiveGate state={mgrExp} height={120}>
                    {(e) => (
                      <div className="max-h-80 space-y-3 overflow-auto text-[12px]">
                        {e.heavyAssets.length > 0 && <div><div className="mb-1.5 text-faint">代表重仓股/资产</div><div className="flex flex-wrap gap-1.5">{e.heavyAssets.map((h, i) => <span key={i} className="rounded bg-white/5 px-2 py-1 text-mute"><b className="text-white/85 font-normal">{h.name}</b> ({h.kind}){h.scale ? ` ${h.scale}%` : ""}</span>)}</div></div>}
                        <div className="space-y-1.5">
                          {e.history.slice(0, 15).map((h, i) => (
                            <div key={i} className="flex items-center justify-between rounded-lg border border-line/60 px-2.5 py-1.5"><div className="min-w-0 truncate text-white/85">{h.name} <span className="text-[10px] text-faint">{h.start}~{h.end}</span></div><span className="tnum ml-2 shrink-0 text-accent">{h.profit}</span></div>
                          ))}
                        </div>
                      </div>
                    )}
                  </LiveGate>
                </Card>
              </div>
            ); }}
          </LiveGate>
        </div>
      )}

      {tab === "finance" && (
        <div className="space-y-4">
          <Card className="p-5">
            <SectionHeader title="基金财务报表数据" icon={CircleDollarSign} extra={<Tabs size="sm" tabs={[{ key: "indicators", label: "主要财务指标" }, { key: "income", label: "利润表" }, { key: "balance", label: "资产负债表" }]} active={finKind} onChange={(k) => setFinKind(k as "indicators" | "income" | "balance")} />} />
            <LiveGate state={finTables} emptyCheck={(d) => !d.length} height={140}>
              {(rows) => {
                const cols = rows.slice(-4);
                const last = cols[cols.length - 1];
                return (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-[12px]">
                      <thead><tr className="border-b border-line text-left text-faint"><th className="py-2 pr-3">科目</th>{cols.map((c, i) => <th key={i} className="py-2 px-3 text-right">{c.report}</th>)}</tr></thead>
                      <tbody>{last.items.map((it) => <tr key={it.name} className="border-b border-line/50"><td className="py-2 pr-3 text-mute">{it.name}</td>{cols.map((c, i) => { const f = c.items.find((x) => x.name === it.name); return <td key={i} className="tnum px-3 py-2 text-right text-white/85">{f?.value != null ? (Math.abs(f.value) < 100 ? f.value.toFixed(4) : fmtMoney(f.value)) : "--"}</td>; })}</tr>)}</tbody>
                    </table>
                  </div>
                );
              }}
            </LiveGate>
          </Card>
          <Card className="p-5">
            <SectionHeader title="基金诊断评分" subtitle="不同持有年限维度的综合评分" icon={Gauge} extra={<SourceBadge status={diagnostics.status} error={diagnostics.error} onRefresh={diagnostics.refresh} loading={diagnostics.loading} />} />
            <LiveGate state={diagnostics} emptyCheck={(d) => !d.length} height={140}>
              {(rows) => {
                const active = rows.find((r) => r.year === diagYear) ?? rows[0];
                return (
                  <div>
                    <div className="mb-4 flex gap-2">{rows.map((r) => <button key={r.year} onClick={() => setDiagYear(r.year)} className={cn("rounded-lg px-3 py-1.5 text-[12px]", active.year === r.year ? "bg-accent/15 text-accent" : "bg-white/5 text-mute")}>{r.year === "1" ? "近1年视角" : r.year === "3" ? "近3年视角" : `${r.year} 年维度`}</button>)}</div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {active.scores.map((s) => <div key={s.name} className="rounded-xl border border-line bg-white/[0.02] p-3.5"><div className="flex justify-between text-[12px]"><span className="text-mute">{s.name}</span><span className="tnum font-bold text-accent">{s.value.toFixed(1)}</span></div><ProgressBar value={s.value} max={10} className="mt-2" /></div>)}
                    </div>
                    {active.resilience.length > 0 && <div className="mt-4 flex flex-wrap gap-3">{active.resilience.map((r) => <div key={r.label} className="rounded-lg border border-line px-3 py-2 text-[12px] text-mute">{r.label}：最大回撤 <b className="text-down">{r.maxDown.toFixed(2)}</b> · 夏普 <b className="text-accent">{r.sharpe}</b></div>)}</div>}
                  </div>
                );
              }}
            </LiveGate>
          </Card>
        </div>
      )}

      {tab === "backtest" && (
        <div className="space-y-4">
          <Card className="p-5">
            <SectionHeader title="在线指标策略回测" subtitle="参数提交后调用 /fund/backtest/result，计算约需 5~25 秒，请耐心等待" icon={FlaskConical} />
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <label className="text-[12px] text-faint">回测指标<select value={indCode} onChange={(e) => { const c = e.target.value; setIndCode(c); const ind = backtestIndicators.data.find((x) => x.code === c); const ops = (ind?.operations || ">, <").split("/").filter(Boolean); if (ops.length) { setBuyOp(ops[0]); setSellOp(ops[1] ?? ops[0]); } }} className="mt-1 w-full rounded-lg border border-line bg-ink-900 px-2.5 py-2 text-[12px] text-white">{backtestIndicators.data.map((i) => <option key={i.code} value={i.code}>{i.name} ({i.code})</option>)}{!backtestIndicators.data.some((i) => i.code === indCode) && <option value={indCode}>{indCode}</option>}</select></label>
              <div className="text-[12px] text-faint">买入条件<div className="mt-1 flex gap-1"><select value={buyOp} onChange={(e) => setBuyOp(e.target.value)} className="w-16 rounded-lg border border-line bg-ink-900 px-1 py-2 text-center text-white">{availableOps.map((o) => <option key={o} value={o}>{o}</option>)}</select><input value={buyVal} onChange={(e) => setBuyVal(e.target.value)} className="w-full rounded-lg border border-line bg-ink-900 px-2.5 py-2 font-mono text-white" /></div></div>
              <div className="text-[12px] text-faint">卖出条件<div className="mt-1 flex gap-1"><select value={sellOp} onChange={(e) => setSellOp(e.target.value)} className="w-16 rounded-lg border border-line bg-ink-900 px-1 py-2 text-center text-white">{availableOps.map((o) => <option key={o} value={o}>{o}</option>)}</select><input value={sellVal} onChange={(e) => setSellVal(e.target.value)} className="w-full rounded-lg border border-line bg-ink-900 px-2.5 py-2 font-mono text-white" /></div></div>
              <label className="text-[12px] text-faint">买入频率<select value={freq} onChange={(e) => setFreq(e.target.value)} className="mt-1 w-full rounded-lg border border-line bg-ink-900 px-2.5 py-2 text-white"><option value="WEEKLY">每周 (WEEKLY)</option><option value="MONTHLY">每月 (MONTHLY)</option></select></label>
              <label className="text-[12px] text-faint">最大买入次数<input type="number" value={maxTimes} onChange={(e) => setMaxTimes(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-line bg-ink-900 px-2.5 py-2 text-white" /></label>
              <label className="text-[12px] text-faint">每次买入金额（元）<input type="number" value={perAmount} onChange={(e) => setPerAmount(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-line bg-ink-900 px-2.5 py-2 text-white" /></label>
            </div>
            <button onClick={runBacktest} className="mt-4 rounded-xl bg-gradient-to-r from-accent to-accent-2 px-6 py-2.5 text-[13px] font-semibold text-ink-950">运行回测</button>
          </Card>
          <Card className="p-5">
            {!btParams ? (
              <div className="py-12 text-center text-[12.5px] text-faint">请配置上方策略参数并点击「运行回测」，此处将展示真实策略收益、超额收益与交易明细</div>
            ) : (
              <LiveGate state={backtest} height={260}>
                {(bt) => (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-mute">
                      <span>回测区间：<span className="tnum text-white/85">{bt.startDate} ~ {bt.endDate}</span> · 交易笔数 {bt.tradeCount}</span>
                      <SourceBadge status={backtest.status} error={backtest.error} onRefresh={backtest.refresh} loading={backtest.loading} />
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                      {[
                        { l: "策略收益率", v: bt.strategyReturn, cls: "text-up" },
                        { l: "基金同期收益率", v: bt.fundReturn, cls: "text-white" },
                        { l: "超额收益率", v: bt.excessReturn, cls: (bt.excessReturn ?? 0) >= 0 ? "text-up" : "text-down" },
                        { l: "最大回撤", v: bt.maxDrawdown, cls: "text-down" },
                        { l: "胜率", v: bt.winRate, cls: "text-accent" },
                      ].map((x) => <div key={x.l} className="rounded-xl border border-line bg-white/[0.02] p-3"><div className="text-[10.5px] text-faint">{x.l}</div><div className={cn("tnum mt-1 text-[17px] font-semibold", x.cls)}>{x.v == null ? "--" : fmtPct(x.v)}</div></div>)}
                    </div>
                    {bt.curve.length > 0 && <LineChart series={[{ name: "策略累计收益率(%)", color: "#22d3ee", data: bt.curve, fill: true }]} height={260} yFmt={(v) => `${v.toFixed(1)}%`} />}
                    {bt.trades.length > 0 && (
                      <div className="max-h-64 overflow-auto">
                        <table className="w-full border-collapse text-[12px]">
                          <thead><tr className="border-b border-line text-left text-faint"><th className="py-2">日期</th><th className="py-2">方向</th><th className="py-2 text-right">净值/价格</th><th className="py-2 text-right">金额</th><th className="py-2 text-right">份额</th></tr></thead>
                          <tbody>{bt.trades.slice(0, 30).map((t, i) => <tr key={i} className="border-b border-line/50"><td className="tnum py-1.5 text-mute">{t.date}</td><td className="py-1.5"><Badge tone={t.type === "BUY" ? "up" : "down"}>{t.type}</Badge></td><td className="tnum py-1.5 text-right">{t.price.toFixed(4)}</td><td className="tnum py-1.5 text-right">{t.amount.toFixed(0)}</td><td className="tnum py-1.5 text-right">{t.shares.toFixed(2)}</td></tr>)}</tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </LiveGate>
            )}
          </Card>
        </div>
      )}

      {showCompany && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/75 p-4 backdrop-blur-sm" onClick={() => setShowCompany(false)}>
          <div className="w-full max-w-lg rounded-2xl border border-line bg-ink-900 p-6" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between"><h3 className="text-[16px] font-bold text-white">基金公司详情</h3><button onClick={() => setShowCompany(false)} className="rounded border border-line p-1 text-mute"><X size={14} /></button></div>
            <LiveGate state={company} height={100}>
              {(c) => <div className="mt-4 space-y-1"><KV k="公司名称" v={c.name} /><KV k="成立日期" v={c.establishDate} /><KV k="旗下基金数" v={`${c.totalFunds} 只`} /><KV k="管理总规模" v={fmtMoney(c.totalAum)} /><div className="tnum pt-2 text-[11px] text-faint">公司 ID：{c.companyId}</div></div>}
            </LiveGate>
          </div>
        </div>
      )}

      <div className="pb-4 text-center text-[10.5px] text-faint">数据来源：金融数据服务实时接口 · 不构成投资建议</div>
    </div>
  );
}
