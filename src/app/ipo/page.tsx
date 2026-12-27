"use client";

import React from "react";
import Link from "next/link";
import { Boxes, CalendarDays, Rocket } from "lucide-react";
import { cn } from "@/lib/cn";
import { Card, PageHeader, SectionHeader, Tabs, LiveGate, Badge } from "@/components/ui";
import { useIpoCalendar, useTradingCalendar, isoDate, weekday } from "@/lib/queries";

type Market = "sh_sz" | "bj";
type Status = "subscribable" | "upcoming" | "awaiting_listing";

const STATUS_LABEL: Record<Status, string> = {
  subscribable: "正在申购",
  upcoming: "即将申购",
  awaiting_listing: "待上市",
};

export default function IpoPage() {
  const [market, setMarket] = React.useState<Market>("sh_sz");
  const [status, setStatus] = React.useState<Status>("subscribable");
  const calendar = useIpoCalendar(market, status);
  const trading = useTradingCalendar();

  const upcomingDays = React.useMemo(() => {
    const today = isoDate(0);
    return trading.data.filter((d) => d.isTrading && d.date >= today).slice(0, 12);
  }, [trading.data]);

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "新股申购" }]}
        title="新股申购"
        subtitle="沪深 / 北交所新股发行 · 申购代码、发行价与上市安排"
        extra={
          <div className="flex items-center gap-2">
            <Badge tone={calendar.status === "live" && calendar.fresh ? "down" : calendar.status === "error" ? "gold" : "neutral"}>
              {calendar.status === "live" && calendar.fresh ? "已获取" : calendar.status === "stale" ? "刷新失败 · 旧数据" : calendar.error ? "接口不可用" : "努力加载中...."}
            </Badge>
          </div>
        }
      />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Tabs
          tabs={[
            { key: "subscribable", label: "正在申购" },
            { key: "upcoming", label: "即将申购" },
            { key: "awaiting_listing", label: "待上市" },
          ]}
          active={status}
          onChange={(k) => setStatus(k as Status)}
        />
        <Tabs
          size="sm"
          tabs={[{ key: "sh_sz", label: "沪深主板 / 双创" }, { key: "bj", label: "北交所" }]}
          active={market}
          onChange={(k) => setMarket(k as Market)}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.5fr_1fr]">
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <div className="flex items-center gap-2">
              <Boxes size={15} className="text-accent" />
              <span className="text-[14px] font-semibold text-white/90">{STATUS_LABEL[status]}新股</span>
              <span className="tnum text-[11px] text-faint">{market === "bj" ? "北交所" : "沪深"}</span>
            </div>
            {calendar.fresh && <span className="tnum text-[11px] text-faint">{calendar.data.length} 只</span>}
          </div>
          <LiveGate
            state={calendar}
            emptyCheck={(d) => d.length === 0}
            height={240}
            emptyTitle={`当前${market === "bj" ? "北交所" : "沪深市场"}暂无${STATUS_LABEL[status]}的新股`}
            emptyHint={status === "subscribable" ? "新股发行有周期性，可切换上方「即将申购」或「待上市」查看已公布的发行计划。" : undefined}
          >
            {(list) => (
              <div className="divide-y divide-line/50">
                {list.map((r, i) => (
                  <div key={`${r.thscode || r.ticker}-${i}`} className="px-5 py-4 transition-colors hover:bg-white/[0.02]">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-up-soft text-up"><Rocket size={15} /></span>
                        <div className="min-w-0">
                          {r.thscode ? (
                            <Link href={`/stock/${encodeURIComponent(r.thscode)}`} className="text-[14px] font-semibold text-white/90 hover:text-accent">{r.name || r.thscode}</Link>
                          ) : (
                            <div className="text-[14px] font-semibold text-white/90">{r.name}</div>
                          )}
                          <div className="tnum mt-0.5 text-[11px] text-faint">{r.thscode || "--"}</div>
                        </div>
                      </div>
                      <Badge tone={status === "subscribable" ? "up" : status === "upcoming" ? "gold" : "accent"}>{STATUS_LABEL[status]}</Badge>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                      <div className="rounded-lg border border-line bg-white/[0.02] px-3 py-2">
                        <div className="text-[10px] text-faint">申购代码</div>
                        <div className="tnum mt-0.5 text-[13px] font-semibold text-accent">{r.subscriptionCode || r.ticker || "--"}</div>
                      </div>
                      <div className="rounded-lg border border-line bg-white/[0.02] px-3 py-2">
                        <div className="text-[10px] text-faint">申购日期</div>
                        <div className="tnum mt-0.5 text-[12.5px] text-white/85">{r.subscriptionDate || "--"}</div>
                      </div>
                      <div className="rounded-lg border border-line bg-white/[0.02] px-3 py-2">
                        <div className="text-[10px] text-faint">发行价格</div>
                        <div className="tnum mt-0.5 text-[12.5px] text-white/85">{r.issuePrice != null ? `${r.issuePrice.toFixed(2)} 元` : "待定"}</div>
                      </div>
                      <div className="rounded-lg border border-line bg-white/[0.02] px-3 py-2">
                        <div className="text-[10px] text-faint">上市日期</div>
                        <div className="tnum mt-0.5 text-[12.5px] text-white/85">{r.listingDate && r.listingDate !== "--" ? r.listingDate : "待定"}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </LiveGate>
        </Card>

        <Card className="h-fit p-5">
          <SectionHeader title="交易日历" subtitle="自今日起的近期交易日" icon={CalendarDays} />
          <LiveGate state={trading} emptyCheck={(d) => d.length === 0} height={180}>
            {() => (
              upcomingDays.length ? (
                <div className="space-y-1.5">
                  {upcomingDays.map((d) => {
                    const wd = weekday(d.date);
                    return (
                      <div key={d.date} className="flex items-center justify-between rounded-lg bg-white/[0.02] px-3 py-2">
                        <span className="tnum text-[12px] text-white/85">{d.date}</span>
                        <div className="flex items-center gap-3 text-[10.5px]">
                          <span className="text-faint">周{wd}</span>
                          <span className="text-down">交易日</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-6 text-center text-[12px] text-faint">近期交易日数据加载完成，未检索到今日之后的记录</div>
              )
            )}
          </LiveGate>
        </Card>
      </div>

      <div className="pb-4 text-center text-[10.5px] text-faint">数据来源：金融数据服务 · 不构成投资建议</div>
    </div>
  );
}
