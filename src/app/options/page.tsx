"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, Search, ArrowRight, Plus } from "lucide-react";
import { cn } from "@/lib/cn";
import { Card, PageHeader, SectionHeader, SourceBadge, Tabs, LiveGate, Badge } from "@/components/ui";
import { useOptionsVarieties, useOptionsContracts } from "@/lib/queries";
import { proxyGet } from "@/lib/client";
import { normalizeContracts } from "@/lib/normalize";
import type { ContractInfo } from "@/lib/types";

export default function OptionsPage() {
  const router = useRouter();
  const [q, setQ] = React.useState("");
  const [exchange, setExchange] = React.useState("all");
  const [selectedVariety, setSelectedVariety] = React.useState<string | null>(null);
  const [extra, setExtra] = React.useState<ContractInfo[]>([]);
  const [loadingMore, setLoadingMore] = React.useState(false);
  const [jumpCode, setJumpCode] = React.useState("");

  const varieties = useOptionsVarieties();
  const contracts = useOptionsContracts();
  const allContracts = React.useMemo(() => {
    const map = new Map<string, ContractInfo>();
    for (const c of contracts.data) map.set(c.thscode, c);
    for (const c of extra) map.set(c.thscode, c);
    return Array.from(map.values());
  }, [contracts.data, extra]);

  const exchanges = React.useMemo(() => Array.from(new Set(allContracts.map((c) => c.exchange).filter(Boolean))), [allContracts]);

  const list = allContracts.filter((c) => {
    const needle = q.trim().toLowerCase();
    if (selectedVariety && c.variety !== selectedVariety) return false;
    if (exchange !== "all" && c.exchange !== exchange) return false;
    return !needle || c.name.toLowerCase().includes(needle) || c.thscode.toLowerCase().includes(needle) || c.ticker.toLowerCase().includes(needle);
  });

  const loadMore = async () => {
    setLoadingMore(true);
    try {
      const res = await proxyGet("/api/options/contracts/list", { limit: 1000, offset: allContracts.length });
      if (res.ok) setExtra((prev) => [...prev, ...normalizeContracts(res.raw)]);
    } finally {
      setLoadingMore(false);
    }
  };

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "期权" }]}
        title="期权"
        subtitle="期权品种筛选 · 合约行权要素 · 点击进入合约详情查看真实日 K 与分时行情"
        extra={<SourceBadge status={contracts.status} error={contracts.error} updatedAt={contracts.updatedAt} onRefresh={contracts.refresh} loading={contracts.loading} />}
      />

      <Card className="p-5">
        <SectionHeader title="期权品种" subtitle="点击品种筛选下方合约（合约列表接口按批次返回，可点击加载更多获取商品期权）" icon={Activity} extra={<SourceBadge status={varieties.status} error={varieties.error} updatedAt={varieties.updatedAt} onRefresh={varieties.refresh} loading={varieties.loading} />} />
        <LiveGate state={varieties} emptyCheck={(d) => !d.length} height={80}>
          {(rows) => (
            <div className="flex max-h-52 flex-wrap gap-2 overflow-auto">
              {selectedVariety && <button onClick={() => setSelectedVariety(null)} className="rounded-lg bg-accent/15 px-3 py-2 text-[12px] text-accent">清除品种筛选 ×</button>}
              {rows.map((v) => (
                <button key={v.code} onClick={() => setSelectedVariety(selectedVariety === v.code ? null : v.code)} className={cn("rounded-lg border px-3 py-2 text-left transition-colors", selectedVariety === v.code ? "border-accent/40 bg-accent/10 text-accent" : "border-line bg-white/[0.02] text-white/85 hover:border-accent/30")}>
                  <div className="text-[12px]">{v.name}</div>
                  <div className="tnum text-[10px] text-faint">{v.code} · {v.exchange}</div>
                </button>
              ))}
            </div>
          )}
        </LiveGate>
      </Card>

      <Card className="overflow-hidden p-0">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Activity size={15} className="text-accent" />
            <span className="text-[14px] font-semibold text-white/90">期权合约目录</span>
            <span className="tnum text-[11px] text-faint">匹配 {list.length} / 已加载 {allContracts.length} 条</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative w-full sm:w-56">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="搜索合约名称 / 代码" className="w-full rounded-xl border border-line bg-ink-900/70 py-1.5 pl-8 pr-3 text-[12px] text-white placeholder:text-faint focus:border-accent/40 focus:outline-none" />
            </div>
            <form onSubmit={(e) => { e.preventDefault(); if (jumpCode.trim()) router.push(`/options/${encodeURIComponent(jumpCode.trim().toUpperCase())}`); }} className="flex gap-1">
              <input value={jumpCode} onChange={(e) => setJumpCode(e.target.value)} placeholder="直达合约代码" className="w-36 rounded-xl border border-line bg-ink-900/70 px-2.5 py-1.5 text-[12px] text-white placeholder:text-faint" />
              <button type="submit" className="rounded-xl bg-accent/15 px-3 text-[11.5px] text-accent">跳转</button>
            </form>
          </div>
        </div>
        {exchanges.length > 0 && (
          <div className="flex flex-wrap gap-2 border-b border-line px-5 py-2.5">
            <button onClick={() => setExchange("all")} className={cn("rounded px-2.5 py-1 text-[11px]", exchange === "all" ? "bg-accent/15 text-accent" : "text-mute")}>全部交易所</button>
            {exchanges.map((ex) => <button key={ex} onClick={() => setExchange(ex)} className={cn("rounded px-2.5 py-1 text-[11px]", exchange === ex ? "bg-accent/15 text-accent" : "text-mute")}>{ex}</button>)}
          </div>
        )}
        <LiveGate state={contracts} emptyCheck={() => list.length === 0} emptyTitle="当前已加载批次中无匹配合约" emptyHint="商品期权合约排在分页后部，点击下方「加载更多合约」或输入上方品种筛选后再加载。" height={160}>
          {() => (
            <div className="max-h-[520px] overflow-auto">
              <table className="w-full border-collapse text-[12px]">
                <thead><tr className="border-b border-line text-left text-faint"><th className="px-5 py-2.5">合约名称 / 代码</th><th className="px-3 py-2.5">类型</th><th className="px-3 py-2.5">品种</th><th className="px-3 py-2.5">到期日</th><th className="px-5 py-2.5 text-right">交易所</th></tr></thead>
                <tbody>
                  {list.slice(0, 200).map((c) => (
                    <tr key={c.thscode} className="border-b border-line/50 hover:bg-white/[0.02]">
                      <td className="px-5 py-2.5"><Link href={`/options/${encodeURIComponent(c.thscode)}`} className="text-white/90 hover:text-accent">{c.name}</Link><div className="tnum text-[10px] text-faint">{c.thscode} · {c.ticker}</div></td>
                      <td className="px-3 py-2.5">{c.optionType ? <Badge tone={c.optionType === "认购" ? "up" : "down"}>{c.optionType}</Badge> : <span className="text-faint">--</span>}</td>
                      <td className="tnum px-3 py-2.5 text-mute">{c.variety || "--"}</td>
                      <td className="tnum px-3 py-2.5 text-mute">{c.expireDate && c.expireDate !== "--" ? c.expireDate : (c.lastTradeDate || "--")}</td>
                      <td className="px-5 py-2.5 text-right text-mute">{c.exchange}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </LiveGate>
        <div className="flex items-center justify-between border-t border-line px-5 py-3 text-[11.5px] text-mute">
          <span>提示：合约目录接口仅返回基础要素，最新价与涨跌幅请进入合约详情查看真实 K 线</span>
          <button onClick={loadMore} disabled={loadingMore} className="flex items-center gap-1 rounded-lg border border-line px-3 py-1.5 text-accent hover:border-accent/40 disabled:opacity-50"><Plus size={12} /> {loadingMore ? "努力加载中...." : `加载更多合约（从第 ${allContracts.length} 条起）`}</button>
        </div>
      </Card>
    </div>
  );
}
