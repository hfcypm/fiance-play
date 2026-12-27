"use client";

import React from "react";
import { Check, Info, Plus, Search, Star, Trash2, X } from "lucide-react";
import { Card, PageHeader, SourceBadge } from "@/components/ui";
import { QuoteTable } from "@/components/tables";
import { useWatchlist } from "@/hooks/useWatchlist";
import { useWatchlistQuotesWithValuation, useTickerSearch } from "@/lib/queries";
import Link from "next/link";
import { cn } from "@/lib/cn";

function AddWatchlist({ has, add }: { has: (code: string) => boolean; add: (code: string) => void }) {
  const [query, setQuery] = React.useState("");
  const [debounced, setDebounced] = React.useState("");
  React.useEffect(() => {
    const t = window.setTimeout(() => setDebounced(query.trim()), 220);
    return () => window.clearTimeout(t);
  }, [query]);
  const search = useTickerSearch(debounced);
  const candidates = React.useMemo(() => {
    if (!debounced) return [];
    return search.data.filter((r) => {
      const code = r.thscode.toUpperCase();
      const type = (r.asset_type || "").toLowerCase();
      if (!/\.(SH|SZ|BJ)$/.test(code)) return false;
      if (type.includes("index") || type.includes("fund") || type.includes("option") || type.includes("futures") || type.includes("bond")) return false;
      if (/^000\d{3}\.SH$/.test(code) || /^399\d{3}\.SZ$/.test(code) || /^899\d{3}\.BJ$/.test(code)) return false;
      return true;
    }).slice(0, 8);
  }, [debounced, search.data]);

  return (
    <Card className="p-4">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1">
          <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="添加自选：输入股票代码或名称，如 600519 / 贵州茅台"
            aria-label="搜索股票并添加自选"
            className="w-full rounded-xl border border-line bg-ink-900/70 py-2.5 pl-9 pr-9 text-[12.5px] text-white placeholder:text-faint focus:border-accent/40 focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              aria-label="清空搜索"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-1 text-faint hover:text-white"
            >
              <X size={13} />
            </button>
          )}
        </div>
        <span className="shrink-0 text-[11px] text-faint">支持沪深北 A 股 · 也可在行情表点击 ☆</span>
      </div>
      {debounced && (
        <div className="mt-3 overflow-hidden rounded-xl border border-line bg-white/[0.02]">
          {search.error ? (
            <div className="px-3 py-3 text-[12px] text-gold">{search.error}</div>
          ) : !candidates.length ? (
            <div className="px-3 py-3 text-[12px] text-faint">{search.loading ? "正在搜索…" : "未找到匹配的 A 股标的"}</div>
          ) : (
            <ul className="divide-y divide-line/60">
              {candidates.map((r) => {
                const added = has(r.thscode);
                return (
                  <li key={r.thscode} className="flex items-center justify-between gap-3 px-3 py-2">
                    <div className="min-w-0">
                      <div className="truncate text-[13px] text-white/90">{r.name || r.thscode}</div>
                      <div className="tnum text-[10.5px] text-faint">{r.thscode}</div>
                    </div>
                    <button
                      type="button"
                      disabled={added}
                      onClick={() => add(r.thscode)}
                      aria-label={added ? `${r.name || r.thscode} 已添加自选` : `添加 ${r.name || r.thscode} 到自选`}
                      className={cn(
                        "flex shrink-0 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-[11.5px] transition-colors",
                        added
                          ? "cursor-default border-gold/30 bg-gold/10 text-gold"
                          : "border-accent/40 bg-accent/10 text-accent hover:bg-accent/20",
                      )}
                    >
                      {added ? <><Check size={12} /> 已添加</> : <><Plus size={12} /> 添加</>}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
    </Card>
  );
}

export default function WatchlistPage() {
  const { codes, ready, clear, has, add } = useWatchlist();
  const { data, status, error, updatedAt, loading, refresh } = useWatchlistQuotesWithValuation(codes, { refreshMs: 30_000 });

  const rows = React.useMemo(() => {
    const want = new Set(codes);
    return data.filter((r) => want.has(r.thscode));
  }, [codes, data]);

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "自选股" }]}
        title="自选股"
        subtitle="你关注的股票 · 行情实时更新"
        extra={<SourceBadge status={status} error={error} updatedAt={updatedAt} onRefresh={refresh} loading={loading} />}
      />

      <AddWatchlist has={has} add={add} />

      {!ready ? (
        <div className="py-20 text-center text-[12px] text-faint">努力加载中....</div>
      ) : codes.length && !rows.length ? (
        <Card className="p-8 text-center text-mute">{error ?? (loading ? "正在加载自选行情…" : "当前没有可用报价")}</Card>
      ) : !codes.length ? (
        <Card className="flex h-[280px] flex-col items-center justify-center gap-3 p-8 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-white/[0.02] text-gold"><Star size={22} /></div>
          <div className="text-[15px] font-semibold text-white/90">还没有自选股</div>
          <p className="max-w-sm text-[12px] leading-relaxed text-mute">在上方搜索框输入股票代码或名称即可添加自选，也可以在行情表点击 ☆。</p>
          <Link href="/market" className="rounded-xl bg-accent/15 px-5 py-2.5 text-[13px] font-medium text-accent transition-colors hover:bg-accent/20">前往行情中心</Link>
        </Card>
      ) : (
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <span className="text-[14px] font-semibold text-white/90">自选行情 · {rows.length} 只</span>
            <button
              onClick={clear}
              className="flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-[11.5px] text-mute transition-colors hover:border-up/40 hover:text-up"
            >
              <Trash2 size={12} /> 清空
            </button>
          </div>
          <QuoteTable quotes={rows} defaultSort="changePct" showStar />
        </Card>
      )}

      <div className="flex items-center gap-2 rounded-xl border border-line bg-white/[0.02] px-4 py-3 text-[11px] text-faint">
        <Info size={13} className="shrink-0 text-mute" />
        <span>
          自选数据保存在本地浏览器，不会上传服务器。清除浏览器数据会丢失自选记录。
          <br />
          上游行情快照不提供换手率和总市值，对应列显示为 --；市盈率取自估值快照。
        </span>
      </div>
    </div>
  );
}
