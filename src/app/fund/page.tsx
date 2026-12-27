"use client";

import React from "react";
import Link from "next/link";
import { PieChart, Search, Building2, ArrowRight, TrendingUp, BadgeCheck, Gauge, Globe2 } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtMoney, fmtPct } from "@/lib/format";
import { Card, PageHeader, SectionHeader, Tabs, SourceBadge, LiveGate, Badge } from "@/components/ui";
import { LineChart } from "@/components/charts";
import { useFundProfile, useFundReturns, useFundHoldings, useFundNav, useFundOfferings, useEtfFlow, useFundQuota, useFundQuotaSummary, useTickerList, useTickerSearch, useFundProfilesBatch, useFundNavSnapshot, useFundKlineBatch } from "@/lib/queries";
import type { FundProfile } from "@/lib/types";

const FEATURED_CODES = [
  "510300.SH", "510500.SH", "159915.SZ", "588000.SH", "510050.SH", "512880.SH",
  "005827.OF", "110011.OF", "161725.OF", "000001.OF", "110022.OF", "070010.OF",
];
const NAV_RANGES = [{ k: "month", l: "近1月" }, { k: "tmonth", l: "近3月" }, { k: "hyear", l: "近6月" }, { k: "year", l: "近1年" }];
const QDII_TABS = [{ k: '["remen"]', l: "热门 QDII" }, { k: '["nazhi100"]', l: "纳斯达克100" }];
const ETF_COMPARE = [
  { code: "510300.SH", label: "沪深300ETF" },
  { code: "510500.SH", label: "中证500ETF" },
  { code: "159915.SZ", label: "创业板ETF" },
  { code: "588000.SH", label: "科创50ETF" },
  { code: "510050.SH", label: "上证50ETF" },
  { code: "512880.SH", label: "证券ETF" },
];
const COMPARE_COLORS = ["#22d3ee", "#818cf8", "#f5a623", "#f43f5e", "#10b981", "#a78bfa"];

