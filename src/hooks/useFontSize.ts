"use client";

import React from "react";

export type FontSize = "sm" | "md" | "lg" | "xl";

export const FONT_SIZE_STORAGE_KEY = "terminal_font_size";
const FONT_EVENT = "terminal-font-size-change";

export const FONT_SIZE_OPTIONS: { value: FontSize; label: string; desc: string; scale: string; factor: number }[] = [
  { value: "sm", label: "小", desc: "信息密度更高", scale: "90%", factor: 0.9 },
  { value: "md", label: "标准", desc: "默认字号", scale: "100%", factor: 1 },
  { value: "lg", label: "大", desc: "阅读更轻松", scale: "110%", factor: 1.1 },
  { value: "xl", label: "特大", desc: "远距离查看", scale: "120%", factor: 1.2 },
];

function readFontSize(): FontSize {
  if (typeof document === "undefined") return "md";
  const v = document.documentElement.dataset.font;
  return v === "sm" || v === "lg" || v === "xl" ? v : "md";
}

export function applyFontSize(size: FontSize) {
  if (typeof document === "undefined") return;
  document.documentElement.dataset.font = size;
}

export function useFontSize() {
  const [size, setSizeState] = React.useState<FontSize>("md");

  React.useEffect(() => {
    setSizeState(readFontSize());
    const sync = () => setSizeState(readFontSize());
    window.addEventListener(FONT_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(FONT_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const setSize = React.useCallback((next: FontSize) => {
    try {
      window.localStorage.setItem(FONT_SIZE_STORAGE_KEY, next);
    } catch {
      /* ignore */
    }
    applyFontSize(next);
    window.dispatchEvent(new Event(FONT_EVENT));
  }, []);

  return { size, setSize };
}
