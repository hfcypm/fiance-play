"use client";

import React from "react";
import { Rocket, ArrowRight, Clock, Banknote } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtPrice } from "@/lib/format";
import { Card, PageHeader, SectionHeader, Tabs, SourceBadge, Badge } from "@/components/ui";
import { useHkIpo, useHkApplication } from "@/lib/queries";
import Link from "next/link";

type Status = "subscribable" | "awaiting_listing";

export default function HkPage() {
  const [status, setStatus] = React.useState<Status>("subscribable");
  const ipo = useHkIpo(status);
  const app = useHkApplication();

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "港股新股" }]}
        title="港股新股"
        subtitle="港股 IPO · 认购申请 · 上市安排"
        extra={<SourceBadge status={ipo.status} error={ipo.error} onRefresh={ipo.refresh} loading={ipo.loading} />}
      />

      <Tabs
        tabs={[{ key: "subscribable", label: "认购中" }, { key: "awaiting_listing", label: "待上市" }]}
        active={status}
        onChange={(k) => setStatus(k as Status)}
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <span className="text-[14px] font-semibold text-white/90">{status === "subscribable" ? "认购中" : "待上市"} 申购</span>
            <span className="tnum text-[11px] text-faint">{ipo.data.length} 只</span>
          </div>
          <div className="max-h-[560px] overflow-auto">
            {ipo.data.map((r, i) => (
              <div key={`${r.issueCode}-${i}`} className="flex flex-wrap items-center justify-between gap-3 border-b border-line/50 px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-up-soft text-up"><Rocket size={15} /></span>
                  <div className="min-w-0">
                    <div className="truncate text-[14px] font-semibold text-white/90">{r.name}</div>
                    <div className="tnum mt-0.5 text-[10.5px] text-faint">{r.issueCode} · {r.ticker}</div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <div className="text-right">
                    <div className="tnum text-[13px] text-white/85">{fmtPrice(r.priceLow)} – {fmtPrice(r.priceHigh)}</div>
                    <div className="tnum text-[10px] text-faint">认购 {r.lots} 手 · 上市 {r.listingDate}</div>
                  </div>
                  <Badge tone={status === "subscribable" ? "gold" : "violet"}>{r.statusText}</Badge>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <SectionHeader title="认购申请" subtitle="我的申请记录（演示）" icon={Banknote} />
            <div className="space-y-2.5">
              {app.data.slice(0, 5).map((r, i) => (
                <div key={i} className="flex items-center justify-between rounded-xl border border-line bg-white/[0.02] px-4 py-3">
                  <div className="min-w-0">
                    <div className="truncate text-[12.5px] text-white/85">{r.name}</div>
                    <div className="tnum text-[10px] text-faint">{r.ticker} · {r.listingDate}</div>
                  </div>
                  <span className="tnum shrink-0 text-[12px] font-semibold text-white/90">{r.lots} 手</span>
                </div>
              ))}
            </div>
          </Card>
          <Card className="p-5">
            <SectionHeader title="说明" icon={Clock} />
            <ul className="space-y-2 text-[11.5px] leading-relaxed text-mute">
              <li>· 港股 IPO 认购采用中签制，中签号按既定规则派发。</li>
              <li>· 认购结束日当日公布结果，中签后按约定缴款上市。</li>
              <li>· 上市后股价走势以交易所披露为准，演示数据仅供参考。</li>
            </ul>
          </Card>
        </div>
      </div>

      <div className="pb-4 text-center text-[10.5px] text-faint">数据来源：同花顺金融数据服务 · 仅供参考，不构成投资建议</div>
    </div>
  );
}
