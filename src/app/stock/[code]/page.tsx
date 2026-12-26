"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft, ChevronRight, Gauge, LineChart as LineChartIcon, Shield, Wallet,
  Activity, Flame, FileText, BarChart3, ExternalLink, X, Layers,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtMoney, fmtPct, fmtPrice, fmtVolume, fmtTime, fmtDateTime } from "@/lib/format";
import { Card, SectionHeader, ChangeText, Badge, SourceBadge, KV, ProgressBar, LiveGate } from "@/components/ui";
import { CandleChart, LineChart, BarList } from "@/components/charts";
import { QuoteTable } from "@/components/tables";
import {
  useStockDetail, useFinIndicators, useStatements, useHighFrequencyHistorical,
  useHighFrequencyIntraday, useCapitalFlowHistorical, useStockNameLookup,
  useStockSectorMembership, useIndexConstituentQuotes, useNoticeDetail,
  latestReportPeriod, reportOptions,
} from "@/lib/queries";
import { useLive } from "@/hooks/useLive";
import { useWatchlist } from "@/hooks/useWatchlist";

const TABS = [
  { key: "quote", label: "行情", icon: LineChartIcon },
  { key: "fund", label: "资金面", icon: Wallet },
  { key: "valuation", label: "估值", icon: Gauge },
  { key: "financials", label: "财报与指标", icon: BarChart3 },
  { key: "highfreq", label: "高频", icon: Activity },
  { key: "notice", label: "公告与资讯", icon: FileText },
  { key: "event", label: "异动与机构", icon: Flame },
] as const;

type TabKey = (typeof TABS)[number]["key"];
type StmtKind = "income-statements" | "balance-sheets" | "cash-flow-statements";