export default function FundPage() {
  const [q, setQ] = React.useState("");
  const [mode, setMode] = React.useState<"featured" | "etf">("featured");
  const [etfOffset, setEtfOffset] = React.useState(0);
  const [status, setStatus] = React.useState<"active" | "upcoming">("active");
  const [profileCode, setProfileCode] = React.useState(FEATURED_CODES[0]);
  const [navRange, setNavRange] = React.useState("month");
  const [qdiiTab, setQdiiTab] = React.useState(QDII_TABS[0].k);
  const [qdiiBuyOnly, setQdiiBuyOnly] = React.useState(false);
  const [compareCodes, setCompareCodes] = React.useState<string[]>(["510300.SH", "510500.SH", "159915.SZ"]);
  const compare = useFundKlineBatch(compareCodes, 180);
  const toggleCompare = (c: string) => setCompareCodes((prev) => prev.includes(c) ? prev.filter((x) => x !== c) : prev.length >= 10 ? prev : [...prev, c]);

  const etfList = useTickerList("fund-etf", 12, etfOffset, { enabled: mode === "etf" });
  const codes = mode === "featured" ? FEATURED_CODES : etfList.data.map((x) => x.thscode);
  const profiles = useFundProfilesBatch(codes);
  const snapshots = useFundNavSnapshot(codes);
  const search = useTickerSearch(q.trim().length >= 2 ? q : "");

  const needle = q.trim().toLowerCase();
  const cards: { code: string; profile?: FundProfile; nav?: number; chg?: number }[] = React.useMemo(() => {
    return codes.map((c) => {
      const p = profiles.data[c];
      const snap = snapshots.data.find((n: any) => n.thscode === c) as any;
      return { code: c, profile: p, nav: snap?.unitNav, chg: snap?.changePct };
    }).filter((c) => {
      if (!needle) return true;
      return c.code.toLowerCase().includes(needle) || (c.profile?.name ?? "").toLowerCase().includes(needle) || (c.profile?.manager ?? "").includes(needle);
    });
  }, [codes, profiles.data, snapshots.data, needle]);

  const fundSearchHits = React.useMemo(() => {
    const t = q.trim();
    if (t.length < 2) return [];
    return search.data.filter((r) => r.asset_type.startsWith("fund")).slice(0, 8);
  }, [q, search.data]);

  const prof = useFundProfile(profileCode);
  const nav = useFundNav(profileCode, navRange);
  const returns = useFundReturns(profileCode);
  const holdings = useFundHoldings(profileCode);
  const etfFlow = useEtfFlow();
  const offerings = useFundOfferings(status);
  const offeringCodes = offerings.data.slice(0, 8).map((o) => o.thscode);
  const offeringProfiles = useFundProfilesBatch(offeringCodes);
  const quota = useFundQuota(qdiiTab, qdiiBuyOnly ? true : undefined);
  const quotaSummary = useFundQuotaSummary(qdiiTab);

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "公募基金" }]}
        title="公募基金"
        subtitle="真实基金档案 · 净值走势 · 回报梯度 · 持仓明细 · QDII 申购额度"
        extra={<SourceBadge status={prof.status} error={prof.error} updatedAt={prof.updatedAt} onRefresh={prof.refresh} loading={prof.loading} />}
      />

      <div className="relative">
        <Search size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-faint" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder="搜索下方基金，或输入任意基金名称/代码全市场检索（至少 2 字）…"
          className="w-full rounded-xl border border-line bg-ink-900/70 py-2.5 pl-9 pr-4 text-[13px] text-white placeholder:text-faint focus:border-accent/40 focus:outline-none"
        />
        {fundSearchHits.length > 0 && (
          <div className="mt-2 rounded-xl border border-line bg-ink-900 p-2">
            <div className="px-2 py-1 text-[10.5px] text-faint">全市场基金检索结果（点击直达详情页）：</div>
            <div className="flex flex-wrap gap-2 p-1">
              {fundSearchHits.map((r) => (
                <Link key={r.thscode} href={`/fund/${encodeURIComponent(r.thscode)}`} className="rounded-lg border border-line bg-white/[0.02] px-3 py-1.5 text-[12px] text-white/85 hover:border-accent/40 hover:text-accent">
                  {r.name} <span className="tnum text-[10px] text-faint">{r.thscode}</span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      <Tabs
        size="sm"
        tabs={[{ key: "featured", label: "精选基金" }, { key: "etf", label: "场内 ETF 目录（分页真实接口）" }]}
        active={mode}
        onChange={(k) => setMode(k as "featured" | "etf")}
      />

      <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
        {cards.map((c) => {
          const p = c.profile;
          const active = profileCode === c.code;
          return (
            <div key={c.code} className={cn("card flex flex-col gap-3 p-4 transition-all hover:border-accent/30", active && "ring-1 ring-accent/40 border-accent/40")}>
              <div className="flex items-start justify-between gap-2">
                <button onClick={() => setProfileCode(c.code)} className="min-w-0 flex-1 text-left">
                  <div className="truncate text-[14px] font-semibold text-white/90 hover:text-accent">{p?.name || c.code}</div>
                  <div className="tnum mt-0.5 text-[10.5px] text-faint">{c.code} · {p?.companyName || ""}</div>
                </button>
                <Badge tone="violet">{p?.fundType || (c.code.endsWith(".OF") ? "开放式" : "场内")}</Badge>
              </div>
              <div className="flex items-end justify-between">
                <div>
                  <div className="text-[10px] text-faint">最新单位净值</div>
                  <div className="tnum mt-0.5 text-[20px] font-bold text-white">{c.nav != null ? c.nav.toFixed(4) : p?.unitNav != null ? p.unitNav.toFixed(4) : "--"}</div>
                </div>
                {c.chg != null && <div className={cn("tnum text-[13px] font-semibold", c.chg >= 0 ? "text-up" : "text-down")}>{fmtPct(c.chg)}</div>}
              </div>
              <div className="grid grid-cols-2 gap-2 text-[11px] text-mute">
                <div>成立：{p?.establishDate || "--"}</div>
                <div className="truncate">经理：{p?.manager || "--"}</div>
              </div>
              <div className="flex gap-2 pt-1">
                <button onClick={() => setProfileCode(c.code)} className={cn("flex-1 rounded-lg py-1.5 text-[11.5px]", active ? "bg-accent/15 text-accent" : "bg-white/5 text-mute hover:text-white")}>预览</button>
                <Link href={`/fund/${encodeURIComponent(c.code)}`} className="flex flex-1 items-center justify-center gap-1 rounded-lg bg-white/5 py-1.5 text-[11.5px] text-mute hover:bg-accent/10 hover:text-accent">完整详情 <ArrowRight size={11} /></Link>
              </div>
            </div>
          );
        })}
        {!cards.length && <div className="col-span-full py-10 text-center text-[12px] text-faint">{profiles.status !== "live" && profiles.status !== "error" ? "正在批量获取真实基金档案…" : "无匹配的基金卡片，可尝试上方全市场检索"}</div>}
      </div>
      {mode === "etf" && (
        <div className="flex items-center justify-between text-[12px] text-mute">
          <span>当前 ETF 目录偏移 {etfOffset}（每页 12 只）</span>
          <div className="flex gap-2">
            <button disabled={etfOffset === 0} onClick={() => setEtfOffset(Math.max(0, etfOffset - 12))} className="rounded-lg border border-line px-3 py-1.5 disabled:opacity-40">上一页</button>
            <button onClick={() => setEtfOffset(etfOffset + 12)} className="rounded-lg border border-line px-3 py-1.5">下一页</button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.6fr_1fr]">
        <Card className="p-5">
          <SectionHeader
            title={`净值走势 · ${prof.data.name || profileCode}`}
            subtitle={`基金规模 ${prof.data.fundScale != null ? fmtMoney(prof.data.fundScale) : "--"} · 经理 ${prof.data.manager || "--"}`}
            icon={PieChart}
            extra={<Tabs size="sm" tabs={NAV_RANGES.map((r) => ({ key: r.k, label: r.l }))} active={navRange} onChange={setNavRange} />}
          />
          <LiveGate state={nav} emptyCheck={(d) => !d.length} height={200}>
            {(rows) => (
              <LineChart series={[{ name: "单位净值", color: "#22d3ee", data: rows.map((n) => ({ time: n.time, value: n.unitNav })), fill: true }]} height={240} yFmt={(v) => v.toFixed(4)} />
            )}
          </LiveGate>
          <LiveGate state={returns} emptyCheck={(d) => !d.length} height={60}>
            {(rows) => (
              <div className="mt-4 flex flex-wrap gap-2">
                {rows.slice(0, 6).map((r, i) => (
                  <div key={i} className="flex-1 basis-[110px] rounded-xl border border-line bg-white/[0.02] p-2.5">
                    <div className="text-[10px] text-faint">{r.label}</div>
                    <div className={cn("tnum mt-0.5 text-[14px] font-semibold", r.value >= 0 ? "text-up" : "text-down")}>{fmtPct(r.value)}</div>
                    {r.rank != null && <div className="mt-0.5 text-[9.5px] text-faint">排名 {r.rank}/{r.total ?? "--"}</div>}
                  </div>
                ))}
              </div>
            )}
          </LiveGate>
        </Card>

        <Card className="p-5">
          <SectionHeader title="最新重仓股" subtitle={`${prof.data.name || profileCode} · 占比`} icon={Building2} extra={<SourceBadge status={holdings.status} error={holdings.error} updatedAt={holdings.updatedAt} onRefresh={holdings.refresh} loading={holdings.loading} />} />
          <LiveGate state={holdings} emptyCheck={(d) => !d.length} height={200}>
            {(list) => (
              <div className="max-h-[380px] space-y-1 overflow-auto pr-1">
                {list.slice(0, 10).map((h, i) => (
                  <Link key={`${h.thscode}-${i}`} href={`/stock/${encodeURIComponent(h.thscode)}`} className="flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 hover:bg-white/[0.03]">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className={cn("tnum flex h-5 w-5 shrink-0 items-center justify-center rounded text-[10px] font-bold", i < 3 ? "bg-gold/15 text-gold" : "bg-white/5 text-mute")}>{i + 1}</span>
                      <div className="min-w-0">
                        <div className="truncate text-[12.5px] text-white/85">{h.name}</div>
                        <div className="tnum text-[10px] text-faint">{h.ticker}</div>
                      </div>
                    </div>
                    <span className="tnum text-[11.5px] text-accent">{h.weight.toFixed(2)}%</span>
                  </Link>
                ))}
              </div>
            )}
          </LiveGate>
        </Card>
      </div>

      <Card className="p-5">
        <SectionHeader
          title="场内 ETF 归一化走势对比"
          subtitle="historical-batch · 近 180 天起点归一化 100，单次最多 10 只"
          icon={TrendingUp}
          extra={
            <div className="flex flex-wrap justify-end gap-1.5">
              {ETF_COMPARE.map((e) => {
                const on = compareCodes.includes(e.code);
                return (
                  <button key={e.code} onClick={() => toggleCompare(e.code)} className={cn("rounded-lg border px-2.5 py-1 text-[11px] transition-colors", on ? "border-accent/40 bg-accent/12 text-accent" : "border-line text-mute hover:text-white/85")}>{e.label}</button>
                );
              })}
            </div>
          }
        />
        {compareCodes.length === 0 ? (
          <div className="py-10 text-center text-[12px] text-faint">请选择至少一只场内 ETF</div>
        ) : (
          <LiveGate state={compare} emptyCheck={(d) => !Object.keys(d).length} emptyTitle="所选 ETF 暂无历史行情" height={200}>
            {(seriesMap) => (
              <LineChart
                series={compareCodes.filter((c) => seriesMap[c]?.length).map((c, i) => ({
                  name: ETF_COMPARE.find((e) => e.code === c)?.label ?? c,
                  color: COMPARE_COLORS[i % COMPARE_COLORS.length],
                  data: seriesMap[c],
                  fill: i === 0,
                }))}
                height={280}
                yFmt={(v) => v.toFixed(1)}
              />
            )}
          </LiveGate>
        )}
      </Card>

      <Card className="p-5">
        <SectionHeader
          title="QDII 基金申购额度"
          subtitle="来自 /fund/quota/list 与 /fund/quota/summary 真实额度数据"
          icon={Globe2}
          extra={
            <div className="flex items-center gap-2">
              <Tabs size="sm" tabs={QDII_TABS.map((t) => ({ key: t.k, label: t.l }))} active={qdiiTab} onChange={setQdiiTab} />
              <label className="flex items-center gap-1 text-[11.5px] text-mute"><input type="checkbox" checked={qdiiBuyOnly} onChange={(e) => setQdiiBuyOnly(e.target.checked)} /> 仅看开放申购</label>
            </div>
          }
        />
        <LiveGate state={quotaSummary} emptyCheck={(d) => !d.length} height={60}>
          {(summary) => (
            <div className="mb-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
              {summary.slice(0, 4).map((s, i) => (
                <div key={i} className="rounded-xl border border-line bg-white/[0.02] p-3">
                  <div className="text-[10.5px] text-faint">{s.name || "汇总指标"}</div>
                  <div className="tnum mt-1 text-[15px] font-semibold text-white/90">总额度 {s.total || "--"}</div>
                  <div className="mt-0.5 text-[10.5px] text-mute">不限额 {s.unlimited} · 可购 {s.buy}</div>
                </div>
              ))}
            </div>
          )}
        </LiveGate>
        <LiveGate state={quota} emptyCheck={(d) => !d.funds.length} emptyTitle="该分类下暂无 QDII 基金记录" height={120}>
          {(d) => (
            <div className="max-h-72 overflow-auto">
              <table className="w-full border-collapse text-[12px]">
                <thead><tr className="border-b border-line text-left text-faint"><th className="py-2 pr-3">基金名称</th><th className="py-2 pr-3">代码</th><th className="py-2 pr-3">分组</th><th className="py-2 text-right">申购限额</th></tr></thead>
                <tbody>
                  {d.funds.slice(0, 40).map((f, i) => (
                    <tr key={`${f.thscode}-${i}`} className="border-b border-line/50">
                      <td className="py-2 pr-3 text-white/85"><Link href={`/fund/${encodeURIComponent(f.thscode)}`} className="hover:text-accent">{f.fundName}</Link></td>
                      <td className="tnum py-2 pr-3 text-mute">{f.thscode}</td>
                      <td className="py-2 pr-3 text-[11px] text-mute">{f.group}</td>
                      <td className="tnum py-2 text-right text-accent">{f.quota || "--"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </LiveGate>
      </Card>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card className="p-5">
          <SectionHeader title="宽基 ETF 申购净流入" subtitle="etf-flow/net-inflow-historical" icon={TrendingUp} />
          <LiveGate state={etfFlow} emptyCheck={(d) => !d.length} height={180}>
            {(flows) => <LineChart series={[{ name: "净流入", color: "#10b981", data: flows.map((f) => ({ time: f.time, value: f.main })), fill: true }]} height={200} showLegend={false} />}
          </LiveGate>
        </Card>
        <Card className="p-5">
          <SectionHeader title="基金募集日历" subtitle="正在募集 / 即将募集（真实认购期）" icon={BadgeCheck} extra={
            <Tabs size="sm" tabs={[{ key: "active", label: "当前募集" }, { key: "upcoming", label: "即将募集" }]} active={status} onChange={(k) => setStatus(k as "active" | "upcoming")} />
          } />
          <LiveGate state={offerings} emptyCheck={(d) => !d.length} emptyTitle="当前无此类募集基金" height={140}>
            {(rows) => (
              <div className="max-h-[260px] space-y-2 overflow-auto">
                {rows.slice(0, 12).map((o, i) => (
                  <Link key={`${o.thscode}-${i}`} href={`/fund/${encodeURIComponent(o.thscode)}`} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-white/[0.02] px-3 py-2.5 hover:border-accent/30">
                    <div className="min-w-0">
                      <div className="truncate text-[12px] text-white/85">{offeringProfiles.data[o.thscode]?.name || o.thscode}</div>
                      <div className="tnum text-[10px] text-faint">{o.thscode}</div>
                    </div>
                    <div className="tnum shrink-0 text-[11px] text-mute">{o.startDate} ~ {o.endDate}</div>
                  </Link>
                ))}
              </div>
            )}
          </LiveGate>
        </Card>
      </div>
    </div>
  );
}
