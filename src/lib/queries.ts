"use client";
// Compatibility facade; domain-specific hooks live with their own models.
export * from "@/domain/calendar";
export { useAsyncData, type Opts } from "@/hooks/useLive";
export * from "@/modules/market/queries";
export * from "@/modules/meta/queries";
export * from "@/modules/stock/queries";
export * from "@/modules/specials/queries";
export * from "@/modules/indices/queries";
export * from "@/modules/fund/queries";
export * from "@/modules/derivatives/queries";
export * from "@/modules/news/queries";
export * from "@/modules/ipo/queries";
