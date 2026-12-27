"use client";

import React from "react";
import { Star, Trash2, Info } from "lucide-react";
import { Card, PageHeader, SourceBadge } from "@/components/ui";
import { QuoteTable } from "@/components/tables";
import { useWatchlist } from "@/hooks/useWatchlist";
import { useStockQuotes } from "@/lib/queries";
import Link from "next/link";

export default function WatchlistPage() {
  const { codes, ready, clear } = useWatchlist();
  const { data, status, error, updatedAt, loading, refresh } = useStockQuotes(codes, { refreshMs: 30_000 });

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

      {!ready ? (
        <div className="py-20 text-center text-[12px] text-faint">努力加载中....</div>
      ) : codes.length && !rows.length ? (
        <Card className="p-8 text-center text-mute">{error ?? (loading ? "正在加载自选行情…" : "当前没有可用报价")}</Card>
      ) : !codes.length ? (
        <Card className="flex h-[280px] flex-col items-center justify-center gap-3 p-8 text-center">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-line bg-white/[0.02] text-gold"><Star size={22} /></div>
          <div className="text-[15px] font-semibold text-white/90">还没有自选股</div>
          <p className="max-w-sm text-[12px] leading-relaxed text-mute">在任意股票列表里点击 ☆ 加入自选，便于快速查看这些标的。</p>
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
        自选数据保存在本地浏览器，不会上传服务器。清除浏览器数据会丢失自选记录。
      </div>
    </div>
  );
}
