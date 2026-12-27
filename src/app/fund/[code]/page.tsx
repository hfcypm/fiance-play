"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ChevronRight, PieChart, TrendingUp, BarChart3, Users, Banknote, Wallet, Activity, Building2, CircleDollarSign, Gauge, FlaskConical, X, CandlestickChart } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtMoney, fmtPct, fmtNum } from "@/lib/format";
import { Card, SectionHeader, KV, SourceBadge, Badge, LiveGate, Tabs, ProgressBar } from "@/components/ui";
import { CandleChart, LineChart } from "@/components/charts";
import { useFundProfile, useFundNav, useFundReturns, useFundHoldings, useFundManagers, useFundDividends, useFundMarket, useFundDrawdowns, useFundNews, useFundCompany, useFundStockReportDates, useFundBondReportDates, useFundStockHistory, useFundBondHistory, useFundManagerPerformance, useFundManagerStyle, useFundManagerExperience, useFundNavSnapshot, useFundIndicatorsHistorical, useFundNavVolatility, useFundKline } from "@/lib/queries";
import { BacktestPanel } from "@/modules/fund/components/BacktestPanel";
import { FundFinancePanel } from "@/modules/fund/components/FundFinancePanel";
import { AllocationPanel } from "@/modules/fund/components/AllocationPanel";
import { HoldersPanel } from "@/modules/fund/components/HoldersPanel";

