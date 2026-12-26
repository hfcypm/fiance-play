"use client";

import React from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft, ChevronRight, Gauge, LineChart as LineChartIcon, Shield, Wallet,
  Activity, Flame, FileText, BarChart3, ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtMoney, fmtPct, fmtPrice, fmtVolume, fmtTime } from "@/lib/format";
import { Card, SectionHeader, ChangeText, Badge, SourceBadge, KV, ProgressBar } from "@/components/ui";
import { CandleChart, LineChart, BarList } from "@/components/charts";
import { QuoteTable, NewsList, WatchlistButton } from "@/components/tables";
import { useStockDetail, useFinIndicators, useStatements, useHighFrequency, useHighFrequencyIntraday, useCapitalFlowHistorical } from "@/lib/queries";
import * as M from "@/lib/mock";
import { useWatchlist } from "@/hooks/useWatchlist";
import { useLive } from "@/hooks/useLive";
import type { Quote } from "@/lib/types";

const TABS = [
  { key: "quote", label: "行情", icon: LineChartIcon },
  { key: "fund", label: "资金面", icon: Wallet },
  { key: "valuation", label: "估值", icon: Gauge },
  { key: "financials", label: "财报与指标", icon: BarChart3 },
  { key: "highfreq", label: "高频", icon: Activity },
  { key: "notice", label: "公告", icon: FileText },
  { key: "event", label: "异动", icon: Flame },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default function StockPage() {
  const params = useParams<{ code: string }>();
  const code = decodeURIComponent(params.code ?? "").toUpperCase();
  const [tab, setTab] = React.useState<TabKey>("quote");

  const detail = useStockDetail(code);
  const quote = detail.quote;
  const kline = detail.kline;
  const valuation = detail.valuation;
  const flow = detail.flow;
  const adjust = detail.adjust;
  const auction = detail.auction;
  const notices = detail.notices;
  const abnormal = detail.abnormal;
  const q: Quote | null = quote.data ?? null;
  const val = valuation.data?.[0] ?? null;
  const flows = flow.data ?? [];
  const indicators = useFinIndicators(code, "ttm");
  const statements = useStatements(code, "income-statements");
  const highFreq = useHighFrequency(code);
  const ticks = useHighFrequencyIntraday(code);
  const flowHist = useCapitalFlowHistorical(code);
  const { codes: watchlist, toggle, has } = useWatchlist();
  const inWatch = has(code);

  const up = (q?.changePct ?? 0) >= 0;

  return (
    <div className="animate-fade-up space-y-5">
      <div className="flex items-center gap-1.5 text-[11.5px] text-faint">
        <Link href="/market" className="flex items-center gap-1 hover:text-accent"><ArrowLeft size={12} /> 行情中心</Link>
        <ChevronRight size={11} />
        <span className="text-mute">个股</span>
        <ChevronRight size={11} />
        <span className="text-white/85">{q?.name ?? code}</span>
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.6fr_1fr]">
        {/* 左: 行情气泡 */}
        <Card className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h1 className="text-[21px] font-bold tracking-tight text-white">{q?.name ?? code}</h1>
                <button
                  onClick={() => toggle(code)}
                  className={cn("rounded-md p-1 transition-colors", inWatch ? "text-gold hover:bg-gold/10" : "text-faint hover:bg-white/5 hover:text-gold")}
                  title={inWatch ? "移出自选" : "加入自选"}
                >
                  <span className="inline-flex">{inWatch ? "★" : "☆"}</span>
                </button>
              </div>
              <div className="tnum mt-1 text-[11.5px] text-faint">{code} · A 股 · 同花顺</div>
            </div>
            <SourceBadge status={quote.status} error={quote.error} updatedAt={quote.updatedAt} onRefresh={quote.refresh} loading={quote.loading} />
          </div>

          <div className="mt-4 flex flex-wrap items-end gap-3">
            <div className="tnum text-[38px] font-bold leading-none tracking-tight text-white">
              {q ? fmtPrice(q.last, 2) : "--"}
            </div>
            <div className="pb-1">
              <ChangeText value={q?.changePct} className="text-[15px] font-semibold" />
              <div className={cn("tnum mt-0.5 text-[12px]", up ? "text-up" : "text-down")}>
                {q ? `${q.change > 0 ? "+" : ""}${fmtPrice(q.change, 2)}` : "--"}
              </div>
            </div>
            <Badge tone={up ? "up" : "down"} className="mb-1.5">{up ? "上涨" : "下跌"}</Badge>
          </div>

          <div className="mt-4 grid grid-cols-4 gap-2 border-t border-line/70 pt-3 text-[11px] sm:grid-cols-5 lg:grid-cols-8">
            {[
              { l: "今开", v: q?.open },
              { l: "最高", v: q?.high },
              { l: "最低", v: q?.low },
              { l: "昨收", v: q?.prevClose },
              { l: "振幅", v: q ? `${q.amplitude.toFixed(2)}%` : "--" },
              { l: "换手率", v: q ? `${q.turnover.toFixed(2)}%` : "--" },
              { l: "成交", v: q ? fmtVolume(q.volume) : "--" },
              { l: "成交额", v: q ? fmtMoney(q.amount) : "--" },
            ].map((x) => (
              <div key={x.l}>
                <div className="text-faint">{x.l}</div>
                <div className="tnum mt-0.5 text-white/85">{x.v == null ? "--" : typeof x.v === "number" ? fmtPrice(x.v) : x.v}</div>
              </div>
            ))}
          </div>
        </Card>

        {/* 右: 52 周与市值 */}
        <div className="grid grid-cols-1 gap-3">
          <Card className="p-4">
            <SectionHeader title="市值 · 振幅" icon={Wallet} />
            <KV k="总市值" v={q?.marketCap == null ? "--" : fmtMoney(q.marketCap)} />
            <KV k="流通市值" v={q?.circCap == null ? "--" : fmtMoney(q.circCap)} />
            <KV k="52 周高" v={q?.high52w == null ? "--" : fmtPrice(q.high52w)} />
            <KV k="52 周低" v={q?.low52w == null ? "--" : fmtPrice(q.low52w)} />
            <div className="mt-3">
              <div className="mb-1 flex justify-between text-[10.5px] text-faint"><span>52 周区间</span><span>{q && q.high52w ? `${((q.last / q.high52w) * 100).toFixed(0)}%` : "--"}</span></div>
              <ProgressBar
                value={q && q.high52w && q.low52w ? ((q.last - q.low52w) / (q.high52w - q.low52w || 1)) * 100 : 0}
                tone="accent"
              />
              <div className="mt-1 flex justify-between text-[9.5px] text-faint"><span>{q?.low52w ? fmtPrice(q.low52w) : "--"}</span><span>{q?.high52w ? fmtPrice(q.high52w) : "--"}</span></div>
            </div>
          </Card>
          <Card className="p-4">
            <SectionHeader title="竞价 · 异动" icon={Activity} />
            <div className="flex items-center justify-between py-1 text-[12px]">
              <span className="text-faint">集合竞价</span>
              <span className="tnum text-white/85">{auction.data?.filter((a) => a.thscode === code)[0] ? fmtPrice(auction.data[0].last) : "--"}</span>
            </div>
            <div className="flex items-center justify-between py-1 text-[12px]">
              <span className="text-faint">异动原因</span>
              <span className="max-w-[60%] truncate text-right text-white/85">{abnormal.data[0]?.reason || "--"}</span>
            </div>
            <div className="mt-2 border-t border-line/60 pt-2">
              <div className="text-[10.5px] text-faint">连板梯队 <span className="tnum text-up">--</span></div>
            </div>
          </Card>
        </div>
      </div>

      {/* 标签页 */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {TABS.map((t) => (
          <button
            key={t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              "flex shrink-0 items-center gap-1.5 rounded-xl border px-4 py-2 text-[13px] font-medium transition-all",
              tab === t.key ? "border-accent/40 bg-accent/12 text-accent" : "border-line text-mute hover:border-line-strong hover:text-white/85",
            )}
          >
            <t.icon size={14} />
            {t.label}
          </button>
        ))}
      </div>

      {/* 行情 */}
      {tab === "quote" && (
        <Card className="p-4">
          <SectionHeader
            title="K 线 · 日K"
            subtitle="最近 250 个交易日"
            icon={LineChartIcon}
            extra={<SourceBadge status={kline.status} error={kline.error} onRefresh={kline.refresh} loading={kline.loading} />}
          />
          <CandleChart candles={kline.data} height={380} showVolume />
        </Card>
      )}

      {/* 资金面 */}
      {tab === "fund" && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.4fr_1fr]">
          <Card className="p-5">
            <SectionHeader title="主力资金流向" subtitle="分钟序列" icon={Wallet} extra={<SourceBadge status={flow.status} error={flow.error} onRefresh={flow.refresh} loading={flow.loading} />} />
            <LineChart
              series={[
                { name: "超大单", color: "#22d3ee", data: flows.map((f) => ({ time: f.time, value: f.superLarge })), fill: true },
                { name: "大单", color: "#818cf8", data: flows.map((f) => ({ time: f.time, value: f.large })) },
                { name: "中单", color: "#f5a623", data: flows.map((f) => ({ time: f.time, value: f.medium })) },
                { name: "小单", color: "#10b981", data: flows.map((f) => ({ time: f.time, value: f.small })) },
              ]}
              height={240}
              yFmt={(v) => (Math.abs(v) >= 1e8 ? `${(v / 1e8).toFixed(1)}亿` : `${(v / 1e4).toFixed(0)}万`)}
            />
          </Card>
          <Card className="p-5">
            <SectionHeader title="资金结构" subtitle="当日净流入" icon={Activity} />
            <BarList
              tone="auto"
              items={[
                { name: "超大单", value: flows[flows.length - 1]?.superLarge ?? 0 },
                { name: "大单", value: flows[flows.length - 1]?.large ?? 0 },
                { name: "中单", value: flows[flows.length - 1]?.medium ?? 0 },
                { name: "小单", value: flows[flows.length - 1]?.small ?? 0 },
              ].map((x) => ({ ...x, value: Math.round(x.value / 1e4) }))}
              fmt={(v) => `${v >= 0 ? "+" : ""}${v}万`}
            />
            <div className="mt-4 space-y-1 border-t border-line/60 pt-3">
              <div className="flex justify-between text-[11px]"><span className="text-faint">主力净流入</span><span className={cn("tnum", (flows[flows.length - 1]?.main ?? 0) >= 0 ? "text-up" : "text-down")}>{fmtMoney(flows[flows.length - 1]?.main ?? 0)}</span></div>
              <div className="flex justify-between text-[11px]"><span className="text-faint">主力占比</span><span className="tnum text-white/85">{(((flows[flows.length - 1]?.mainPct ?? 0))).toFixed(2)}%</span></div>
            </div>
            <div className="mt-3 border-t border-line/60 pt-3 text-[10.5px] text-faint">
              <div className="flex items-center justify-between"><span>历史主力净流入</span><span className="tnum">{flowHist.data.length} 天</span></div>
              {flowHist.data.length > 0 && (
                <LineChart
                  series={[{ name: "主力", color: "#10b981", data: flowHist.data.map((f) => ({ time: f.time, value: f.main })), fill: true }]}
                  height={120}
                  showLegend={false}
                  yFmt={(v) => (Math.abs(v) >= 1e8 ? `${(v / 1e8).toFixed(1)}亿` : `${(v / 1e4).toFixed(0)}万`)}
                />
              )}
            </div>
          </Card>
        </div>
      )}

      {/* 估值 */}
      {tab === "valuation" && (
        <Card className="p-5">
          <SectionHeader title="估值指标" subtitle="同花顺估值 · 单位倍数" icon={Gauge} extra={<SourceBadge status={valuation.status} error={valuation.error} onRefresh={valuation.refresh} loading={valuation.loading} />} />
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {[
              { l: "市盈率 (TTM)", v: val?.peTtm, fmt: (x?: number | null) => (x == null ? "--" : fmtMoney(x, 1).replace("元", "")) },
              { l: "市盈率 (mrq)", v: val?.pe, fmt: (x?: number | null) => (x == null ? "--" : x.toFixed(2)) },
              { l: "市净率 (mrq)", v: val?.pb, fmt: (x?: number | null) => (x == null ? "--" : x.toFixed(2)) },
              { l: "市销率 (TTM)", v: val?.ps, fmt: (x?: number | null) => (x == null ? "--" : x.toFixed(2)) },
              { l: "市现率 (TTM)", v: val?.pcf, fmt: (x?: number | null) => (x == null ? "--" : x.toFixed(2)) },
              { l: "股息率", v: val?.dividendYield, fmt: (x?: number | null) => (x == null ? "--" : `${x.toFixed(2)}%`) },
              { l: "总市值", v: val?.marketCap, fmt: (x?: number | null) => (x == null ? "--" : fmtMoney(x)) },
              { l: "流通市值", v: val?.circCap, fmt: (x?: number | null) => (x == null ? "--" : fmtMoney(x)) },
            ].map((x) => (
              <div key={x.l} className="rounded-xl border border-line bg-white/[0.02] p-3.5">
                <div className="text-[10.5px] text-faint">{x.l}</div>
                <div className="tnum mt-1.5 text-[17px] font-semibold text-white/90">{x.fmt(x.v)}</div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* 财报 */}
      {tab === "financials" && (
        <div className="space-y-4">
          <Card className="p-5">
            <SectionHeader title="财务指标" subtitle="同花顺财务常规指标" icon={BarChart3} extra={<SourceBadge status={indicators.status} error={indicators.error} onRefresh={indicators.refresh} loading={indicators.loading} />} />
            <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 lg:grid-cols-4">
              {indicators.data.map((f, i) => (
                <div key={`${f.name}-${i}`} className="rounded-lg border border-line bg-white/[0.02] px-3 py-2.5">
                  <div className="truncate text-[10.5px] text-faint">{f.name}</div>
                  <div className="tnum mt-0.5 text-[15px] font-medium text-white/90">
                    {f.value == null ? "--" : f.unit === "%" ? `${f.value.toFixed(2)}%` : fmtMoney(f.value)}
                  </div>
                  {f.yoy != null && <div className={cn("tnum mt-0.5 text-[10px]", f.yoy >= 0 ? "text-up" : "text-down")}>同比 {f.yoy >= 0 ? "+" : ""}{f.yoy.toFixed(2)}%</div>}
                </div>
              ))}
            </div>
          </Card>
          <Card className="p-5">
            <SectionHeader title="利润表" subtitle="最近 8 个季度（演示）" icon={FileText} extra={<SourceBadge status={statements.status} error={statements.error} onRefresh={statements.refresh} loading={statements.loading} />} />
            <div className="max-h-72 overflow-auto">
              <table className="w-full border-collapse text-[12px]">
                <thead>
                  <tr className="border-b border-line text-left text-faint">
                    <th className="py-2 pr-2 font-medium">项目</th>
                    {statements.data.slice(-3).map((s, i) => <th key={i} className="py-2 px-2 text-right font-medium">{s.fiscalYear}{s.fiscalPeriod}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {(statements.data[statements.data.length - 1]?.items ?? []).map((item, j) => (
                    <tr key={j} className="border-b border-line/50">
                      <td className="py-2 pr-2 text-mute">{item.name}</td>
                      {statements.data.slice(-3).map((s, i) => {
                        const it = s.items.find((x) => x.name === item.name);
                        return <td key={i} className="tnum py-2 px-2 text-right text-white/85">{it?.value == null ? "--" : fmtMoney(it.value)}</td>;
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {/* 高频 */}
      {tab === "highfreq" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <SectionHeader title="高频历史 (日线)" subtitle="最近 30 日高频汇总" icon={Activity} extra={<SourceBadge status={highFreq.status} error={highFreq.error} onRefresh={highFreq.refresh} loading={highFreq.loading} />} />
            <CandleChart candles={highFreq.data} height={300} showVolume={false} />
          </Card>
          <Card className="p-5">
            <SectionHeader title="1 分钟分时" subtitle="当前交易日" icon={Activity} extra={<SourceBadge status={ticks.status} error={ticks.error} onRefresh={ticks.refresh} loading={ticks.loading} />} />
            {ticks.data.length ? (
              <LineChart
                series={[{ name: "价格", color: "#22d3ee", data: ticks.data.map((t) => ({ time: t.time, value: t.price })), fill: true }]}
                height={300}
                yFmt={(v) => fmtPrice(v)}
                xFmt={(t) => fmtTime(t)}
              />
            ) : (
              <div className="py-12 text-center text-[12px] text-faint">分时数据暂不可用</div>
            )}
          </Card>
        </div>
      )}

      {/* 公告 */}
      {tab === "notice" && (
        <Card className="p-5">
          <SectionHeader title="公告" subtitle="个股相关公告" icon={FileText} extra={<SourceBadge status={notices.status} error={notices.error} onRefresh={notices.refresh} loading={notices.loading} />} />
          <div className="space-y-2">
            {notices.data.map((n) => (
              <div key={n.seq} className="flex items-center gap-3 rounded-xl border border-line bg-white/[0.02] px-4 py-3">
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent/10 text-accent"><FileText size={14} /></span>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13px] text-white/85">{n.title}</div>
                  <div className="mt-0.5 text-[10.5px] text-faint">{n.date || ""} · {n.type || "公告"}</div>
                </div>
                <ExternalLink size={13} className="shrink-0 text-faint" />
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* 异动 */}
      {tab === "event" && (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <SectionHeader title="个股异动原因" subtitle="AI 异动分析" icon={Flame} />
            <div className="space-y-2">
              {abnormal.data.map((a, i) => (
                <div key={i} className="rounded-xl border border-line bg-white/[0.02] p-3.5">
                  <div className="flex items-center gap-2">
                    <Badge tone="accent">{a.monitorLabel || a.monitorType || "异动"}</Badge>
                    <span className="tnum text-[11px] text-faint">{a.startTime}</span>
                  </div>
                  <div className="mt-2 text-[12.5px] leading-relaxed text-white/85">{a.reason || "—"}</div>
                  <div className="mt-2 flex items-center gap-3">
                    <ChangeText value={a.changePct} />
                    <span className="tnum text-[11px] text-mute">{fmtPrice(a.last)}</span>
                  </div>
                </div>
              ))}
            </div>
          </Card>
          <Card className="p-5">
            <SectionHeader title="机构席位" subtitle="龙虎榜机构隔日数据" icon={Shield} />
            <div className="space-y-2">
              {detail.institution.data.slice(0, 6).map((row, i) => (
                <div key={i} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-white/[0.02] px-3 py-2">
                  <div className="min-w-0">
                    <div className="truncate text-[12px] text-white/85">{row.name || "--"}</div>
                    <div className="text-[10px] text-faint">{row.boardType || "龙虎榜"} · {row.tradeDate || ""}</div>
                  </div>
                  <span className={cn("tnum shrink-0 text-[11.5px]", (row.netBuy ?? 0) >= 0 ? "text-up" : "text-down")}>{fmtMoney(row.netBuy ?? 0)}</span>
                </div>
              ))}
              {detail.institution.data.length === 0 && <div className="py-8 text-center text-[12px] text-faint">暂无机构数据</div>}
            </div>
          </Card>
          <Card className="p-5">
            <SectionHeader title="除权 / 除息" subtitle="公司行动调整因子" icon={Shield} />
            <div className="max-h-80 overflow-auto">
              {adjust.data.length ? (
                adjust.data.map((r, i) => (
                  <div key={i} className="flex items-center justify-between border-b border-line/50 py-2.5 text-[12px]">
                    <div className="flex items-center gap-2.5">
                      <Badge tone="gold">{r.type || "复权"}</Badge>
                      <span className="tnum text-white/85">{r.date}</span>
                    </div>
                    <span className="tnum text-mute">因子 {r.factor}</span>
                  </div>
                ))
              ) : (
                <div className="py-10 text-center text-[12px] text-faint">暂无公司行动记录</div>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* 会场: 集合竞价/行业对比 */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <SectionHeader title="竞价快照" subtitle="集合竞价价格与成交" icon={Activity} />
          {auction.data.length ? (
            <div className="grid grid-cols-2 gap-3">
              {[
                { l: "竞价价格", v: auction.data[0] ? fmtPrice(auction.data[0].last) : "--" },
                { l: "竞价涨幅", v: auction.data[0] ? fmtPct(auction.data[0].changePct) : "--" },
                { l: "竞价成交", v: auction.data[0] ? fmtVolume(auction.data[0].volume) : "--" },
                { l: "竞价成交额", v: auction.data[0] ? fmtMoney(auction.data[0].amount) : "--" },
              ].map((x) => (
                <div key={x.l} className="rounded-xl border border-line bg-white/[0.02] p-3">
                  <div className="text-[10.5px] text-faint">{x.l}</div>
                  <div className="tnum mt-1 text-[15px] font-semibold text-white/90">{x.v}</div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-6 text-center text-[12px] text-faint">竞价数据暂不可用</div>
          )}
        </Card>
        <Card className="p-5">
          <SectionHeader title="同行业对比" subtitle="行业龙头对比" icon={BarChart3} />
          <QuoteTable quotes={M.STOCKS.filter((s) => s.code !== code && (M.STOCKS.find((x) => x.code === code)?.industry ?? "") === s.industry).map((s) => M.mockQuote(s.code)).slice(0, 6)} showStar={false} />
        </Card>
      </div>

      <div className="pb-4 text-center text-[10.5px] text-faint">
        数据来源：同花顺金融数据服务 · 行情数据为演示口径 · 本页仅供研究参考，不构成投资建议
      </div>
    </div>
  );
}
