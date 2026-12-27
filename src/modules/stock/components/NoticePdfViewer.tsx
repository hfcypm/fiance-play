"use client";

import React from "react";
import { AlertCircle, Loader2, RefreshCw } from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";

interface State {
  status: "loading" | "ready" | "error";
  count: number;
  progress: string;
  error: string;
}

/**
 * 公告原文 PDF 浏览器端渲染：
 * 通过同源代理获取 PDF 字节（上游无 CORS），再由 PDF.js 绘制到 canvas，
 * 避免受限嵌套预览环境下浏览器内置 PDF 插件无法加载的问题。
 */
export function NoticePdfViewer({ url }: { url: string }) {
  const [state, setState] = React.useState<State>({ status: "loading", count: 0, progress: "正在加载公告原文…", error: "" });
  const [attempt, setAttempt] = React.useState(0);
  const pdfRef = React.useRef<PDFDocumentProxy | null>(null);
  const canvasRefs = React.useRef<(HTMLCanvasElement | null)[]>([]);

  React.useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setState({ status: "loading", count: 0, progress: "正在加载公告原文…", error: "" });
      try {
        const res = await fetch(`/api/notice-pdf?url=${encodeURIComponent(url)}`, { cache: "no-store" });
        if (!res.ok) {
          const body = await res.json().catch(() => null);
          throw new Error(body?.message || `公告原文请求失败（${res.status}）`);
        }
        const data = new Uint8Array(await res.arrayBuffer());
        const pdfjs = await import("pdfjs-dist");
        pdfjs.GlobalWorkerOptions.workerSrc = "/pdfjs/pdf.worker.min.mjs";
        const pdf = await pdfjs.getDocument({
          data,
          cMapUrl: "/pdfjs/cmaps/",
          cMapPacked: true,
          standardFontDataUrl: "/pdfjs/standard_fonts/",
        }).promise;
        if (cancelled) { void pdf.destroy(); return; }
        pdfRef.current = pdf;
        canvasRefs.current = [];
        setState({ status: "ready", count: pdf.numPages, progress: `共 ${pdf.numPages} 页，正在渲染…`, error: "" });
      } catch (error) {
        if (cancelled) return;
        setState({
          status: "error",
          count: 0,
          progress: "",
          error: error instanceof Error ? error.message : "公告原文加载失败",
        });
      }
    };
    void load();
    return () => {
      cancelled = true;
      void pdfRef.current?.destroy();
      pdfRef.current = null;
    };
  }, [url, attempt]);

  React.useEffect(() => {
    if (state.status !== "ready" || !pdfRef.current) return;
    let cancelled = false;
    const renderPages = async () => {
      const pdf = pdfRef.current;
      if (!pdf) return;
      for (let n = 1; n <= pdf.numPages; n++) {
        if (cancelled) return;
        const canvas = canvasRefs.current[n - 1];
        if (!canvas) continue;
        const page = await pdf.getPage(n);
        if (cancelled) return;
        const base = page.getViewport({ scale: 1 });
        const width = Math.min(820, Math.max(320, canvas.parentElement?.clientWidth ?? 720));
        const dpr = Math.min(2, window.devicePixelRatio || 1);
        const viewport = page.getViewport({ scale: (width / base.width) * dpr });
        canvas.width = Math.floor(viewport.width);
        canvas.height = Math.floor(viewport.height);
        const ctx = canvas.getContext("2d");
        if (!ctx) continue;
        await page.render({ canvasContext: ctx, viewport }).promise;
        if (!cancelled) setState((s) => ({ ...s, progress: `共 ${pdf.numPages} 页，已渲染 ${n} 页` }));
      }
    };
    void renderPages();
    return () => { cancelled = true; };
  }, [state.status, state.count, attempt]);

  if (state.status === "error") {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-line/80 bg-white/[0.015] px-4 py-8 text-center">
        <AlertCircle size={20} className="text-mute" />
        <div className="text-[13px] font-medium text-white/85">公告原文暂未加载出来</div>
        <div className="max-w-md text-[11.5px] leading-relaxed text-faint">{state.error}</div>
        <button
          onClick={() => setAttempt((n) => n + 1)}
          className="mt-1 flex items-center gap-1 rounded-lg border border-line px-2.5 py-1 text-[11px] text-mute transition-colors hover:border-accent/40 hover:text-accent"
        >
          <RefreshCw size={11} /> 重试
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      <div className="text-[11px] text-faint">{state.progress}</div>
      <div className="max-h-[70vh] space-y-3 overflow-auto rounded-xl border border-line bg-ink-950/60 p-3">
        {state.status === "loading" ? (
          <div className="flex items-center justify-center gap-2.5 text-[12px] text-faint" style={{ minHeight: 360 }}>
            <Loader2 size={20} className="animate-spin text-accent/80" />
            <span>正在加载公告原文…</span>
          </div>
        ) : (
          Array.from({ length: state.count }, (_, i) => (
            <figure key={i} className="mx-auto max-w-[820px]">
              <canvas
                ref={(el) => { canvasRefs.current[i] = el; }}
                className="block w-full rounded-lg border border-line bg-white shadow-sm"
              />
              <figcaption className="tnum mt-1 text-center text-[10.5px] text-faint">第 {i + 1} / {state.count} 页</figcaption>
            </figure>
          ))
        )}
      </div>
    </div>
  );
}
