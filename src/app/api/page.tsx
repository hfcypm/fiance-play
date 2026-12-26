"use client";

import React from "react";
import { Database, Search, Copy, Check, ChevronRight, Server, ShieldCheck, KeyRound, Zap, Info, Sparkles } from "lucide-react";
import { cn } from "@/lib/cn";
import { Card, PageHeader, SectionHeader, Badge } from "@/components/ui";
import { ENDPOINTS, DOMAINS, type EndpointInfo } from "@/lib/endpoints";
import { proxyGet } from "@/lib/client";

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
        <div className="flex items-center gap-1.5">
          <span className="truncate text-[13px] text-white/85 group-hover:text-accent">{ep.title}</span>
          {ep.restricted && <span className="shrink-0 rounded bg-gold/10 px-1 py-px text-[9px] text-gold">AI专用</span>}
        </div>
        <div className="tnum mt-0.5 truncate font-mono text-[10.5px] text-faint">GET {ep.path}</div>
      </div>
      <ChevronRight size={14} className={cn("shrink-0 transition-transform", selected ? "rotate-90 text-accent" : "text-faint")} />
    </button>
  );
}

/** 解析查询串：按第一个 = 切分并逐项 decodeURIComponent，兼容 URL 编码 JSON 与值内等号 */
function parseParamString(input: string): Record<string, string> {
  const out: Record<string, string> = {};
  let s = input.trim();
  if (!s) return out;
  if (s.startsWith("http")) {
    const qi = s.indexOf("?");
    s = qi >= 0 ? s.slice(qi + 1) : "";
  } else if (s.startsWith("?")) {
    s = s.slice(1);
  }
  for (const part of s.split("&")) {
    if (!part) continue;
    const eq = part.indexOf("=");
    const rawK = eq >= 0 ? part.slice(0, eq) : part;
    const rawV = eq >= 0 ? part.slice(eq + 1) : "";
    try {
      out[decodeURIComponent(rawK)] = decodeURIComponent(rawV);
    } catch {
      out[rawK] = rawV;
    }
  }
  return out;
}

export default function ApiPage() {
  const [domain, setDomain] = React.useState<string>("all");
  const [q, setQ] = React.useState("");
  const [selected, setSelected] = React.useState<EndpointInfo>(ENDPOINTS[0]);
  const [params, setParams] = React.useState(ENDPOINTS[0]?.exampleQuery ?? "");
  const [result, setResult] = React.useState<{ ok: boolean; status: number; message: string | null; body: string; ms: number } | null>(null);
  const [loading, setLoading] = React.useState(false);
  const [copied, setCopied] = React.useState(false);

  const selectEp = (ep: EndpointInfo) => {
    setSelected(ep);
    setParams(ep.exampleQuery ?? "");
    setResult(null);
  };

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

  const run = async () => {
    setLoading(true);
    const started = Date.now();
    try {
      const paramsObj = parseParamString(params);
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
      await navigator.clipboard.writeText(`curl -H "X-api-key: $FINANCE_API_KEY" "${window.location.origin}/proxy${selected.path}${params.trim() ? `?${params.trim()}` : ""}"`);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  const totalCount = DOMAINS.reduce((sum, d) => sum + d.count, 0);
  const restrictedCount = ENDPOINTS.filter((e) => e.restricted).length;

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "API 浏览器" }]}
        title="API 浏览器"
        subtitle={`${totalCount} 个 REST 端点（已对照官方清单 100% 覆盖），选中自动填入示例参数 · 认证由服务端代理注入`}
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
                  <EndpointRow key={ep.path} ep={ep} selected={selected?.path === ep.path} onSelect={() => selectEp(ep)} />
                ))}
              </div>
            ))}
            {!filtered.length && <div className="py-10 text-center text-[12px] text-faint">未找到匹配端点</div>}
          </div>
        </Card>

        {/* 右侧详情 */}
        <div className="space-y-4">
          <Card className="p-5">
            <SectionHeader
              title={selected.title}
              subtitle={DOMAINS.find((d) => d.key === selected.domain)?.description}
              icon={Database}
              extra={
                <div className="flex items-center gap-2">
                  {selected.restricted && <Badge tone="gold">AI 客户端专用</Badge>}
                  <span className="tnum text-[10px] text-faint">{selected.page}</span>
                </div>
              }
            />
            <div className="rounded-xl border border-line bg-ink-950/70 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-2 font-mono text-[11.5px] text-accent">
                  <Badge tone="down" className="shrink-0 text-[9px]">GET</Badge>
                  <span className="truncate">{selected.path}</span>
                </span>
                <button onClick={copy} className="flex shrink-0 items-center gap-1 rounded-md border border-line px-2 py-1 text-[10.5px] text-mute transition-colors hover:border-accent/40 hover:text-accent">
                  {copied ? <Check size={11} /> : <Copy size={11} />} {copied ? "已复制" : "复制 cURL"}
                </button>
              </div>
            </div>
            {selected.restricted && (
              <div className="mt-3 rounded-xl border border-gold/20 bg-gold/5 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-gold">
                该端点标注为「上游 AI 客户端专用数据」。当前 API Key 直接调用预计返回 <code className="font-mono">code: 2004</code>，属上游权限范围限制，并非参数或程序错误。
              </div>
            )}
            <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-[1fr_auto]">
              <input
                value={params}
                onChange={(e) => setParams(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter" && !loading) run(); }}
                placeholder="查询参数，如 thscodes=600519.SH,300750.SZ"
                className="rounded-xl border border-line bg-ink-900/70 px-3.5 py-2.5 font-mono text-[12px] text-white placeholder:text-faint focus:border-accent/40 focus:outline-none"
              />
              <div className="flex gap-2">
                {selected.exampleQuery && (
                  <button
                    onClick={() => setParams(selected.exampleQuery ?? "")}
                    title="重新填入官方示例参数"
                    className="flex items-center gap-1.5 rounded-xl border border-line px-3.5 py-2.5 text-[12px] text-mute transition-colors hover:border-accent/40 hover:text-accent"
                  >
                    <Sparkles size={13} /> 示例
                  </button>
                )}
                <button
                  onClick={run}
                  disabled={loading}
                  className="flex items-center gap-2 rounded-xl bg-gradient-to-r from-accent to-accent-2 px-5 py-2.5 text-[13px] font-semibold text-ink-950 transition-all hover:shadow-glow disabled:opacity-50"
                >
                  <Zap size={14} /> {loading ? "努力加载中...." : "发送请求"}
                </button>
              </div>
            </div>
            <p className="mt-2 text-[10.5px] text-faint">切换左侧端点会自动填入该接口的官方示例参数；URL 编码的 JSON 参数会自动解码后再由代理重新编码发送。</p>
          </Card>

          <Card className="overflow-hidden p-0">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-ink-900/50 px-5 py-3">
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
                <div className="text-[12px] text-mute">示例参数已就绪，点击「发送请求」或按回车直接调用</div>
                <div className="text-[10.5px] text-faint">共 {totalCount} 个端点，其中 {restrictedCount} 个为 AI 客户端专用权限</div>
              </div>
            ) : (
              <pre className="max-h-[480px] overflow-auto p-5 font-mono text-[11px] leading-relaxed text-accent/90">{result.body}</pre>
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
                <div className="mt-1 text-white/85">触发 429 退避重试，避免并发突刺</div>
              </div>
              <div className="rounded-xl border border-line bg-white/[0.02] p-3">
                <div className="text-faint">常见错误码</div>
                <div className="tnum mt-1 text-white/85">2001 未认证 · 2004 权限受限 · 4001 限流</div>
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
