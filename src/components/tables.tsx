"use client";

import React from "react";
import Link from "next/link";
import { ArrowDown, ArrowUp, ArrowUpDown, Star, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtDateTime, fmtMoney, fmtNum, fmtPct, fmtPrice, fmtVolume } from "@/lib/format";
import { Badge, ChangeText, Empty } from "./ui";
import type { Quote, PoolRow, HotRow, DragonTigerRow, NewsItem, FundProfile, OfferingRow } from "@/lib/types";
import { useWatchlist } from "@/hooks/useWatchlist";

/* ---------------- 自选 ---------------- */

export function WatchlistButton({ code, className }: { code: string; className?: string }) {
  const { has, toggle, ready } = useWatchlist();
  const on = ready && has(code);
  return (
    <button
      type="button"
      onClick={(e) => { e.preventDefault(); e.stopPropagation(); toggle(code); }}
      title={on ? "移出自选" : "加入自选"}
      aria-label={on ? "移出自选" : "加入自选"}
      aria-pressed={on}
      className={cn(
        "flex h-7 w-7 items-center justify-center rounded-md transition-all",
        on ? "text-gold" : "text-faint hover:bg-white/5 hover:text-gold",
        className,
      )}
    >
      <Star size={13} fill={on ? "currentColor" : "none"} strokeWidth={on ? 0 : 1.8} />
    </button>
  );
}

/* ---------------- 通用排序 ---------------- */

function useSorted<T>(rows: T[], defaultKey: string, defaultDir: "asc" | "desc" = "desc") {
  const [key, setKey] = React.useState<string>(defaultKey);
  const [dir, setDir] = React.useState<"asc" | "desc">(defaultDir);
  const sorted = React.useMemo(() => {
    const arr = [...rows];
    arr.sort((a: any, b: any) => {
      const av = a[key];
      const bv = b[key];
      if (av == null || bv == null) return av == null ? (bv == null ? 0 : 1) : -1;
      const an = typeof av === "number" ? av : parseFloat(String(av ?? ""));
      const bn = typeof bv === "number" ? bv : parseFloat(String(bv ?? ""));
      if (Number.isFinite(an) && Number.isFinite(bn)) return dir === "asc" ? an - bn : bn - an;
      return dir === "asc" ? String(av).localeCompare(String(bv)) : String(bv).localeCompare(String(av));
    });
    return arr;
  }, [rows, key, dir]);
  const toggle = (k: string) => {
    if (k === key) setDir((d) => (d === "asc" ? "desc" : "asc"));
    else { setKey(k); setDir("desc"); }
  };
  return { rows: sorted, key, dir, toggle };
}

function Th({
  label,
  k,
  sort,
  className,
  align = "right",
}: {
  label: string;
  k?: string;
  sort?: { key: string; dir: "asc" | "desc"; toggle: (k: string) => void };
  className?: string;
  align?: "left" | "right" | "center";
}) {
  const active = sort && sort.key === k;
  return (
    <th
      className={cn(
        "whitespace-nowrap px-3 py-2.5 text-[11px] font-medium text-faint",
        align === "right" && "text-right",
        align === "left" && "text-left",
        align === "center" && "text-center",
        k && sort && "cursor-pointer select-none hover:text-mute",
        className,
      )}
      onClick={k && sort ? () => sort.toggle(k) : undefined}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        {k && sort && (
          <span className={cn("transition-opacity", active ? "opacity-100 text-accent" : "opacity-30")}>
            {active ? (sort.dir === "asc" ? <ArrowUp size={10} /> : <ArrowDown size={10} />) : <ArrowUpDown size={10} />}
          </span>
        )}
      </span>
    </th>
  );
}

const rowCls = "border-b border-line/60 transition-colors hover:bg-white/[0.025]";
const cellCls = "px-3 py-2.5 text-[12.5px]";

