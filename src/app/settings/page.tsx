"use client";

import React from "react";
import { KeyRound, ShieldCheck, Eye, EyeOff, Save, Check, Info, Globe, RefreshCw, Activity, Sun, Moon, Palette, Type } from "lucide-react";
import { Card, PageHeader, SectionHeader, Badge } from "@/components/ui";
import { useQueryClient } from "@tanstack/react-query";
import { CLIENT_KEY_STORAGE } from "@/lib/config";
import { proxyGet } from "@/lib/client";
import { friendlyApiError } from "@/hooks/useLive";
import { useTheme } from "@/hooks/useTheme";
import { useFontSize, FONT_SIZE_OPTIONS } from "@/hooks/useFontSize";

type ConnState = { state: "idle" | "ok" | "fail"; ms: number | null; message: string };

export default function SettingsPage() {
  const cache = useQueryClient();
  const [key, setKey] = React.useState("");
  const [show, setShow] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [conn, setConn] = React.useState<ConnState>({ state: "idle", ms: null, message: "尚未测试" });
  const [checking, setChecking] = React.useState(false);
  const [hasLocalOverride, setHasLocalOverride] = React.useState(false);
  const { theme, setTheme } = useTheme();
  const { size: fontSize, setSize: setFontSize } = useFontSize();

  React.useEffect(() => {
    try {
      const savedKey = window.sessionStorage.getItem(CLIENT_KEY_STORAGE);
      if (savedKey) {
        setKey(savedKey);
        setHasLocalOverride(true);
      }
    } catch {
      /* ignore */
    }
  }, []);

  const check = React.useCallback(async () => {
    setChecking(true);
    setConn((prev) => ({ ...prev, state: "idle", message: "正在测试连通性…" }));
    const t0 = performance.now();
    try {
      const res = await proxyGet("/api/meta/tickers/search", { q: "平安", limit: 1 });
      const ms = Math.round(performance.now() - t0);
      if (res.ok) {
        setConn({ state: "ok", ms, message: `连接成功（code=0，${res.message || "success"}）` });
      } else {
        setConn({ state: "fail", ms, message: friendlyApiError(res.code, res.message) || `请求失败（HTTP ${res.status}）` });
      }
    } catch (e) {
      setConn({ state: "fail", ms: Math.round(performance.now() - t0), message: (e as Error).message || "网络请求异常" });
    } finally {
      setChecking(false);
    }
  }, []);

  React.useEffect(() => { check(); }, [check]);

  const save = () => {
    try {
      if (key.trim()) window.sessionStorage.setItem(CLIENT_KEY_STORAGE, key.trim());
      else window.sessionStorage.removeItem(CLIENT_KEY_STORAGE);
      setHasLocalOverride(Boolean(key.trim()));
    } catch {
      setConn({ state: "fail", ms: null, message: "浏览器不允许保存会话密钥" });
      return;
    }
    void cache.resetQueries();
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
    setTimeout(() => check(), 50);
  };

  const clear = () => {
    try {
      window.sessionStorage.removeItem(CLIENT_KEY_STORAGE);
    } catch {
      setConn({ state: "fail", ms: null, message: "浏览器未允许清除密钥" });
      return;
    }
    void cache.resetQueries();
    setKey("");
    setHasLocalOverride(false);
    setTimeout(() => check(), 50);
  };

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "设置" }]}
        title="设置"
        subtitle="数据源认证、上游服务与连通性状态"
        extra={
          <button
            onClick={check}
            disabled={checking}
            className="flex items-center gap-1.5 rounded-xl border border-accent/40 bg-accent/10 px-4 py-2 text-[12.5px] font-medium text-accent transition-colors hover:bg-accent/20 disabled:opacity-50"
          >
            <RefreshCw size={13} className={checking ? "animate-spin" : ""} /> {checking ? "测试中…" : "测试连接"}
          </button>
        }
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card className="p-5">
          <SectionHeader title="API 认证" subtitle="X-api-key 认证 · 服务端注入" icon={KeyRound} />
          <label className="text-[11px] text-faint">API Key（优先使用客户端键；否则回退到服务端环境变量）</label>
          <div className="mt-2 flex gap-2">
            <div className="relative flex-1">
              <input
                type={show ? "text" : "password"}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="请输入 API Key"
                className="w-full rounded-xl border border-line bg-ink-900/70 py-2.5 pl-3 pr-9 font-mono text-[12px] text-white placeholder:text-faint focus:border-accent/40 focus:outline-none"
              />
              <button onClick={() => setShow((v) => !v)} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-faint hover:text-white/85">
                {show ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
            <button onClick={save} className="flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-accent to-accent-2 px-4 py-2.5 text-[12.5px] font-semibold text-ink-950 transition-all hover:shadow-glow">
              {saved ? <Check size={14} /> : <Save size={14} />} {saved ? "已保存" : "保存"}
            </button>
          </div>
          <button onClick={clear} className="mt-2.5 flex items-center gap-1 text-[11px] text-mute hover:text-up">
            <RefreshCw size={11} /> 清除会话键
          </button>
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-gold/20 bg-gold/5 px-3.5 py-3 text-[11px] leading-relaxed text-gold">
            <Info size={13} className="mt-0.5 shrink-0" />
            本地键仅保存在当前标签页，关闭标签页后失效。旧版持久化密钥不再读取，请重新输入；可在浏览器中移除旧版保存的密钥。
          </div>
        </Card>

        <Card className="p-5">
          <SectionHeader title="数据来源与连接状态" subtitle="上游服务实测状态" icon={Globe} />
          <label className="text-[11px] text-faint">上游服务地址（由服务端 .env.local 的 FINANCE_API_BASE_URL 决定）</label>
          <input
            type="text"
            value="由服务端环境变量配置"
            readOnly
            className="mt-2 w-full cursor-not-allowed rounded-xl border border-line bg-ink-900/50 px-3.5 py-2.5 font-mono text-[12px] text-mute focus:outline-none"
          />
          <div className="mt-4 space-y-2.5 text-[11.5px]">
            <div className="flex items-center justify-between">
              <span className="text-faint">当前使用的密钥来源</span>
              <Badge tone={hasLocalOverride ? "accent" : "down"}>{hasLocalOverride ? "本地覆盖键" : "服务端环境变量"}</Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-faint">接口连通性实测</span>
              <Badge tone={conn.state === "ok" ? "down" : conn.state === "fail" ? "gold" : "neutral"}>
                {conn.state === "ok" ? "正常" : conn.state === "fail" ? "异常" : "检测中"}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-faint">往返延迟</span>
              <span className="tnum text-white/85">{conn.ms != null ? `${conn.ms} ms` : "--"}</span>
            </div>
            <div className="rounded-lg bg-white/[0.02] px-3 py-2 text-[11px] text-mute">{conn.message}</div>
            <div className="flex items-center justify-between"><span className="text-faint">最大请求超时（代理 / 客户端）</span><span className="tnum text-white/85">45 s / 50 s</span></div>
            <div className="flex items-center justify-between"><span className="text-faint">请求路径</span><span className="tnum text-white/85">/proxy/&lt;path&gt;</span></div>
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <SectionHeader title="外观主题" subtitle="深色 / 浅色模式，选择会保存在当前浏览器" icon={Palette} />
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setTheme("dark")}
            aria-pressed={theme === "dark"}
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left transition-colors ${
              theme === "dark"
                ? "border-accent/50 bg-accent/10 text-white"
                : "border-line bg-white/[0.02] text-mute hover:border-line-strong hover:text-white/90"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink-800 text-accent"><Moon size={15} /></span>
              <span>
                <span className="block text-[13px] font-medium">深色模式</span>
                <span className="block text-[11px] text-faint">原终端风格，适合盯盘</span>
              </span>
            </span>
            {theme === "dark" && <Badge tone="accent">当前</Badge>}
          </button>
          <button
            type="button"
            onClick={() => setTheme("light")}
            aria-pressed={theme === "light"}
            className={`flex items-center justify-between rounded-xl border px-4 py-3 text-left transition-colors ${
              theme === "light"
                ? "border-accent/50 bg-accent/10 text-white"
                : "border-line bg-white/[0.02] text-mute hover:border-line-strong hover:text-white/90"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink-800 text-gold"><Sun size={15} /></span>
              <span>
                <span className="block text-[13px] font-medium">浅色模式</span>
                <span className="block text-[11px] text-faint">白底高对比，适合日间阅读</span>
              </span>
            </span>
            {theme === "light" && <Badge tone="accent">当前</Badge>}
          </button>
        </div>
      </Card>

      <Card className="p-5">
        <SectionHeader title="界面字号" subtitle="调整全站文字大小，选择会保存在当前浏览器并实时生效" icon={Type} />
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {FONT_SIZE_OPTIONS.map((opt) => {
            const active = fontSize === opt.value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setFontSize(opt.value)}
                aria-pressed={active}
                className={`rounded-xl border px-3.5 py-3 text-left transition-colors ${
                  active
                    ? "border-accent/50 bg-accent/10 text-white"
                    : "border-line bg-white/[0.02] text-mute hover:border-line-strong hover:text-white/90"
                }`}
              >
                <span className="flex items-center justify-between">
                  <span className="text-[14px] font-medium">{opt.label}</span>
                  {active && <Badge tone="accent">当前</Badge>}
                </span>
                <span className="mt-1 block text-[11px] text-faint">{opt.scale} · {opt.desc}</span>
                <span className="mt-2 block truncate text-mute" style={{ fontSize: `${12 * opt.factor}px` }}>
                  Aa 行情 12.34%
                </span>
              </button>
            );
          })}
        </div>
        <p className="mt-3 text-[11.5px] leading-relaxed text-faint">
          字号会实时作用于所有页面（表格、卡片、弹窗、图表标题等），无需刷新；如紧凑区域出现换行挤压，可切回「标准」。
        </p>
      </Card>

      <Card className="p-5">
        <SectionHeader title="权限边界说明" icon={Activity} />
        <p className="text-[12px] leading-relaxed text-mute">
          接口目录历史记录：基准 Key 对官方 127 个端点中的 <strong className="text-white/85">114 个</strong>具备访问权限；其余 <strong className="text-gold">13 个</strong>接口（A 股资金流、筹码形态、ETF 净流入、期货基本面指标、高频行情、指数资金流、新上概念、事件库、成交额预测）在上游被标注为「AI 客户端专用数据」，实际权限以本次请求为准，未授权时返回 <code className="font-mono text-gold">code: 2004</code>。本站已在对应页面如实展示权限原因，不使用模拟数据替代。
        </p>
      </Card>

      <Card className="p-5">
        <SectionHeader title="隐私与安全" icon={ShieldCheck} />
        <ul className="space-y-2 text-[12px] leading-relaxed text-mute">
          <li>· 密钥写入 <code className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10.5px] text-accent">.env.local</code>，已被 <code className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10.5px] text-accent">.gitignore</code> 忽略，不会提交到仓库。</li>
          <li>· 覆盖键仅保存在当前标签页 sessionStorage（键名 <code className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10.5px] text-accent">finance_api_key</code>），不随页面产物分发。</li>
          <li>· 浏览器侧的所有 API 请求都由 Next.js 服务端代理转发，浏览器不直连上游。</li>
          <li>· 生产部署请使用 <strong className="text-white/85">FINANCE_API_KEY</strong> 环境变量；不要把密钥写入代码、仓库或文档。</li>
        </ul>
      </Card>

      <div className="pb-4 text-center text-[10.5px] text-faint">数据来源：金融数据服务 · 本站仅供研究参考</div>
    </div>
  );
}
