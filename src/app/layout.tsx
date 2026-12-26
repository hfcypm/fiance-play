import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AppShell } from "@/components/shell";

export const metadata: Metadata = {
  title: {
    default: "同花顺金融终端 · HiThink Finance Terminal",
    template: "%s · 同花顺金融终端",
  },
  description:
    "基于同花顺金融数据服务的专业级行情终端：A 股、指数与板块、公募基金、期货、期权、港股新股、资讯事件与特色数据全覆盖。",
  keywords: ["同花顺", "金融数据", "A股", "行情", "基金", "期货", "期权", "龙虎榜", "涨停"],
};

export const viewport: Viewport = {
  themeColor: "#04060b",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN">
      <body>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
