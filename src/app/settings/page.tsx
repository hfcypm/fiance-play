"use client";

import React from "react";
import { Settings, KeyRound, ShieldCheck, Eye, EyeOff, Save, Check, Info, Globe, RefreshCw } from "lucide-react";
import { cn } from "@/lib/cn";
import { Card, PageHeader, SectionHeader, SourceBadge, Badge } from "@/components/ui";
import { CLIENT_KEY_STORAGE, API_BASE } from "@/lib/config";

export default function SettingsPage() {
  const [key, setKey] = React.useState("");
  const [show, setShow] = React.useState(false);
  const [saved, setSaved] = React.useState(false);
  const [base, setBase] = React.useState(API_BASE);

  React.useEffect(() => {
    try {
      const saved = window.localStorage.getItem(CLIENT_KEY_STORAGE);
      if (saved) setKey(saved);
    } catch {
      /* ignore */
    }
  }, []);

  const save = () => {
    try {
      if (key.trim()) window.localStorage.setItem(CLIENT_KEY_STORAGE, key.trim());
      else window.localStorage.removeItem(CLIENT_KEY_STORAGE);
    } catch {
      /* ignore */
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 1500);
  };

  const clear = () => {
    try {
      window.localStorage.removeItem(CLIENT_KEY_STORAGE);
    } catch {
      /* ignore */
    }
    setKey("");
  };

  return (
    <div className="animate-fade-up space-y-5">
      <PageHeader
        breadcrumb={[{ label: "设置" }]}
        title="设置"
        subtitle="数据源认证、上游服务与界面选项"
      />

      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        <Card className="p-5">
          <SectionHeader title="API 认证" subtitle="X-api-key 认证 · 服务端注入" icon={KeyRound} />
          <label className="text-[11px] text-faint">同花顺 API Key（优先使用客户端键；否则回退到服务端环境变量）</label>
          <div className="mt-2 flex gap-2">
            <div className="relative flex-1">
              <input
                type={show ? "text" : "password"}
                value={key}
                onChange={(e) => setKey(e.target.value)}
                placeholder="sk-fuyao-..."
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
            <RefreshCw size={11} /> 清除本地键
          </button>
          <div className="mt-4 flex items-start gap-2 rounded-xl border border-gold/20 bg-gold/5 px-3.5 py-3 text-[11px] leading-relaxed text-gold">
            <Info size={13} className="mt-0.5 shrink-0" />
            本地键仅保存在当前浏览器 localStorage，经本地服务端代理转发；它不会写入仓库或客户端产物。
          </div>
        </Card>

        <Card className="p-5">
          <SectionHeader title="数据来源" subtitle="上游服务的 base URL" icon={Globe} />
          <label className="text-[11px] text-faint">上游地址（与 .env.local 的 HITHINK_FINANCE_BASE_URL 一致）</label>
          <input
            type="text"
            value={base}
            onChange={(e) => setBase(e.target.value)}
            className="mt-2 w-full rounded-xl border border-line bg-ink-900/70 px-3.5 py-2.5 font-mono text-[12px] text-white placeholder:text-faint focus:border-accent/40 focus:outline-none"
          />
          <div className="mt-4 space-y-2 text-[11.5px]">
            <div className="flex items-center justify-between"><span className="text-faint">服务端注入的密钥</span><Badge tone="down">已配置</Badge></div>
            <div className="flex items-center justify-between"><span className="text-faint">本地键</span><Badge tone={key ? "accent" : "neutral"}>{key ? "已录入" : "未录入"}</Badge></div>
            <div className="flex items-center justify-between"><span className="text-faint">最大请求超时</span><span className="tnum text-white/85">20 s</span></div>
            <div className="flex items-center justify-between"><span className="text-faint">请求路径</span><span className="tnum text-white/85">/proxy/&lt;path&gt;</span></div>
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <SectionHeader title="隐私与安全" icon={ShieldCheck} />
        <ul className="space-y-2 text-[12px] leading-relaxed text-mute">
          <li>· 密钥写入 <code className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10.5px] text-accent">.env.local</code>，已被 <code className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10.5px] text-accent">.gitignore</code> 忽略，不会提交到仓库。</li>
          <li>· 本地键保存在浏览器 localStorage（键名 <code className="rounded bg-white/5 px-1.5 py-0.5 font-mono text-[10.5px] text-accent">hithink_api_key</code>），不随页面产物分发。</li>
          <li>· 浏览器侧的所有 API 请求都由 Next.js 服务端代理转发，浏览器直连上游是黑名单。</li>
          <li>· 生产部署请使用 <strong className="text-white/85">HITHINK_FINANCE_API_KEY</strong> 环境变量；不要把密钥写入代码、仓库或文档。</li>
        </ul>
      </Card>

      <div className="pb-4 text-center text-[10.5px] text-faint">数据来源：同花顺金融数据服务 · 本站仅供研究参考</div>
    </div>
  );
}