export default function StockPage() {
  const params = useParams<{ code: string }>();
  const code = decodeURIComponent(params.code ?? "").toUpperCase();
  const [tab, setTab] = React.useState<TabKey>("quote");
  const [adjust, setAdjust] = React.useState("forward");
  const [report, setReport] = React.useState(() => latestReportPeriod());
  const [stmtKind, setStmtKind] = React.useState<StmtKind>("income-statements");
  const [selectedSeq, setSelectedSeq] = React.useState<string | null>(null);
  const [peerSector, setPeerSector] = React.useState<string>("");

  const detail = useStockDetail(code, undefined, adjust);
  const quote = detail.quote;
  const kline = detail.kline;
  const valuation = detail.valuation;
  const flow = detail.flow;
  const adjustList = detail.adjust;
  const auction = detail.auction;
  const notices = detail.notices;
  const abnormal = detail.abnormal;
  const quoteFresh = quote.status === "live" && quote.fresh;
  const q = quoteFresh ? quote.data : null;
  const val = valuation.status === "live" && valuation.fresh ? valuation.data[0] ?? null : null;

  const nameLookup = useStockNameLookup(code);
  const displayName = nameLookup.data || (q?.name || "") || code;

  const indicators = useFinIndicators(code, report);
  const statements = useStatements(code, stmtKind);
  const highFreq = useHighFrequencyHistorical(code);
  const ticks = useHighFrequencyIntraday(code);
  const flowHist = useCapitalFlowHistorical(code);
  const noticeDetail = useNoticeDetail(selectedSeq);
  const sectors = useStockSectorMembership(code);

  const allSectors = React.useMemo(() => {
    const out: { thscode: string; name: string; type: string }[] = [];
    const seen = new Set<string>();
    for (const s of sectors.data) {
      for (const item of s.list) {
        if (item.thscode && !seen.has(item.thscode)) { seen.add(item.thscode); out.push(item); }
      }
    }
    return out;
  }, [sectors.data]);

  const activeSector = allSectors.find((s) => s.thscode === peerSector) ?? allSectors.find((s) => s.type === "industry") ?? allSectors[0];
  const peersRaw = useLive<{ thscode: string; name: string }[]>(
    activeSector ? "/api/a-share-index/constituents/ths-stock-list" : null,
    { thscode: activeSector?.thscode ?? "" },
    [] as { thscode: string; name: string }[],
    (r: any) => (r?.data?.item ?? []).map((o: any) => ({ thscode: String(o.thscode ?? ""), name: String(o.name ?? "") })),
  );
  const peerNameMap = React.useMemo(() => Object.fromEntries(peersRaw.data.map((p) => [p.thscode, p.name])), [peersRaw.data]);
  const peerQuotes = useIndexConstituentQuotes(peersRaw.data.map((p) => p.thscode), peerNameMap);

  const { has, toggle } = useWatchlist();
  const inWatch = has(code);
  const up = (q?.changePct ?? 0) >= 0;
  const latestFlows = flow.data;

  return (
    <div className="animate-fade-up space-y-5">
      <div className="flex items-center gap-1.5 text-[11.5px] text-faint">
        <Link href="/market" className="flex items-center gap-1 hover:text-accent"><ArrowLeft size={12} /> 行情中心</Link>
        <ChevronRight size={11} />
        <span className="text-mute">个股</span>
        <ChevronRight size={11} />
        <span className="text-white/85">{displayName}</span>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-[21px] font-bold tracking-tight text-white">{displayName}</h1>
                <button
                  onClick={() => toggle(code)}
                  className={cn("rounded-md px-1.5 py-1 text-sm transition-colors", inWatch ? "text-gold hover:bg-gold/10" : "text-faint hover:bg-white/5 hover:text-gold")}
                  title={inWatch ? "移出自选" : "加入自选"}
                >
                  {inWatch ? "★" : "☆"}
                </button>
              </div>
              <div className="tnum mt-1 text-[11.5px] text-faint">{code} · A 股</div>
            </div>
            <SourceBadge status={quote.status} error={quote.error} updatedAt={quote.updatedAt} onRefresh={quote.refresh} loading={quote.loading} />
          </div>
          {quote.error && !quote.fresh ? (
            <div className="mt-4 rounded-xl border border-gold/20 bg-gold/5 p-3 text-[12px] text-gold">{quote.error}</div>
          ) : (
            <>
              <div className="mt-4 flex flex-wrap items-end gap-3">
                <div className="tnum text-[38px] font-bold leading-none tracking-tight text-white">{q ? fmtPrice(q.last, 2) : "--"}</div>
                <div className="pb-1">
                  <ChangeText value={q?.changePct} className="text-[15px] font-semibold" />
                  <div className={cn("tnum mt-0.5 text-[12px]", up ? "text-up" : "text-down")}>{q ? `${q.change > 0 ? "+" : ""}${fmtPrice(q.change, 2)}` : "--"}</div>
                </div>
                {q && <Badge tone={up ? "up" : "down"} className="mb-1.5">{up ? "上涨" : "下跌"}</Badge>}
              </div>
              <div className="mt-4 grid grid-cols-4 gap-2 border-t border-line/70 pt-3 text-[11px] sm:grid-cols-5 lg:grid-cols-8">
                {[
                  { l: "今开", v: q?.open },
                  { l: "最高", v: q?.high },
                  { l: "最低", v: q?.low },
                  { l: "昨收", v: q?.prevClose },
                  { l: "振幅", v: q ? `${q.amplitude.toFixed(2)}%` : "--" },
                  { l: "换手率", v: q && q.turnover ? `${q.turnover.toFixed(2)}%` : "--" },
                  { l: "成交量(手)", v: q ? fmtVolume(q.volume) : "--" },
                  { l: "成交额", v: q ? fmtMoney(q.amount) : "--" },
                ].map((x) => (
                  <div key={x.l}>
                    <div className="text-faint">{x.l}</div>
                    <div className="tnum mt-0.5 text-white/85">{x.v == null ? "--" : typeof x.v === "number" ? fmtPrice(x.v) : x.v}</div>
                  </div>
                ))}
              </div>
            </>
          )}
        </Card>

        <div className="grid grid-cols-1 gap-3">
          <Card className="p-4">
            <SectionHeader title="估值与市值概览" icon={Wallet} />
            <KV k="总市值" v={q?.marketCap ? fmtMoney(q.marketCap) : "--"} />
            <KV k="流通市值" v={q?.circCap ? fmtMoney(q.circCap) : "--"} />
            <KV k="市盈率(TTM)" v={val?.peTtm != null ? val.peTtm.toFixed(2) : "--"} />
            <KV k="市净率(MRQ)" v={val?.pb != null ? val.pb.toFixed(2) : "--"} />
            <KV k="52 周高 / 低" v={q && q.high52w ? `${fmtPrice(q.high52w)} / ${fmtPrice(q.low52w)}` : "--"} />
          </Card>
          <Card className="p-4">
            <SectionHeader title="所属行业 / 概念" icon={Layers} extra={<span className="text-[10px] text-faint">{allSectors.length} 个板块</span>} />
            {sectors.error ? (
              <div className="text-[11.5px] text-gold">{sectors.error}</div>
            ) : allSectors.length ? (
              <div className="flex flex-wrap gap-1.5">
                {allSectors.slice(0, 24).map((s) => (
                  <button
                    key={s.thscode}
                    onClick={() => setPeerSector(s.thscode)}
                    title={s.type}
                    className={cn("rounded-md border px-2 py-1 text-[11px] transition-colors", activeSector?.thscode === s.thscode ? "border-accent/40 bg-accent/15 text-accent" : "border-line bg-white/[0.02] text-mute hover:text-white/85")}
                  >
                    {s.name}
                  </button>
                ))}
              </div>
            ) : (
              <div className="py-3 text-[12px] text-faint">努力加载中....</div>
            )}
          </Card>
        </div>
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button key={t.key} onClick={() => setTab(t.key)} className={cn("flex shrink-0 items-center gap-1.5 rounded-xl border px-4 py-2 text-[13px] font-medium transition-all", tab === t.key ? "border-accent/40 bg-accent/12 text-accent" : "border-line text-mute hover:border-line-strong hover:text-white/85")}>
            <t.icon size={14} /> {t.label}
          </button>
        ))}
      </div>

      {tab === "quote" && (
        <div className="space-y-4">
          <Card className="p-4">
            <SectionHeader
              title={`K 线 · 日K（${adjust === "forward" ? "前复权" : adjust === "backward" ? "后复权" : "不复权"}）`}
              subtitle="最近一年日 K 数据"
              icon={LineChartIcon}
              extra={
                <div className="flex items-center gap-2">
                  <select value={adjust} onChange={(e) => setAdjust(e.target.value)} className="rounded-lg border border-line bg-ink-900 px-2.5 py-1.5 text-[12px] text-white">
                    <option value="forward">前复权</option>
                    <option value="backward">后复权</option>
                    <option value="none">不复权</option>
                  </select>
                  <SourceBadge status={kline.status} error={kline.error} onRefresh={kline.refresh} loading={kline.loading} />
                </div>
              }
            />
            <LiveGate state={kline} emptyCheck={(d) => !d.length} height={340}>
              {(candles) => <CandleChart candles={candles} height={380} showVolume />}
            </LiveGate>
          </Card>
          <Card className="p-5">
            <SectionHeader title="除权除息 / 分红送转记录" subtitle="公司行动 · 除复权事件" icon={Shield} />
            <LiveGate state={adjustList} emptyCheck={(d) => !d.length} height={100}>
              {(rows) => (
                <div className="grid grid-cols-1 gap-2 md:grid-cols-2 lg:grid-cols-3">
                  {rows.slice(0, 12).map((r, i) => (
                    <div key={i} className="flex items-center justify-between rounded-lg border border-line bg-white/[0.02] px-3.5 py-2.5 text-[12px]">
                      <span className="tnum text-white/85">{r.date}</span>
                      <Badge tone="gold">{r.type || "权益分派"}</Badge>
                    </div>
                  ))}
                </div>
              )}
            </LiveGate>
          </Card>
        </div>
      )}

      {tab === "fund" && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Card className="p-5">
            <SectionHeader title="主力资金流向（分钟）" subtitle="需资金流权限" icon={Wallet} />
            <LiveGate state={flow} emptyCheck={(d) => !d.length} height={200}>
              {(flows) => (
                <LineChart
                  series={[{ name: "主力净流入", color: "#22d3ee", data: flows.map((f) => ({ time: f.time, value: f.main })), fill: true }]}
                  height={240}
                  yFmt={(v) => (Math.abs(v) >= 1e8 ? `${(v / 1e8).toFixed(1)}亿` : `${(v / 1e4).toFixed(0)}万`)}
                />
              )}
            </LiveGate>
          </Card>
          <Card className="p-5">
            <SectionHeader title="历史资金流向（日线）" subtitle="近 90 天" icon={Activity} />
            <LiveGate state={flowHist} emptyCheck={(d) => !d.length} height={200}>
              {(flows) => (
                <LineChart
                  series={[{ name: "主力净流入", color: "#10b981", data: flows.map((f) => ({ time: f.time, value: f.main })), fill: true }]}
                  height={240}
                  yFmt={(v) => (Math.abs(v) >= 1e8 ? `${(v / 1e8).toFixed(1)}亿` : `${(v / 1e4).toFixed(0)}万`)}
                />
              )}
            </LiveGate>
          </Card>
        </div>
      )}

      {tab === "valuation" && (
        <Card className="p-5">
          <SectionHeader title="估值指标" subtitle="估值快照" icon={Gauge} extra={<SourceBadge status={valuation.status} error={valuation.error} onRefresh={valuation.refresh} loading={valuation.loading} />} />
          <LiveGate state={valuation} emptyCheck={(d) => !d.length} height={120}>
            {(list) => {
              const v = list[0];
              return (
                <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                  {[
                    { l: "市盈率 (TTM)", v: v.peTtm?.toFixed(2) ?? "--" },
                    { l: "市盈率 (MRQ)", v: v.pe?.toFixed(2) ?? "--" },
                    { l: "市净率 (MRQ)", v: v.pb?.toFixed(2) ?? "--" },
                    { l: "市销率 (TTM)", v: v.ps?.toFixed(2) ?? "--" },
                    { l: "市现率 (TTM)", v: v.pcf?.toFixed(2) ?? "--" },
                    { l: "股息率", v: v.dividendYield != null ? `${v.dividendYield.toFixed(2)}%` : "--" },
                    { l: "总市值", v: v.marketCap != null ? fmtMoney(v.marketCap) : "--" },
                    { l: "流通市值", v: v.circCap != null ? fmtMoney(v.circCap) : "--" },
                  ].map((x) => (
                    <div key={x.l} className="rounded-xl border border-line bg-white/[0.02] p-3.5">
                      <div className="text-[10.5px] text-faint">{x.l}</div>
                      <div className="tnum mt-1.5 text-[17px] font-semibold text-white/90">{x.v}</div>
                    </div>
                  ))}
                </div>
              );
            }}
          </LiveGate>
        </Card>
      )}

      {tab === "financials" && (
        <div className="space-y-4">
          <Card className="p-5">
            <SectionHeader
              title={`财务指标（${reportOptions(8).find((o) => o.value === report)?.label ?? report}）`}
              subtitle="报告期格式 yyyy-1 ~ yyyy-4"
              icon={BarChart3}
              extra={
                <div className="flex items-center gap-2">
                  <select value={report} onChange={(e) => setReport(e.target.value)} className="rounded-lg border border-line bg-ink-900 px-2.5 py-1.5 text-[12px] text-white">
                    {reportOptions(8).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                  <SourceBadge status={indicators.status} error={indicators.error} onRefresh={indicators.refresh} loading={indicators.loading} />
                </div>
              }
            />
            <LiveGate state={indicators} emptyCheck={(d) => !d.length} height={140}>
              {(list) => (
                <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 lg:grid-cols-4">
                  {list.map((f, i) => (
                    <div key={`${f.name}-${i}`} className="rounded-lg border border-line bg-white/[0.02] px-3 py-2.5">
                      <div className="truncate text-[10.5px] text-faint" title={f.name}>{f.name}</div>
                      <div className="tnum mt-0.5 text-[15px] font-medium text-white/90">
                        {f.value == null ? "--" : f.unit === "%" ? `${f.value.toFixed(2)}%` : f.unit === "倍/次" ? `${f.value.toFixed(3)} ${f.unit}` : fmtMoney(f.value)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </LiveGate>
          </Card>
          <Card className="p-5">
            <SectionHeader
              title="三大财务报表（季度）"
              subtitle="最近 8 期"
              icon={FileText}
              extra={<SourceBadge status={statements.status} error={statements.error} onRefresh={statements.refresh} loading={statements.loading} />}
            />
            <div className="mb-3 flex gap-2">
              {([["income-statements", "利润表"], ["balance-sheets", "资产负债表"], ["cash-flow-statements", "现金流量表"]] as [StmtKind, string][]).map(([k, label]) => (
                <button key={k} onClick={() => setStmtKind(k)} className={cn("rounded-lg px-3 py-1.5 text-[12px] transition-colors", stmtKind === k ? "bg-accent/15 text-accent" : "bg-white/5 text-mute hover:text-white/85")}>{label}</button>
              ))}
            </div>
            <LiveGate state={statements} emptyCheck={(d) => !d.length} height={200}>
              {(rows) => {
                const cols = rows.slice(-4);
                const last = cols[cols.length - 1];
                return (
                  <div className="max-h-96 overflow-auto">
                    <table className="w-full border-collapse text-[12px]">
                      <thead>
                        <tr className="border-b border-line text-left text-faint">
                          <th className="py-2 pr-2 font-medium">项目</th>
                          {cols.map((s, i) => <th key={i} className="px-2 py-2 text-right font-medium">{s.fiscalYear} {s.fiscalPeriod}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {last.items.map((item, j) => (
                          <tr key={j} className="border-b border-line/50">
                            <td className="py-2 pr-2 text-mute">{item.name}</td>
                            {cols.map((s, i) => {
                              const it = s.items.find((x) => x.name === item.name);
                              return <td key={i} className="tnum px-2 py-2 text-right text-white/85">{it?.value == null ? "--" : fmtMoney(it.value)}</td>;
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              }}
            </LiveGate>
          </Card>
        </div>
      )}

      {tab === "highfreq" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <SectionHeader title="高频历史 K 线" subtitle="high-frequency/historical" icon={Activity} />
            <LiveGate state={highFreq} emptyCheck={(d) => !d.length} height={240}>
              {(candles) => <CandleChart candles={candles} height={300} showVolume={false} />}
            </LiveGate>
          </Card>
          <Card className="p-5">
            <SectionHeader title="高频分时" subtitle="high-frequency/intraday" icon={Activity} />
            <LiveGate state={ticks} emptyCheck={(d) => !d.length} height={240}>
              {(list) => (
                <LineChart
                  series={[{ name: "价格", color: "#22d3ee", data: list.map((t) => ({ time: t.time, value: t.price })), fill: true }]}
                  height={300}
                  yFmt={(v) => fmtPrice(v)}
                  xFmt={(t) => fmtTime(t)}
                />
              )}
            </LiveGate>
          </Card>
        </div>
      )}

      {tab === "notice" && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <Card className="p-5">
            <SectionHeader title="公司公告" subtitle="点击公告查看 AI 要点解读与详情" icon={FileText} extra={<SourceBadge status={notices.status} error={notices.error} onRefresh={notices.refresh} loading={notices.loading} />} />
            <LiveGate state={notices} emptyCheck={(d) => !d.length} height={160}>
              {(list) => (
                <div className="space-y-2">
                  {list.map((n) => (
                    <button key={n.seq} onClick={() => setSelectedSeq(n.seq)} className="flex w-full items-center gap-3 rounded-xl border border-line bg-white/[0.02] px-4 py-3 text-left transition-colors hover:border-accent/30">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent"><FileText size={14} /></span>
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-[13px] text-white/85">{n.title}</div>
                        <div className="mt-0.5 text-[10.5px] text-faint">{n.date} · 序号 {n.seq}</div>
                      </div>
                      <ChevronRight size={14} className="shrink-0 text-faint" />
                    </button>
                  ))}
                </div>
              )}
            </LiveGate>
          </Card>
          <Card className="p-5">
            <SectionHeader title="个股资讯（分时新闻流）" subtitle="stock/timeline-list · 原文外链" icon={FileText} extra={<SourceBadge status={detail.timeline.status} error={detail.timeline.error} onRefresh={detail.timeline.refresh} loading={detail.timeline.loading} />} />
            <LiveGate state={detail.timeline} emptyCheck={(d) => !d.length} height={160}>
              {(items) => (
                <div className="max-h-[480px] space-y-3 overflow-auto pr-1">
                  {items.map((n) => (
                    <a key={n.id} href={n.url} target="_blank" rel="noreferrer" className="block rounded-xl border border-line bg-white/[0.02] p-3.5 transition-colors hover:border-accent/30">
                      <div className="text-[12.5px] font-medium leading-snug text-white/85">{n.title}</div>
                      {n.summary && <div className="mt-1 line-clamp-2 text-[11px] leading-relaxed text-mute">{n.summary}</div>}
                      <div className="mt-1.5 flex items-center gap-2 text-[10px] text-faint">
                        <span>{n.source}</span><span>·</span><span>{n.time ? fmtDateTime(n.time) : ""}</span>
                        <ExternalLink size={10} className="ml-auto" />
                      </div>
                    </a>
                  ))}
                </div>
              )}
            </LiveGate>
          </Card>
        </div>
      )}

      {tab === "event" && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <SectionHeader title="个股当日异动原因" subtitle="anomaly-analysis-stock（仅当日交易时段有记录）" icon={Flame} />
              <LiveGate state={abnormal} emptyCheck={(d) => !d.length} emptyTitle="今日暂无异动解读记录" emptyHint="该接口仅返回当日实时异动分析，非交易时段或当日未触发异动时为空。" height={140}>
                {(list) => (
                  <div className="space-y-2.5">
                    {list.map((a, i) => (
                      <div key={i} className="rounded-xl border border-line bg-white/[0.02] p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <Badge tone="accent">{a.monitorLabel || "异动"}</Badge>
                          <div className="flex flex-wrap gap-1">{(a.keywords ?? []).slice(0, 4).map((k) => <span key={k} className="rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-mute">{k}</span>)}</div>
                        </div>
                        <p className="mt-2 text-[12.5px] leading-relaxed text-white/85">{a.reason || "—"}</p>
                      </div>
                    ))}
                  </div>
                )}
              </LiveGate>
            </Card>
            <Card className="p-5">
              <SectionHeader title="机构席位与营业部明细" subtitle="龙虎榜个股机构交易详情（最近上榜日）" icon={Shield} />
              <LiveGate state={detail.institution} emptyCheck={(d) => !d.length} emptyTitle="近期无机构席位上榜记录" height={140}>
                {(rows) => (
                  <div className="max-h-[360px] space-y-3 overflow-auto pr-1">
                    {rows.map((row, i) => (
                      <div key={i} className="rounded-xl border border-line bg-white/[0.02] p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[12px] text-white/85">{row.startDate} ~ {row.endDate}（{row.rangeDays} 日）</span>
                          <span className={cn("tnum text-[13px] font-semibold", row.orgNet >= 0 ? "text-up" : "text-down")}>机构净买 {fmtMoney(row.orgNet)}</span>
                        </div>
                        <div className="mt-1.5 text-[11px] text-mute">机构买入 {fmtMoney(row.orgBuy)}（{row.orgBuyNum} 家） · 卖出 {fmtMoney(row.orgSell)}（{row.orgSellNum} 家）</div>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {Array.from(new Map([...row.buyDepts, ...row.sellDepts].map((d) => [d.id, d])).values()).map((d) => (
                            <Link key={d.id} href={`/specials?tab=departments&dept=${encodeURIComponent(d.id)}`} className="rounded bg-accent/10 px-1.5 py-0.5 text-[10px] text-accent hover:bg-accent/20">
                              {d.name} ({d.id})
                            </Link>
                          ))}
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <SectionHeader title="集合竞价快照" subtitle="竞价最终阶段" icon={Activity} />
          <LiveGate state={auction} emptyCheck={(d) => !d.length} height={90}>
            {(list) => {
              const a = list.find((x) => x.thscode === code) ?? list[0];
              return (
                <div className="grid grid-cols-2 gap-3">
                  {[
                    { l: "竞价价格", v: fmtPrice(a.last) },
                    { l: "竞价涨幅", v: fmtPct(a.changePct) },
                    { l: "竞价成交量", v: fmtVolume(a.volume) },
                    { l: "竞价成交额", v: fmtMoney(a.amount) },
                  ].map((x) => (
                    <div key={x.l} className="rounded-xl border border-line bg-white/[0.02] p-3">
                      <div className="text-[10.5px] text-faint">{x.l}</div>
                      <div className="tnum mt-1 text-[15px] font-semibold text-white/90">{x.v}</div>
                    </div>
                  ))}
                </div>
              );
            }}
          </LiveGate>
        </Card>
        <Card className="overflow-hidden p-0">
          <div className="border-b border-line px-5 py-3.5 text-[13px] font-semibold text-white/90">
            同板块成分股对比 {activeSector && <span className="ml-1 text-[11px] font-normal text-accent">{activeSector.name}</span>}
          </div>
          <LiveGate state={peerQuotes} emptyCheck={(d) => !d.length} height={120}>
            {(quotes) => <QuoteTable quotes={quotes} showStar rows={8} />}
          </LiveGate>
        </Card>
      </div>

      {selectedSeq && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink-950/75 p-4 backdrop-blur-sm" onClick={() => setSelectedSeq(null)}>
          <div className="max-h-[85vh] w-full max-w-2xl overflow-auto rounded-2xl border border-line bg-ink-900 p-6 shadow-glow" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-start justify-between gap-3">
              <div>
                <Badge tone="accent">{noticeDetail.data.reportPeriod || "公告解读"}</Badge>
                <h2 className="mt-2 text-[17px] font-bold leading-snug text-white">{noticeDetail.data.title || "公告详情"}</h2>
              </div>
              <button onClick={() => setSelectedSeq(null)} className="rounded-md border border-line p-1.5 text-mute hover:text-white"><X size={16} /></button>
            </div>
            <LiveGate state={noticeDetail} height={160}>
              {(d) => (
                <div className="mt-4 space-y-3">
                  {d.items.map((it, i) => (
                    <div key={i} className="rounded-xl border border-line bg-white/[0.02] p-3.5">
                      <div className="text-[12.5px] font-semibold text-accent">{it.title}</div>
                      <div className="mt-1.5 text-[12.5px] leading-relaxed text-white/85">{it.content}</div>
                    </div>
                  ))}
                  {d.interpretation && <div className="rounded-xl border border-line bg-white/[0.02] p-3.5 text-[12.5px] leading-relaxed text-white/85 whitespace-pre-line">{d.interpretation}</div>}
                </div>
              )}
            </LiveGate>
          </div>
        </div>
      )}

      <div className="pb-4 text-center text-[10.5px] text-faint">
        数据来源：金融数据服务实时接口 · 权限受限模块已如实标注 · 本页仅供研究参考，不构成投资建议
      </div>
    </div>
  );
}