function StockCell({ q, showStar = true }: { q: { thscode: string; ticker: string; name: string }; showStar?: boolean }) {
  return (
    <div className="flex items-center gap-2">
      {showStar && <WatchlistButton code={q.thscode} />}
      <div className="min-w-0">
        <Link href={`/stock/${encodeURIComponent(q.thscode)}`} className="block truncate font-medium text-white/90 transition-colors hover:text-accent">
          {q.name}
        </Link>
        <div className="tnum text-[10.5px] text-faint">{q.thscode}</div>
      </div>
    </div>
  );
}

/* ---------------- 行情表 ---------------- */

export function QuoteTable({
  quotes,
  showSpark = false,
  defaultSort = "last",
  showStar = true,
  rows = 100,
}: {
  quotes: Quote[];
  showSpark?: boolean;
  defaultSort?: string;
  showStar?: boolean;
  rows?: number;
}) {
  const sort = useSorted(quotes, defaultSort);
  if (!quotes.length) return <Empty title="暂无行情" hint="当前查询没有返回标的，请调整条件后重试。" icon={ArrowUpDown} />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-line text-left">
            <Th label="名称 / 代码" align="left" />
            <Th label="最新价" k="last" sort={sort} />
            <Th label="涨跌幅" k="changePct" sort={sort} />
            <Th label="涨跌额" k="change" sort={sort} />
            <Th label="成交额" k="amount" sort={sort} />
            <Th label="换手率" k="turnover" sort={sort} />
            <Th label="市盈率" k="pe" sort={sort} />
            <Th label="总市值" k="marketCap" sort={sort} />
            {showSpark && <Th label="趋势" align="center" />}
          </tr>
        </thead>
        <tbody>
          {sort.rows.slice(0, rows).map((q) => (
            <tr key={q.thscode} className={rowCls}>
              <td className={cn(cellCls, "text-left")}><StockCell q={q} showStar={showStar} /></td>
              <td className={cn(cellCls, "tnum text-white/90")}>{fmtPrice(q.last)}</td>
              <td className={cellCls}><ChangeText value={q.changePct} /></td>
              <td className={cn(cellCls, "tnum", (q.change ?? 0) > 0 ? "text-up" : (q.change ?? 0) < 0 ? "text-down" : "text-flat")}>{(q.change ?? 0) > 0 ? "+" : ""}{fmtPrice(q.change)}</td>
              <td className={cn(cellCls, "tnum text-mute")}>{fmtMoney(q.amount)}</td>
              <td className={cn(cellCls, "tnum text-mute")}>{fmtPct(q.turnover)}</td>
              <td className={cn(cellCls, "tnum text-mute")}>{q.pe == null ? "--" : fmtNum(q.pe)}</td>
              <td className={cn(cellCls, "tnum text-mute")}>{q.marketCap == null ? "--" : fmtMoney(q.marketCap)}</td>
              {showSpark && <td className={cn(cellCls, "text-center text-faint")}>—</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------- 涨停池 ---------------- */

export function PoolTable({ rows, kind }: { rows: PoolRow[]; kind: "up" | "down" | "break" }) {
  if (!rows.length) return <Empty title="暂无数据" icon={Star} />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-line text-left">
            <Th label="名称 / 代码" align="left" />
            <Th label="最新价" />
            <Th label="涨跌幅" />
            <Th label={kind === "up" ? "涨停时间" : kind === "down" ? "跌停时间" : "开板"} />
            <Th label="连板" />
            {kind === "up" && <Th label="封单额" />}
            <Th label="换手率" />
            <Th label="题材 / 原因" align="left" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={`${r.thscode}-${i}`} className={rowCls}>
              <td className={cn(cellCls, "text-left")}><StockCell q={r} /></td>
              <td className={cn(cellCls, "tnum text-white/90")}>{fmtPrice(r.last)}</td>
              <td className={cellCls}><ChangeText value={r.changePct} /></td>
              <td className={cn(cellCls, "tnum text-mute")}>{r.limitTime}</td>
              <td className={cellCls}>
                <Badge tone={kind === "up" ? "up" : kind === "down" ? "down" : "gold"}>{r.continueText}</Badge>
              </td>
              {kind === "up" && <td className={cn(cellCls, "tnum text-mute")}>{fmtMoney(r.sealMoney)}</td>}
              <td className={cn(cellCls, "tnum text-mute")}>{r.turnover ? fmtPct(r.turnover) : "--"}</td>
              <td className={cn(cellCls, "max-w-[260px] truncate text-left text-mute")} title={r.industry || ""}>{r.industry || "--"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------- 热股榜 ---------------- */

export function HotTable({ rows, showRankTrend = true }: { rows: HotRow[]; showRankTrend?: boolean }) {
  if (!rows.length) return <Empty title="暂无榜单" icon={Star} />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-line text-left">
            <Th label="排名" />
            <Th label="名称 / 代码" align="left" />
            {showRankTrend && <Th label="趋势" align="center" />}
            <Th label="最新价" />
            <Th label="涨跌幅" />
            <Th label="热度" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={`${r.thscode}-${i}`} className={rowCls}>
              <td className={cellCls}>
                <span className={cn("tnum inline-flex h-5 w-5 items-center justify-center rounded-md text-[11px] font-bold", i < 3 ? "bg-gold/15 text-gold" : "bg-white/5 text-mute")}>
                  {r.rank || i + 1}
                </span>
              </td>
              <td className={cn(cellCls, "text-left")}><StockCell q={r} /></td>
              {showRankTrend && (
                <td className={cn(cellCls, "text-center")}>
                  {r.rankTrend === "up" ? <ArrowUp size={13} className="mx-auto text-up" /> : r.rankTrend === "down" ? <ArrowDown size={13} className="mx-auto text-down" /> : <span className="text-faint">—</span>}
                </td>
              )}
              <td className={cn(cellCls, "tnum text-white/90")}>{fmtPrice(r.last)}</td>
              <td className={cellCls}><ChangeText value={r.changePct} /></td>
              <td className={cn(cellCls, "tnum text-gold")}>{r.heat}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------- 龙虎榜 ---------------- */

export function DragonTigerTable({ rows }: { rows: DragonTigerRow[] }) {
  if (!rows.length) return <Empty title="暂无龙虎榜数据" icon={Star} />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-line text-left">
            <Th label="名称 / 代码" align="left" />
            <Th label="涨跌幅" />
            <Th label="净买入" />
            <Th label="买入" />
            <Th label="卖出" />
            <Th label="成交额" />
            <Th label="上榜原因" />
            <Th label="天数" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={`${r.thscode}-${i}`} className={rowCls}>
              <td className={cn(cellCls, "text-left")}><StockCell q={r} /></td>
              <td className={cellCls}><ChangeText value={r.changePct} /></td>
              <td className={cn(cellCls, "tnum", r.netBuy >= 0 ? "text-up" : "text-down")}>{fmtMoney(r.netBuy)}</td>
              <td className={cn(cellCls, "tnum text-mute")}>{fmtMoney(r.buy)}</td>
              <td className={cn(cellCls, "tnum text-mute")}>{fmtMoney(r.sell)}</td>
              <td className={cn(cellCls, "tnum text-mute")}>{fmtMoney(r.amount)}</td>
              <td className={cn(cellCls, "text-mute")}>{r.limitReason || "--"}</td>
              <td className={cn(cellCls, "tnum text-mute")}>{r.rangeDays === 3 ? "3日榜" : "当日榜"}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------- 快讯 ---------------- */

export function NewsList({ items, showTag = true, dense = false }: { items: NewsItem[]; showTag?: boolean; dense?: boolean }) {
  if (!items.length) return <Empty title="暂无资讯" icon={Star} />;
  return (
    <div className={cn("flex flex-col", dense ? "gap-2.5" : "gap-3.5")}>
      {items.map((n) => (
        <div key={n.id} className="group relative pl-4">
          <span className="absolute left-0 top-1.5 h-1.5 w-1.5 rounded-full bg-accent/60 transition-colors group-hover:bg-accent" />
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0 flex-1">
              <div className="text-[13px] leading-snug text-white/85 transition-colors group-hover:text-white">{n.title}</div>
              {!dense && n.summary && <div className="mt-1 line-clamp-2 text-[11.5px] leading-relaxed text-mute">{n.summary}</div>}
              <div className="mt-1 flex items-center gap-2 text-[10.5px] text-faint">
                {showTag && <Badge tone="accent" className="text-[9.5px]">{n.tag}</Badge>}
                <span>{n.source}</span>
                <span>·</span>
                <span>{n.time ? fmtDateTime(n.time).slice(5) : "时间未知"}</span>
              </div>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ---------------- 基金 ---------------- */

export function FundCard({ fund, onClick }: { fund: FundProfile; onClick?: () => void }) {
  return (
    <button onClick={onClick} className="card group flex w-full flex-col gap-2 p-4 text-left transition-all hover:-translate-y-0.5 hover:border-accent/30">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="truncate text-[13.5px] font-semibold text-white/90 group-hover:text-accent">{fund.name}</div>
          <div className="tnum mt-0.5 text-[10.5px] text-faint">{fund.thscode}</div>
        </div>
        <Badge tone="violet">{fund.fundType}</Badge>
      </div>
      <div className="grid grid-cols-2 gap-2 text-[11px]">
        <div><div className="text-faint">成立日期</div><div className="tnum text-mute">{fund.establishDate}</div></div>
        <div><div className="text-faint">风险等级</div><div className="text-mute">{fund.riskLevel}</div></div>
        <div><div className="text-faint">管理人</div><div className="truncate text-mute">{fund.manager}</div></div>
        <div><div className="text-faint">托管人</div><div className="truncate text-mute">{fund.custodian}</div></div>
      </div>
    </button>
  );
}

export function OfferingTable({ rows }: { rows: OfferingRow[] }) {
  if (!rows.length) return <Empty title="暂无募集信息" icon={Star} />;
  return (
    <div className="overflow-x-auto">
      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-line text-left">
            <Th label="基金名称" align="left" />
            <Th label="代码" />
            <Th label="类型" />
            <Th label="募集目标" />
            <Th label="起始" />
            <Th label="截止" />
            <Th label="管理人" />
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i} className={rowCls}>
              <td className={cn(cellCls, "text-left font-medium text-white/85")}>{r.name}</td>
              <td className={cn(cellCls, "tnum text-mute")}>{r.ticker}</td>
              <td className={cellCls}><Badge tone="violet">{r.fundType}</Badge></td>
              <td className={cn(cellCls, "tnum text-mute")}>{r.raiseTarget}</td>
              <td className={cn(cellCls, "tnum text-mute")}>{r.startDate}</td>
              <td className={cn(cellCls, "tnum text-mute")}>{r.endDate}</td>
              <td className={cn(cellCls, "text-mute")}>{r.manager}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ---------------- 通用键值表 ---------------- */

export function KVTable({ data, exclude = [] }: { data: Record<string, unknown>; exclude?: string[] }) {
  const entries = Object.entries(data).filter(([k, v]) => !exclude.includes(k) && v !== null && v !== undefined && typeof v !== "object");
  if (!entries.length) return <Empty title="暂无字段" />;
  return (
    <div className="grid grid-cols-1 gap-x-6 sm:grid-cols-2 lg:grid-cols-3">
      {entries.map(([k, v]) => (
        <div key={k} className="flex items-center justify-between border-b border-line/50 py-2 text-[12px]">
          <span className="font-mono text-[11px] text-faint">{k}</span>
          <span className="tnum text-right text-white/85">{typeof v === "number" ? fmtNum(v, 4) : String(v)}</span>
        </div>
      ))}
    </div>
  );
}

export function VolumeText({ value }: { value: number }) {
  return <span className="tnum">{fmtVolume(value)}</span>;
}

export { type LucideIcon };
