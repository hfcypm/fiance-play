"use client";

import React from "react";
import { Boxes, ArrowRight, CalendarDays, Rocket } from "lucide-react";
import { cn } from "@/lib/cn";
import { Card, PageHeader, SectionHeader, Tabs, SourceBadge, Badge } from "@/components/ui";
import { useIpoCalendar, useTradingCalendar, useFuturesCalendar } from "@/lib/queries";
import * as M from "@/lib/mock";

type Market = "a_share";

export default function IpoPage() {
  const [status, setStatus] = React.useState<"active" | "upcoming" | "placed">("active");
  const calendar = useIpoCalendar("a_share", status);
  const trading = useTradingCalendar();

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "新股申购" }]}
        title="新股申购"
        subtitle="A 股新股发行 · 申购 / 上市日历"
        extra={<SourceBadge status={calendar.status} error={calendar.error} onRefresh={calendar.refresh} loading={calendar.loading} />}
      />

      <Tabs
        tabs={[{ key: "active", label: "在申购" }, { key: "upcoming", label: "即将申购" }, { key: "placed", label: "已上市" }]}
        active={status}
        onChange={(k) => setStatus(k as "active" | "upcoming" | "placed")}
      />

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.3fr_1fr]">
        <Card className="overflow-hidden p-0">
          <div className="flex items-center gap-2 border-b border-line px-5 py-3.5">
            <Boxes size={15} className="text-accent" />
            <span className="text-[14px] font-semibold text-white/90">在册新股</span>
            <span className="tnum text-[11px] text-faint">{calendar.data.length} 只</span>
          </div>
          <div className="max-h-[520px] overflow-auto">
            {calendar.data.map((r, i) => (
              <div key={i} className="flex items-center justify-between gap-3 border-b border-line/50 px-5 py-4">
                <div className="flex min-w-0 items-center gap-3">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-up-soft text-up"><Rocket size={15} /></span>
                  <div className="min-w-0">
                    <div className="truncate text-[13.5px] font-semibold text-white/90">{r.name}</div>
                    <div className="tnum mt-0.5 text-[10.5px] text-faint">{r.ticker} · {r.fundType}</div>
                  </div>
                </div>
                <div className="shrink-0 text-right">
                  <div className="text-[11.5px] text-white/85">{r.raiseTarget || "—"}</div>
                  <div className="tnum text-[10px] text-faint">{r.startDate} ~ {r.endDate}</div>
                  <div className="mt-0.5 text-[10px] text-mute">{r.manager}</div>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <SectionHeader title="交易日历" subtitle="近期交易日" icon={CalendarDays} />
          <div className="space-y-1.5">
            {trading.data.slice(0, 12).map((d, i) => (
              <div key={i} className={cn("flex items-center justify-between rounded-lg px-3 py-2", d.isTrading ? "bg-white/[0.02]" : "bg-transparent opacity-60")}>
                <span className="tnum text-[12px] text-white/85">{d.date}</span>
                <span className="text-[10.5px] text-faint">{d.isTrading ? (d.session || "T") : "休市"}</span>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="pb-4 text-center text-[10.5px] text-faint">数据来源：同花顺金融数据服务 · 不构成投资建议</div>
    </div>
  );
}
