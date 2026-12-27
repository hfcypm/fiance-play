"use client";

import React from "react";
import { Database, Download, Clock, Copy, Check, FileSpreadsheet, RefreshCw } from "lucide-react";
import { Card, PageHeader, SectionHeader, Badge } from "@/components/ui";
import { proxyGet } from "@/lib/client";
import { friendlyApiError } from "@/core/http/errors";

interface DumpDef {
  kind: string;
  title: string;
  subtitle: string;
  path: string;
  dumpId: string;
  window: string;
  columns: { name: string; desc: string }[];
}

const DUMPS: DumpDef[] = [
  {
    kind: "daily-k",
    title: "10 年全量日 K",
    subtitle: "全市场 A 股未复权日线，适合批量回测与离线分析",
    path: "/api/dump/market-dumps/daily-k/download-url",
    dumpId: "a_share_daily_k_1d_none_10y",
    window: "最近约 10 年全量",
    columns: [
      { name: "thscode", desc: "带交易所后缀的完整代码" },
      { name: "currency / interval / adjusted", desc: "CNY / 1d / none（未复权）" },
      { name: "date_ms", desc: "K 线日期（毫秒，Asia/Shanghai 零点）" },
      { name: "open/high/low/close_price", desc: "开高低收（原始货币）" },
      { name: "volume / turnover", desc: "成交量（股）/ 成交额" },
    ],
  },
  {
    kind: "daily-k-10d",
    title: "最近 10 交易日日 K",
    subtitle: "轻量增量窗口，适合每日收盘后更新",
    path: "/api/dump/market-dumps/daily-k-10d/download-url",
    dumpId: "a_share_daily_k_1d_none_10d",
    window: "最近 10 个交易日",
    columns: [
      { name: "thscode", desc: "带交易所后缀的完整代码" },
      { name: "currency / interval / adjusted", desc: "CNY / 1d / none（未复权）" },
      { name: "date_ms", desc: "K 线日期（毫秒，Asia/Shanghai 零点）" },
      { name: "open/high/low/close_price", desc: "开高低收（原始货币）" },
      { name: "volume / turnover", desc: "成交量（股）/ 成交额" },
    ],
  },
  {
    kind: "adjustment-factors",
    title: "复权因子全量",
    subtitle: "全历史除权除息事件流，用于自行计算前/后复权价格",
    path: "/api/dump/market-dumps/adjustment-factors/download-url",
    dumpId: "a_share_adjustment_factors_event_none_all",
    window: "全量事件",
    columns: [
      { name: "thscode / ticker", desc: "完整代码 / 展示代码" },
      { name: "ex_date_ms", desc: "除权除息日（毫秒）" },
      { name: "dividend_per_share", desc: "每股现金分红（税前）" },
      { name: "per_share_bonus / allotment_ratio / allotment_price", desc: "送股 / 配股比例与配股价" },
      { name: "currency", desc: "币种（CNY）" },
    ],
  },
];

interface LinkState {
  loading: boolean;
  error: string | null;
  result: { url: string; expiresIn: number | null; expiresAt: string | null } | null;
}