const TABS = [
  { key: "overview", label: "概况", icon: PieChart },
  { key: "performance", label: "收益走势", icon: TrendingUp },
  { key: "market", label: "场内行情", icon: CandlestickChart },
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
  const [showCompany, setShowCompany] = React.useState(false);
  const [klineDays, setKlineDays] = React.useState(365);

  const prof = useFundProfile(code);
  const nav = useFundNav(code, navRange);
  const navSnap = useFundNavSnapshot(code ? [code] : []);
  const returns = useFundReturns(tab === "performance" ? code : "");
  const drawdowns = useFundDrawdowns(tab === "performance" ? code : "");
  const volatility = useFundNavVolatility(tab === "performance" ? [code] : []);
  const kline = useFundKline(tab === "market" ? code : "", { rangeDays: klineDays });
  const holdings = useFundHoldings(tab === "holdings" && holdMode === "current" ? code : "");
  const dividends = useFundDividends(tab === "dividend" ? code : "");
  const market = useFundMarket(tab === "overview" ? code : "");
  const news = useFundNews(tab === "overview" ? code : "");
  const stockDates = useFundStockReportDates(tab === "holdings" && holdMode === "stock" ? code : "");
  const bondDates = useFundBondReportDates(tab === "holdings" && holdMode === "bond" ? code : "");
  const reportDates = holdMode === "bond" ? bondDates : stockDates;
  const activeEndDate = reportEndDate || reportDates.data[0]?.endDate || "";
  const stockHist = useFundStockHistory(tab === "holdings" && holdMode === "stock" ? code : "", holdMode === "stock" ? activeEndDate : "");
  const bondHist = useFundBondHistory(tab === "holdings" && holdMode === "bond" ? code : "", holdMode === "bond" ? activeEndDate : "");
  const indicatorsHist = useFundIndicatorsHistorical(tab === "performance" ? code : "");

  const p = prof.data;
  const pReady = prof.status === "live" && prof.fresh && Boolean(p?.name);
  const managerId = managerIdSel || p?.managerList?.[0]?.managerId || "";
  const managers = useFundManagers(tab === "manager" ? managerId : "");
  const mgrPerf = useFundManagerPerformance(tab === "manager" ? managerId : "");
  const mgrStyle = useFundManagerStyle(tab === "manager" ? managerId : "");
  const mgrExp = useFundManagerExperience(tab === "manager" ? managerId : "");
  const company = useFundCompany(showCompany && p?.companyId ? p.companyId : "");

  const lastNav = nav.data[nav.data.length - 1];
  const unitBase = nav.data[0]?.unitNav || 1;
  const adjBase = nav.data[0]?.adjNav || 1;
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
          <SourceBadge status={prof.status} error={prof.error} updatedAt={prof.updatedAt} onRefresh={prof.refresh} loading={prof.loading} />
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
                {(list) => { const q = list[0]; return <div className="grid grid-cols-3 gap-3 text-[12px]"><div><div className="text-faint">最新价</div><div className="tnum mt-1 text-[16px] text-white">{q.last?.toFixed(3) ?? "--"}</div></div><div><div className="text-faint">涨跌幅</div><div className={cn("tnum mt-1 text-[16px]", q.changePct == null ? "text-faint" : q.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(q.changePct)}</div></div><div><div className="text-faint">成交额</div><div className="tnum mt-1 text-white/85">{fmtMoney(q.amount)}</div></div></div>; }}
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
          <Card className="p-5">
            <SectionHeader
              title="净值波动 RSI（最新）"
              subtitle="nav-volatility · 上游原值 0–1 比例，与历史指标 rsi_pct 相差 100 倍"
              icon={Activity}
              extra={<SourceBadge status={volatility.status} error={volatility.error} updatedAt={volatility.updatedAt} onRefresh={volatility.refresh} loading={volatility.loading} />}
            />
            <LiveGate state={volatility} emptyCheck={(rows) => !rows.some((r) => r.thscode === code)} emptyTitle="上游未返回该基金的净值波动指标" height={80}>
              {(rows) => {
                const row = rows.find((r) => r.thscode === code);
                if (!row || row.rsi == null) return null;
                return (
                  <div className="flex flex-wrap items-center gap-5">
                    <div>
                      <div className="tnum text-[30px] font-bold leading-none text-white">{row.rsi.toFixed(4)}</div>
                      <div className="mt-1 text-[10.5px] text-faint">RSI 原值（0–1）</div>
                    </div>
                    <div className="min-w-52 flex-1">
                      <ProgressBar value={row.rsi * 100} max={100} />
                      <div className="mt-1.5 flex justify-between text-[10.5px] text-faint"><span>0 低波动</span><span>1 高波动</span></div>
                    </div>
                  </div>
                );
              }}
            </LiveGate>
          </Card>
          {latestIndHist && (
            <Card className="p-5">
              <SectionHeader title="历史行情衍生指标（最新一期）" icon={Gauge} extra={<SourceBadge status={indicatorsHist.status} error={indicatorsHist.error} updatedAt={indicatorsHist.updatedAt} onRefresh={indicatorsHist.refresh} loading={indicatorsHist.loading} />} />
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 text-[12px]">
                {Object.entries(latestIndHist).filter(([k, v]) => k !== "thscode" && typeof v === "number").map(([k, v]) => (
                  <div key={k} className="rounded-lg border border-line p-2.5"><div className="font-mono text-[10.5px] text-faint">{k}</div><div className="tnum mt-1 text-white/90">{Number(v).toFixed(4)}</div></div>
                ))}
              </div>
            </Card>
          )}
        </>
      )}

      {tab === "market" && (
        <Card className="p-5">
          <SectionHeader
            title={`场内日 K 线 · ${pReady ? p.name : code}`}
            subtitle="仅场内 ETF 支持 · 前复权口径 · 查询窗口最长 5 年"
            icon={CandlestickChart}
            extra={
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Tabs
                  size="sm"
                  tabs={[{ key: "90", label: "近3月" }, { key: "180", label: "近6月" }, { key: "365", label: "近1年" }, { key: "1095", label: "近3年" }, { key: "1825", label: "近5年" }]}
                  active={String(klineDays)}
                  onChange={(k) => setKlineDays(Number(k))}
                />
                <SourceBadge status={kline.status} error={kline.error} updatedAt={kline.updatedAt} onRefresh={kline.refresh} loading={kline.loading} />
              </div>
            }
          />
          <LiveGate state={kline} emptyCheck={(d) => !d.length} emptyTitle="该基金暂无场内 K 线数据" emptyHint="场内基金历史日线仅支持 ETF；开放式基金（.OF）无场内行情。" height={280}>
            {(candles) => <CandleChart candles={candles} height={380} showVolume />}
          </LiveGate>
        </Card>
      )}

      {tab === "holdings" && (
        <Card className="p-5">
          <SectionHeader
            title="基金持仓明细"
            subtitle="当前前十大重仓 或 指定季度历史股票/债券持仓"
            icon={BarChart3}
            extra={
              <div className="flex flex-wrap items-center gap-2">
                <Tabs size="sm" tabs={[{ key: "current", label: "当前重仓" }, { key: "stock", label: "历史股票" }, { key: "bond", label: "历史债券" }]} active={holdMode} onChange={(k) => { setHoldMode(k as "current" | "stock" | "bond"); setReportEndDate(""); }} />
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

      {tab === "allocation" && <AllocationPanel key={code} code={code} />}

      {tab === "holders" && <HoldersPanel key={code} code={code} />}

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

      {tab === "finance" && <FundFinancePanel key={code} code={code} />}

      <BacktestPanel key={code} code={code} active={tab === "backtest"} />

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
