"use client";

import React from "react";
import Link from "next/link";
import { Search, LineChart, SlidersHorizontal, Star, TrendingUp } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtPct } from "@/lib/format";
import { Card, LiveGate, PageHeader, SectionHeader, SourceBadge, Badge } from "@/components/ui";
import { QuoteTable } from "@/components/tables";
import { LineChart as LineChartView } from "@/components/charts";
import { useFullMarketQuotes, useIndexCatalog, useStockQuotes, useBatchKline } from "@/lib/queries";
import { useLive } from "@/hooks/useLive";
import { useWatchlist } from "@/hooks/useWatchlist";

const COMPARE_PRESETS = [
  { code: "600519.SH", label: "贵州茅台" },
  { code: "300750.SZ", label: "宁德时代" },
  { code: "000858.SZ", label: "五粮液" },
  { code: "601318.SH", label: "中国平安" },
  { code: "000001.SZ", label: "平安银行" },
  { code: "600036.SH", label: "招商银行" },
];
const COMPARE_COLORS = ["#22d3ee", "#f43f5e", "#f5a623", "#818cf8"];

export default function MarketPage() {
  const [q, setQ] = React.useState("");
  const [industryCode, setIndustryCode] = React.useState<string>("all");
  const [industryName, setIndustryName] = React.useState<string>("");
  const [indFilter, setIndFilter] = React.useState("");
  const [rowLimit, setRowLimit] = React.useState(100);
  const [compareCodes, setCompareCodes] = React.useState<string[]>(["600519.SH", "300750.SZ", "000858.SZ"]);

  const full = useFullMarketQuotes();
  const catalog = useIndexCatalog("industry");
  const { codes: watchlist } = useWatchlist();
  const watchQuotes = useStockQuotes(watchlist);

  const consLive = useLive<{ thscode: string }[]>(
    industryCode !== "all" ? "/api/a-share-index/constituents/ths-stock-list" : null,
    { thscode: industryCode },
    [] as { thscode: string }[],
    (r: any) => (r?.data?.item ?? []).map((o: any) => ({ thscode: String(o.thscode ?? "") })),
  );

  const rows = React.useMemo(() => {
    const needle = q.trim().toLowerCase();
    const codeSet = industryCode !== "all" && (consLive.status === "live" || consLive.status === "stale") ? new Set(consLive.data.map((c) => c.thscode)) : null;
    return (full.data || []).filter((r) => {
      if (industryCode !== "all") {
        if (consLive.status !== "live" && consLive.status !== "stale") return false;
        if (codeSet && !codeSet.has(r.thscode)) return false;
      }
      if (!needle) return true;
      return r.name.toLowerCase().includes(needle) || r.ticker.includes(needle.toUpperCase()) || r.thscode.toLowerCase().includes(needle);
    });
  }, [full.data, q, industryCode, consLive.status, consLive.data]);

  const industries = React.useMemo(() => {
    const needle = indFilter.trim();
    return catalog.data.filter((c) => !needle || c.name.includes(needle));
  }, [catalog.data, indFilter]);

  const batch = useBatchKline(compareCodes, "stock");
  const toggleCompare = (code: string) => {
    setCompareCodes((prev) => (prev.includes(code) ? prev.filter((c) => c !== code) : prev.length >= 4 ? [...prev.slice(1), code] : [...prev, code]));
  };

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "行情中心" }]}
        title="市场行情"
        subtitle="覆盖全部 A 股（约 5,500+ 只）真实行情快照，支持行业板块筛选、名称/代码检索与多股走势对比"
        extra={<SourceBadge status={full.status} error={full.error} updatedAt={full.updatedAt} onRefresh={full.refresh} loading={full.loading} />}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_1fr]">
        <div className="space-y-4">
          <Card className="p-4">
            <SectionHeader title="行业板块筛选" icon={SlidersHorizontal} subtitle={catalog.data.length ? `共 ${catalog.data.length} 个行业板块` : "行业指数成分"} />
            <input
              value={indFilter}
              onChange={(e) => setIndFilter(e.target.value)}
              placeholder="搜索行业名称…"
              className="mb-2 w-full rounded-lg border border-line bg-ink-900/70 px-3 py-1.5 text-[12px] text-white placeholder:text-faint focus:border-accent/40 focus:outline-none"
            />
            <div className="max-h-[360px] space-y-1 overflow-y-auto pr-1">
              <button
                onClick={() => { setIndustryCode("all"); setIndustryName(""); }}
                className={cn("flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[12.5px] transition-colors", industryCode === "all" ? "bg-accent/12 text-accent" : "text-mute hover:bg-white/[0.04] hover:text-white/85")}
              >
                <span>全部 A 股</span>
                <span className="tnum text-[10.5px] text-faint">{full.data.length || "—"}</span>
              </button>
              {industries.map((ind) => (
                <button
                  key={ind.thscode}
                  onClick={() => { setIndustryCode(ind.thscode); setIndustryName(ind.name); }}
                  className={cn("flex w-full items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-left text-[12px] transition-colors", industryCode === ind.thscode ? "bg-accent/12 text-accent" : "text-mute hover:bg-white/[0.04] hover:text-white/85")}
                >
                  <span className="truncate">{ind.name}</span>
                  {industryCode === ind.thscode && <span className="text-[10px] text-accent">{consLive.loading ? "努力加载中...." : consLive.data.length + "只"}</span>}
                </button>
              ))}
              {catalog.status !== "live" && !catalog.error && <div className="py-4 text-center text-xs text-faint">努力加载中....</div>}
              {catalog.error && <div className="py-3 text-xs text-gold">{catalog.error}</div>}
            </div>
          </Card>

          <Card className="p-4">
            <SectionHeader title={`我的自选 · ${watchlist.length}`} icon={Star} />
            {watchlist.length === 0 ? (
              <div className="py-6 text-center text-[12px] text-faint">暂无自选股<br />行情表左侧点击 ☆ 加入自选</div>
            ) : (
              <LiveGate state={watchQuotes} emptyCheck={(d) => !d.length} height={80}>
                {(list) => (
                  <div className="space-y-1.5">
                    {list.map((r) => (
                      <Link key={r.thscode} href={`/stock/${encodeURIComponent(r.thscode)}`} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-white/[0.04]">
                        <span className="min-w-0 truncate text-[12px] text-white/85">{r.name || r.thscode}</span>
                        <span className={cn("tnum shrink-0 text-[12px]", r.changePct == null ? "text-faint" : r.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(r.changePct)}</span>
                      </Link>
                    ))}
                  </div>
                )}
              </LiveGate>
            )}
          </Card>
        </div>

        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div className="flex flex-wrap items-center gap-2 text-[13px] font-semibold text-white/90">
              <LineChart size={15} className="text-accent" />
              {industryCode === "all" ? "全部 A 股行情" : `${industryName} 成分股`}
              <span className="text-[11px] font-normal text-faint">匹配 {rows.length} 只</span>
              {industryCode !== "all" && (
                <button onClick={() => { setIndustryCode("all"); setIndustryName(""); }} className="text-[11px] font-normal text-accent hover:underline">清除行业</button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <div className="relative w-full sm:w-60">
                <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="搜索名称 / 代码（全市场）"
                  className="w-full rounded-xl border border-line bg-ink-900/70 py-2 pl-8 pr-3 text-[12.5px] text-white placeholder:text-faint focus:border-accent/40 focus:outline-none"
                />
              </div>
              <select value={rowLimit} onChange={(e) => setRowLimit(Number(e.target.value))} className="rounded-xl border border-line bg-ink-900/70 px-2 py-2 text-[12px] text-mute">
                {[50, 100, 200, 500].map((n) => <option key={n} value={n}>前 {n} 条</option>)}
              </select>
            </div>
          </div>
          <LiveGate
            state={full}
            emptyCheck={() => rows.length === 0}
            emptyTitle={full.data.length ? "无匹配标的" : "努力加载中...."}
            emptyHint={full.data.length ? "尝试更换关键词或切换行业板块。" : undefined}
          >
            {() => <QuoteTable quotes={rows} defaultSort="amount" showStar rows={rowLimit} />}
          </LiveGate>
        </Card>
      </div>

      <Card className="p-5">
        <SectionHeader
          title="多股走势对比（近 180 天前复权归一化）"
          subtitle="基于批量历史 K 线接口（/api/a-share/prices/historical-batch），基点 = 100，最多同时对比 4 只"
          icon={TrendingUp}
          extra={<Badge tone="accent">已选 {compareCodes.length}/4</Badge>}
        />
        <div className="mb-4 flex flex-wrap gap-2">
          {COMPARE_PRESETS.map((p) => {
            const on = compareCodes.includes(p.code);
            return (
              <button key={p.code} onClick={() => toggleCompare(p.code)} className={cn("rounded-lg border px-3 py-1.5 text-[12px] transition-colors", on ? "border-accent/40 bg-accent/10 text-accent" : "border-line text-mute hover:text-white/85")}>
                {p.label} <span className="text-[10.5px] text-faint">{p.code}</span>
              </button>
            );
          })}
        </div>
        <LiveGate state={batch} emptyCheck={(d) => Object.keys(d).length === 0} emptyTitle="请选择至少一只股票进行对比" height={220}>
          {(seriesMap) => (
            <LineChartView
              height={260}
              yFmt={(v) => v.toFixed(1)}
              series={compareCodes
                .filter((c) => seriesMap[c]?.length)
                .map((c, i) => ({ name: `${COMPARE_PRESETS.find((p) => p.code === c)?.label ?? c} (${c})`, color: COMPARE_COLORS[i % 4], data: seriesMap[c] }))}
            />
          )}
        </LiveGate>
      </Card>
    </div>
  );
}