export default function DumpPage() {
  const [links, setLinks] = React.useState<Record<string, LinkState>>({});
  const [copied, setCopied] = React.useState<string | null>(null);

  const fetchLink = async (d: DumpDef) => {
    setLinks((prev) => ({ ...prev, [d.kind]: { loading: true, error: null, result: null } }));
    try {
      const res = await proxyGet(d.path);
      if (!res.ok) throw new Error(friendlyApiError(res.code, res.message));
      const data = res.data as { presigned_url?: unknown; expires_in_seconds?: unknown; presigned_url_expires_at?: unknown } | null;
      const url = typeof data?.presigned_url === "string" ? data.presigned_url : "";
      if (!url) throw new Error("接口未返回预签名下载链接");
      setLinks((prev) => ({
        ...prev,
        [d.kind]: {
          loading: false,
          error: null,
          result: {
            url,
            expiresIn: typeof data?.expires_in_seconds === "number" ? data.expires_in_seconds : null,
            expiresAt: typeof data?.presigned_url_expires_at === "string" ? data.presigned_url_expires_at : null,
          },
        },
      }));
    } catch (err) {
      setLinks((prev) => ({
        ...prev,
        [d.kind]: { loading: false, error: err instanceof Error ? err.message : "获取下载链接失败", result: null },
      }));
    }
  };

  const copy = async (kind: string, url: string) => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(kind);
      window.setTimeout(() => setCopied((v) => (v === kind ? null : v)), 1500);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "数据导出" }]}
        title="全市场数据导出"
        subtitle="A 股全市场 10 年日 K、最近 10 交易日日 K 与全历史复权因子 Parquet 文件 · 预签名链接按需获取"
        extra={<Badge tone="accent" className="gap-1.5"><Database size={12} /> Parquet 整库下载</Badge>}
      />

      <Card className="p-4">
        <div className="flex items-start gap-2.5 text-[12px] leading-relaxed text-mute">
          <Clock size={14} className="mt-0.5 shrink-0 text-gold" />
          <div>
            <span className="font-medium text-white/85">预签名链接有效期很短（通常约 5 分钟），不要持久化或缓存。</span>
            每次下载前请重新点击「获取下载链接」。Parquet 中的日期时间为毫秒级 Unix 时间戳，交易日期按 Asia/Shanghai 解释，A 股价格按 CNY 计价。
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-3">
        {DUMPS.map((d) => {
          const state = links[d.kind] ?? { loading: false, error: null, result: null };
          return (
            <Card key={d.kind} className="flex flex-col p-5">
              <SectionHeader title={d.title} subtitle={d.subtitle} icon={FileSpreadsheet} />
              <div className="mb-3 flex flex-wrap gap-2 text-[10.5px]">
                <span className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-mute">{d.dumpId}</span>
                <span className="rounded bg-accent/10 px-1.5 py-0.5 text-accent">{d.window}</span>
              </div>
              <div className="mb-4 overflow-hidden rounded-xl border border-line">
                <table className="w-full border-collapse text-[11px]">
                  <thead><tr className="border-b border-line bg-white/[0.02] text-left text-faint"><th className="px-2.5 py-1.5 font-medium">列</th><th className="px-2.5 py-1.5 font-medium">说明</th></tr></thead>
                  <tbody>
                    {d.columns.map((c) => (
                      <tr key={c.name} className="border-b border-line/50 last:border-0">
                        <td className="px-2.5 py-1.5 font-mono text-[10.5px] text-white/85">{c.name}</td>
                        <td className="px-2.5 py-1.5 text-mute">{c.desc}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-auto space-y-2.5">
                <div className="font-mono text-[10px] text-faint">GET {d.path}</div>
                <button
                  onClick={() => fetchLink(d)}
                  disabled={state.loading}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-accent to-accent-2 px-4 py-2.5 text-[13px] font-semibold text-ink-950 transition-all hover:shadow-glow disabled:opacity-50"
                >
                  {state.loading ? <RefreshCw size={14} className="animate-spin" /> : <Download size={14} />}
                  {state.loading ? "正在获取下载链接…" : "获取下载链接"}
                </button>
                {state.error && (
                  <div className="rounded-lg border border-gold/20 bg-gold/5 px-3 py-2 text-[11.5px] text-gold">{state.error}</div>
                )}
                {state.result && (
                  <div className="space-y-2 rounded-xl border border-line bg-white/[0.02] p-3">
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="flex items-center gap-1 text-down"><span className="h-1.5 w-1.5 rounded-full bg-down" /> 链接已生成</span>
                      <span className="tnum text-faint">
                        {state.result.expiresIn != null ? `${state.result.expiresIn} 秒内有效` : "短时有效"}
                        {state.result.expiresAt ? ` · 至 ${state.result.expiresAt.slice(11, 19)}` : ""}
                      </span>
                    </div>
                    <div className="flex gap-2">
                      <a
                        href={state.result.url}
                        target="_blank"
                        rel="noreferrer"
                        className="flex flex-1 items-center justify-center gap-1.5 rounded-lg bg-accent/15 px-3 py-2 text-[12px] font-medium text-accent transition-colors hover:bg-accent/25"
                      >
                        <Download size={12} /> 下载 Parquet
                      </a>
                      <button
                        onClick={() => copy(d.kind, state.result!.url)}
                        className="flex items-center gap-1 rounded-lg border border-line px-3 py-2 text-[12px] text-mute transition-colors hover:border-accent/40 hover:text-accent"
                      >
                        {copied === d.kind ? <Check size={12} /> : <Copy size={12} />} {copied === d.kind ? "已复制" : "复制链接"}
                      </button>
                    </div>
                    <div className="break-all font-mono text-[9.5px] leading-relaxed text-faint">{state.result.url.slice(0, 140)}…</div>
                  </div>
                )}
              </div>
            </Card>
          );
        })}
      </div>

      <Card className="p-5">
        <SectionHeader title="使用说明" icon={Database} />
        <div className="grid grid-cols-1 gap-3 text-[11.5px] leading-relaxed text-mute sm:grid-cols-3">
          <div className="rounded-xl border border-line bg-white/[0.02] p-3">
            <div className="font-medium text-white/85">1. 获取链接</div>
            <p className="mt-1">通过服务端代理调用对应 download-url 接口，拿到短时有效的 S3 预签名地址；链接本身不能作为长期数据地址。</p>
          </div>
          <div className="rounded-xl border border-line bg-white/[0.02] p-3">
            <div className="font-medium text-white/85">2. 下载与校验</div>
            <p className="mt-1">浏览器可直接下载 Parquet 文件（对象存储允许跨域读取）。日 K 主键为 (thscode, date_ms)，复权因子主键为 (thscode, ex_date_ms)。</p>
          </div>
          <div className="rounded-xl border border-line bg-white/[0.02] p-3">
            <div className="font-medium text-white/85">3. 复权计算</div>
            <p className="mt-1">日 K dump 为未复权价格（adjusted=none），需要前/后复权时请结合复权因子 dump 在本地计算，或使用单股历史 K 线接口。</p>
          </div>
        </div>
      </Card>

      <div className="pb-4 text-center text-[10.5px] text-faint">数据来源：金融数据服务实时接口 · 不构成投资建议</div>
    </div>
  );
}
