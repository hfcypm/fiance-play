"use client";

import React from "react";
import { Database, Search, Copy, Check, ChevronRight, ChevronDown, ExternalLink, Server, ShieldCheck, KeyRound, Zap, Info } from "lucide-react";
import { cn } from "@/lib/cn";
import { Card, PageHeader, SectionHeader, Badge, Tabs } from "@/components/ui";
import { ENDPOINTS, DOMAINS, type EndpointInfo } from "@/lib/endpoints";
import { proxyGet } from "@/lib/client";

const ICONS: Record<string, React.ElementType> = {
  LineChart: Database,
  PieChart: Database,
  CandlestickChart: Database,
  BarChart3: Database,
  Search: Database,
  Newspaper: Database,
  Activity: Database,
  Rocket: Database,
  Database,
};

function EndpointRow({ ep, selected, onSelect }: { ep: EndpointInfo; selected: boolean; onSelect: () => void }) {
  return (
    <button
      onClick={onSelect}
      className={cn(
        "group flex w-full items-center gap-3 border-b border-line/50 px-4 py-3 text-left transition-colors hover:bg-white/[0.03]",
        selected && "bg-accent/[0.06]",
      )}
    >
      <span className={cn("h-1.5 w-1.5 shrink-0 rounded-full transition-colors", selected ? "bg-accent" : "bg-line-strong group-hover:bg-accent/50")} />
      <div className="min-w-0 flex-1">
        <div className="truncate text-[13px] text-white/85 group-hover:text-accent">{ep.title}</div>
        <div className="tnum mt-0.5 truncate font-mono text-[10.5px] text-faint">GET {ep.path}</div>
      </div>
      <ChevronRight size={14} className={cn("shrink-0 transition-transform", selected ? "rotate-90 text-accent" : "text-faint")} />
    </button>
  );
}

