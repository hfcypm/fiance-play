"use client";

import React from "react";
import { Rocket, Clock, FileText, ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtPrice } from "@/lib/format";
import { Card, PageHeader, SectionHeader, Tabs, SourceBadge, Badge, LiveGate } from "@/components/ui";
import { useHkIpo, useHkApplication, useHkIssueDetail } from "@/lib/queries";

type Status = "subscribable" | "awaiting_listing";

export default function HkPage() {
  const [status, setStatus] = React.useState<Status>("subscribable");
  const [issueCode, setIssueCode] = React.useState<string | null>(null);
  const [page, setPage] = React.useState(1);
  const ipo = useHkIpo(status);
  const app = useHkApplication(page);

  const freshList = ipo.fresh ? ipo.data : [];
  const selectedIssue = issueCode && freshList.some((r) => r.issueCode === issueCode)
    ? issueCode
    : (freshList[0]?.issueCode ?? "");
  const selectedRow = freshList.find((r) => r.issueCode === selectedIssue);
  const issueDetail = useHkIssueDetail(selectedIssue);

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "港股新股" }]}
        title="港股新股"
        subtitle="港股 IPO · 认购与待上市安排 · 发行费用详情 · 递表记录"
        extra={<SourceBadge status={ipo.status} error={ipo.error} updatedAt={ipo.updatedAt} onRefresh={ipo.refresh} loading={ipo.loading} />}
      />

      <Tabs
        tabs={[{ key: "subscribable", label: "认购中" }, { key: "awaiting_listing", label: "待上市" }]}
        active={status}
        onChange={(k) => { setStatus(k as Status); setIssueCode(null); }}
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Card className="overflow-hidden p-0">
          <div className="flex items-center justify-between border-b border-line px-5 py-3.5">
            <span className="text-[14px] font-semibold text-white/90">{status === "subscribable" ? "认购中" : "待上市"}新股</span>
            {ipo.fresh && <span className="tnum text-[11px] text-faint">{ipo.data.length} 只</span>}
          </div>
          <div className="max-h-[600px] overflow-auto">
            <LiveGate
              state={ipo}
              emptyCheck={(d) => d.length === 0}
              height={200}
              emptyTitle={status === "subscribable" ? "当前暂无认购中的港股新股" : "当前暂无待上市的港股新股"}
              emptyHint={status === "subscribable" ? "港股新股招股窗口较短，可在「待上市」页查看已通过聆讯、即将挂牌的新股。" : undefined}
            >
              {(list) => list.map((r, i) => (
                <button key={`${r.issueCode}-${i}`} onClick={() => setIssueCode(r.issueCode)} className={cn("flex w-full flex-wrap items-center justify-between gap-3 border-b border-line/50 px-5 py-4 text-left transition-colors hover:bg-white/[0.03]", selectedIssue === r.issueCode && "bg-accent/[0.05]")}>
                  <div className="flex min-w-0 items-center gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-up-soft text-up"><Rocket size={15} /></span>
                    <div className="min-w-0">
                      <div className="truncate text-[14px] font-semibold text-white/90">{r.name || r.issueCode}</div>
                      <div className="tnum mt-0.5 text-[10.5px] text-faint">{r.issueCode}{r.ticker ? ` · ${r.ticker}` : ""}</div>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <div className="text-right">
                      <div className="tnum text-[13px] text-white/85">{r.priceLow > 0 || r.priceHigh > 0 ? `${fmtPrice(r.priceLow)} – ${fmtPrice(r.priceHigh)}` : "价格待定"}</div>
                      <div className="tnum text-[10px] text-faint">{r.listingDate !== "--" ? `上市 ${r.listingDate}` : r.subscribeEnd !== "--" ? `截止 ${r.subscribeEnd}` : ""}</div>
                    </div>
                    {r.statusText && <Badge tone={status === "subscribable" ? "gold" : "violet"}>{r.statusText}</Badge>}
                  </div>
                </button>
              ))}
            </LiveGate>
          </div>
        </Card>

        <div className="space-y-4">
          <Card className="p-5">
            <SectionHeader title="发行详情" subtitle={selectedRow?.name || "点击左侧新股查看发行要素"} icon={Rocket} extra={selectedIssue ? <SourceBadge status={issueDetail.status} error={issueDetail.error} updatedAt={issueDetail.updatedAt} onRefresh={issueDetail.refresh} loading={issueDetail.loading} /> : undefined} />
            {selectedIssue ? (
              <LiveGate state={issueDetail} height={160}>
                {(d) => {
                  const feeText = d.entryFee > 0 ? `${d.currency === "HKD" ? "HK$" : `${d.currency} `}${d.entryFee.toLocaleString("zh-CN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}` : "--";
                  return (
                    <div className="grid grid-cols-2 gap-2.5">
                      {[
                        { l: "发行标识", v: d.issueCode || "--" },
                        { l: "币种", v: d.currency || "HKD" },
                        { l: "每手股数", v: d.lots > 0 ? `${d.lots} 股` : "--" },
                        { l: "入场费", v: feeText },
                        { l: "价格区间", v: d.priceLow || d.priceHigh ? `${fmtPrice(d.priceLow)} – ${fmtPrice(d.priceHigh)}` : "--" },
                        { l: "上市日期", v: selectedRow?.listingDate && selectedRow.listingDate !== "--" ? selectedRow.listingDate : "--" },
                      ].map((x) => (
                        <div key={x.l} className="rounded-lg border border-line bg-white/[0.02] px-3 py-2.5">
                          <div className="text-[10px] text-faint">{x.l}</div>
                          <div className="tnum mt-0.5 truncate text-[12.5px] text-white/90" title={x.v}>{x.v}</div>
                        </div>
                      ))}
                    </div>
                  );
                }}
              </LiveGate>
            ) : (
              <div className="py-10 text-center text-[12px] text-faint">暂无可查看的发行记录</div>
            )}
          </Card>

          <Card className="p-5">
            <SectionHeader
              title="港股递表记录"
              subtitle="港交所上市申请（招股书递表）公开记录"
              icon={FileText}
              extra={
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    disabled={page <= 1}
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-line text-mute transition-colors hover:border-accent/40 hover:text-accent disabled:opacity-40"
                    title="上一页"
                  ><ChevronLeft size={14} /></button>
                  <span className="tnum px-1 text-[11.5px] text-white/80">第 {page} 页</span>
                  <button
                    onClick={() => setPage((p) => p + 1)}
                    disabled={app.fresh && app.data.length < 50}
                    className="flex h-7 w-7 items-center justify-center rounded-md border border-line text-mute transition-colors hover:border-accent/40 hover:text-accent disabled:opacity-40"
                    title="下一页"
                  ><ChevronRight size={14} /></button>
                </div>
              }
            />
            <LiveGate state={app} emptyCheck={(d) => d.length === 0} height={160} emptyTitle="本页暂无递表记录">
              {(list) => (
                <div className="space-y-2">
                  {list.slice(0, 12).map((r, i) => (
                    <div key={`${r.companyName}-${i}`} className="flex items-center justify-between rounded-xl border border-line bg-white/[0.02] px-4 py-2.5">
                      <span className="min-w-0 truncate pr-3 text-[12.5px] text-white/85">{r.companyName}</span>
                      <span className="tnum shrink-0 text-[11px] text-faint">{r.applicationDate}</span>
                    </div>
                  ))}
                </div>
              )}
            </LiveGate>
          </Card>

          <Card className="p-5">
            <SectionHeader title="说明" icon={Clock} />
            <ul className="space-y-2 text-[11.5px] leading-relaxed text-mute">
              <li>· 港股 IPO 认购采用中签制，中签结果按发行人公告派发。</li>
              <li>· 入场费为申购一手股份所需资金（含经纪佣金、交易征费等），以发行详情接口返回为准。</li>
              <li>· 递表记录为公开披露数据，仅代表公司已递交上市申请，不代表已通过聆讯。</li>
            </ul>
          </Card>
        </div>
      </div>

      <div className="pb-4 text-center text-[10.5px] text-faint">数据来源：金融数据服务 · 仅供参考，不构成投资建议</div>
    </div>
  );
}
