"use client";

import React from "react";
import { Search, LineChart, SlidersHorizontal, Star } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtPrice, fmtPct } from "@/lib/format";
import { Card, PageHeader, SectionHeader, SourceBadge, Tabs, Empty } from "@/components/ui";
import { QuoteTable, WatchlistButton } from "@/components/tables";
import { useStockQuotes } from "@/lib/queries";
import * as M from "@/lib/mock";
import { useWatchlist } from "@/hooks/useWatchlist";
import type { Quote } from "@/lib/types";

const industries = Array.from(new Set(M.STOCKS.map((s) => s.industry)));

export default function MarketPage() {
  const [q, setQ] = React.useState("");
  const [industry, setIndustry] = React.useState<string>("all");
  const codes = React.useMemo(() => M.STOCKS.map((s) => s.code), []);
  const { data: all, status, error, updatedAt, loading, refresh } = useStockQuotes(codes, { refreshMs: 60000 });
  const { codes: watchlist } = useWatchlist();

  const rows = React.useMemo(() => {
    const needle = q.trim().toLowerCase();
    return all.filter((r) => {
      if (industry !== "all" && !M.STOCKS.find((s) => s.code === r.thscode)?.industry.includes(industry)) {
        // 仅当 mock 命中行业时过滤；真实数据保留
      }
      if (industry !== "all") {
        const seed = M.STOCKS.find((s) => s.code === r.thscode);
        if (seed && seed.industry !== industry) return false;
      }
      if (!needle) return true;
      return (
        r.name.toLowerCase().includes(needle) ||
        r.ticker.includes(needle.toUpperCase()) ||
        r.thscode.toLowerCase().includes(needle)
      );
    });
  }, [all, q, industry]);

  const watchlistRows = React.useMemo(
    () => all.filter((r) => watchlist.includes(r.thscode)),
    [all, watchlist],
  );

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "行情中心" }]}
        title="市场行情"
        subtitle="A 股全体个股实时行情 · 支持筛选与个股直达"
        extra={<SourceBadge status={status} error={error} updatedAt={updatedAt} onRefresh={refresh} loading={loading} />}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[280px_1fr]">
        {/* 左侧: 筛选与自选 */}
        <div className="space-y-4">
          <Card className="p-4">
            <SectionHeader title="行业筛选" icon={SlidersHorizontal} />
            <div className="space-y-1">
              {["all", ...industries].map((ind) => (
                <button
                  key={ind}
                  onClick={() => setIndustry(ind)}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg px-3 py-2 text-[12.5px] transition-colors",
                    industry === ind ? "bg-accent/12 text-accent" : "text-mute hover:bg-white/[0.04] hover:text-white/85",
                  )}
                >
                  <span>{ind === "all" ? "全部行业" : ind}</span>
                  <span className="tnum text-[10.5px] text-faint">
                    {ind === "all" ? M.STOCKS.length : M.STOCKS.filter((s) => s.industry === ind).length}
                  </span>
                </button>
              ))}
            </div>
          </Card>

          <Card className="p-4">
            <SectionHeader title={`自选股 · ${watchlistRows.length}`} icon={Star} />
            {watchlistRows.length === 0 ? (
              <div className="py-6 text-center text-[12px] text-faint">暂无自选股<br />右下角点击 ☆ 加入</div>
            ) : (
              <div className="space-y-1.5">
                {watchlistRows.slice(0, 6).map((r) => (
                  <a key={r.thscode} href={`/stock/${encodeURIComponent(r.thscode)}`} className="flex items-center justify-between gap-2 rounded-lg px-2 py-1.5 hover:bg-white/[0.04]">
                    <span className="min-w-0 truncate text-[12px] text-white/85">{r.name}</span>
                    <span className={cn("tnum shrink-0 text-[12px]", r.changePct >= 0 ? "text-up" : "text-down")}>{fmtPct(r.changePct)}</span>
                  </a>
                ))}
              </div>
            )}
          </Card>
        </div>

        {/* 右侧: 行情表 */}
        <Card className="overflow-hidden p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
            <div className="flex items-center gap-2 text-[13px] font-semibold text-white/90">
              <LineChart size={15} className="text-accent" />
              行情列表
              <span className="text-[11px] font-normal text-faint">共 {rows.length} 只</span>
            </div>
            <div className="relative w-full sm:w-64">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="搜索名称 / 代码"
                className="w-full rounded-xl border border-line bg-ink-900/70 py-2 pl-8 pr-3 text-[12.5px] text-white placeholder:text-faint focus:border-accent/40 focus:outline-none"
              />
            </div>
          </div>
          {rows.length === 0 ? (
            <Empty title="无匹配标的" hint="尝试更换关键词或行业筛选。" />
          ) : (
            <QuoteTable quotes={rows} defaultSort="changePct" showStar />
          )}
        </Card>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(["600519.SH", "300750.SZ", "000858.SZ", "601318.SH", "000001.SZ", "600036.SH", "002594.SZ", "688981.SH"] as const).map((c) => {
          const r = all.find((x) => x.thscode === c);
          return (
            <a key={c} href={`/stock/${encodeURIComponent(c)}`} className="group flex items-center gap-2 rounded-xl border border-line bg-white/[0.02] px-3.5 py-2.5 transition-all hover:-translate-y-0.5 hover:border-accent/30 hover:shadow-glow">
              <span className="text-[12.5px] text-white/85 group-hover:text-accent">{r?.name ?? c}</span>
              <span className="tnum text-[11px] text-faint">{r ? fmtPrice(r.last) : "--"}</span>
              <span className={cn("tnum text-[11.5px]", (r?.changePct ?? 0) >= 0 ? "text-up" : "text-down")}>{r ? fmtPct(r.changePct) : ""}</span>
            </a>
          );
        })}
      </div>
    </div>
  );
}