export default function ApiPage() {
  const [domain, setDomain] = React.useState<string>("all");
  const [q, setQ] = React.useState("");
  const [selected, setSelected] = React.useState<EndpointInfo>(ENDPOINTS[0]);
  const [params, setParams] = React.useState("");
  const [result, setResult] = React.useState<{ ok: boolean; status: number; message: string | null; body: string; ms: number } | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const needle = q.trim().toLowerCase();
  const filtered = ENDPOINTS.filter((e) => {
    if (domain !== "all" && e.domain !== domain) return false;
    return !needle || e.title.toLowerCase().includes(needle) || e.path.toLowerCase().includes(needle);
  });

  const groups = React.useMemo(() => {
    const m = new Map<string, EndpointInfo[]>();
    for (const e of filtered) {
      if (!m.has(e.domain)) m.set(e.domain, []);
      m.get(e.domain)!.push(e);
    }
    return Array.from(m.entries());
  }, [filtered]);

  const url = `/proxy${selected.path}`;

  const run = async () => {
    setLoading(true);
    const started = Date.now();
    try {
      let paramsObj: Record<string, string> = {};
      if (params.trim()) {
        for (const part of params.trim().split(/[&;]/)) {
          const [k, v] = part.split("=").map((s) => s.trim());
          if (k) paramsObj[k] = v ?? "";
        }
      }
      const res = await proxyGet(selected.path, paramsObj);
      setResult({ ok: res.ok, status: res.status, message: res.message, body: JSON.stringify(res.raw, null, 2), ms: Date.now() - started });
    } catch (e) {
      setResult({ ok: false, status: 0, message: String(e), body: String(e), ms: Date.now() - started });
    } finally {
      setLoading(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`curl -H "X-api-key: $KEY" "${url}"`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "API 浏览器" }]}
        title="同花顺 API 浏览器"
        subtitle="126 个 REST 端点，全部可由本地代理直连 · 认证由服务端注入，密钥不出服务端"
        extra={<Badge tone="down" className="gap-1.5"><ShieldCheck size={12} /> 服务端代理</Badge>}
      />

      {/* 概览条 */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 xl:grid-cols-8">
        {DOMAINS.map((d) => (
          <button
            key={d.key}
            onClick={() => setDomain(domain === d.key ? "all" : d.key)}
            className={cn(
              "rounded-xl border p-3 text-left transition-all",
              domain === d.key ? "border-accent/40 bg-accent/10" : "border-line bg-white/[0.02] hover:border-line-strong",
            )}
          >
            <div className="text-[11px] text-mute">{d.label}</div>
            <div className="tnum mt-0.5 text-[18px] font-bold text-white/90">{d.count}</div>
            <div className="mt-0.5 truncate text-[9.5px] text-faint">个端点</div>
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-[380px_1fr]">
        {/* 左侧目录 */}
        <Card className="overflow-hidden p-0">
          <div className="border-b border-line p-3.5">
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-faint" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="搜索端点 / 标题"
                className="w-full rounded-xl border border-line bg-ink-900/70 py-2 pl-8 pr-3 text-[12.5px] text-white placeholder:text-faint focus:border-accent/40 focus:outline-none"
              />
            </div>
            <div className="mt-2 flex flex-wrap gap-1.5">
              <button onClick={() => setDomain("all")} className={cn("rounded-md px-2 py-1 text-[10.5px] transition-colors", domain === "all" ? "bg-accent/15 text-accent" : "bg-white/5 text-mute hover:text-white/85")}>全部</button>
              {DOMAINS.map((d) => (
                <button key={d.key} onClick={() => setDomain(d.key)} className={cn("rounded-md px-2 py-1 text-[10.5px] transition-colors", domain === d.key ? "bg-accent/15 text-accent" : "bg-white/5 text-mute hover:text-white/85")}>{d.label}</button>
              ))}
            </div>
          </div>
          <div className="max-h-[640px] overflow-auto">
            {groups.map(([key, items]) => (
              <div key={key}>
                <div className="sticky top-0 z-10 flex items-center gap-2 border-b border-line/70 bg-ink-900/95 px-4 py-2 backdrop-blur">
                  <span className="text-[10.5px] font-semibold uppercase tracking-wider text-faint">{DOMAINS.find((d) => d.key === key)?.label ?? key}</span>
                  <span className="tnum text-[10px] text-faint">{items.length}</span>
                </div>
                {items.map((ep) => (
                  <EndpointRow key={ep.path} ep={ep} selected={selected?.path === ep.path} onSelect={() => setSelected(ep)} />
                ))}
              </div>
            ))}
          </div>
        </Card>

        {/* 右侧详情 */}
        <div className="space-y-4">
          <Card className="p-5">
            <SectionHeader
              title={selected.title}
              subtitle={DOMAINS.find((d) => d.key === selected.domain)?.description}
              icon={Database}
              extra={<span className="tnum text-[10px] text-faint">{selected.page}</span>}
            />
            <div className="rounded-xl border border-line bg-ink-950/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 font-mono text-[11.5px] text-accent">
                  <Badge tone="down" className="text-[9px]">GET</Badge>
                  {selected.path}
                </span>
                <button onClick={copy} className="flex items-center gap-1 rounded-md border border-line px-2 py-1 text-[10.5px] text-mute transition-colors hover:border-accent/40 hover:text-accent">
                  {copied ? <Check size={11} /> : <Copy size={11} />} {copied ? "已复制" : "复制"}
                </button>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
              <input
                value={params}
                onChange={(e) => setParams(e.target.value)}
                placeholder="查询参数，如 thscodes=600519.SH,300750.SZ"
                className="rounded-xl border border-line bg-ink-900/70 px-3.5 py-2.5 font-mono text-[12px] text-white placeholder:text-faint focus:border-accent/40 focus:outline-none"
              />
              <button
                onClick={run}
                disabled={loading}
                className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-accent to-accent-2 px-5 py-2.5 text-[13px] font-semibold text-ink-950 transition-all hover:shadow-glow disabled:opacity-50"
              >
                <Zap size={14} /> {loading ? "请求中…" : "发送请求"}
              </button>
            </div>
            <p className="mt-2 text-[10.5px] text-faint">直接走本地服务端代理，认证由服务端注入；请勿在 URL 中写入真实密钥。</p>
          </Card>

          <Card className="overflow-hidden p-0">
            <div className="flex items-center justify-between border-b border-line bg-ink-900/50 px-5 py-3">
              <span className="text-[12px] font-semibold text-white/85">响应</span>
              {result && (
                <span className={cn("tnum flex items-center gap-2 text-[11px]", result.ok ? "text-down" : "text-gold")}>
                  <span className={cn("h-1.5 w-1.5 rounded-full", result.ok ? "bg-down" : "bg-gold")} />
                  {result.ok ? `HTTP ${result.status} · 成功` : `HTTP ${result.status} · ${result.message ?? "失败"}`}
                  <span className="text-faint">· {result.ms} ms</span>
                </span>
              )}
            </div>
            {!result ? (
              <div className="flex h-[180px] flex-col items-center justify-center gap-2 text-center">
                <Server size={20} className="text-faint" />
                <div className="text-[12px] text-mute">选择左侧端点并发送请求</div>
                <div className="text-[10.5px] text-faint">默认使用服务端密钥（.env.local），也可在设置页注入</div>
              </div>
            ) : (
              <pre className="max-h-[420px] overflow-auto p-5 font-mono text-[11px] leading-relaxed text-accent/90">{result.body}</pre>
            )}
          </Card>

          <Card className="p-5">
            <SectionHeader title="认证与速率限制" icon={KeyRound} />
            <div className="grid grid-cols-1 gap-3 text-[11.5px] sm:grid-cols-2">
              <div className="rounded-xl border border-line bg-white/[0.02] p-3">
                <div className="text-faint">认证方式</div>
                <div className="mt-1 font-mono text-[11px] text-white/85">X-api-key（服务端注入）</div>
              </div>
              <div className="rounded-xl border border-line bg-white/[0.02] p-3">
                <div className="text-faint">成功标志</div>
                <div className="tnum mt-1 text-white/85">HTTP 200 且 body.code == 0</div>
              </div>
              <div className="rounded-xl border border-line bg-white/[0.02] p-3">
                <div className="text-faint">限流容错</div>
                <div className="mt-1 text-white/85">按指数退避，每日受限时自动停止</div>
              </div>
              <div className="rounded-xl border border-line bg-white/[0.02] p-3">
                <div className="text-faint">错误码</div>
                <div className="tnum mt-1 text-white/85">2001 未认证 · 2003 密钥无效</div>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-gold/20 bg-gold/5 px-3.5 py-2.5 text-[11px] text-gold">
              <Info size={13} className="shrink-0" />
              密钥只保存在服务端（.env.local），不会进入仓库或客户端产物。如需临时覆盖，请在「设置」页录入。
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}
