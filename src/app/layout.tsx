import type { Metadata, Viewport } from "next";
import "./globals.css";
import { QueryProvider } from "@/core/query/Provider";
import { AppShell } from "@/components/shell";

export const metadata: Metadata = {
  title: {
    default: "金融终端 · Finance Terminal",
    template: "%s · 金融终端",
  },
  description:
    "专业级行情终端：A 股、指数与板块、公募基金、期货、期权、港股新股、资讯事件与特色数据全覆盖。",
  keywords: ["金融数据", "A股", "行情", "基金", "期货", "期权", "龙虎榜", "涨停"],
};

export const viewport: Viewport = {
  themeColor: "#04060b",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{if(localStorage.getItem("terminal_theme")==="light"){document.documentElement.dataset.theme="light";document.documentElement.style.colorScheme="light";}var f=localStorage.getItem("terminal_font_size");if(f==="sm"||f==="md"||f==="lg"||f==="xl"){document.documentElement.dataset.font=f;}}catch(e){}})();`,
          }}
        />
      </head>
      <body>
        <QueryProvider><AppShell>{children}</AppShell></QueryProvider>
      </body>
    </html>
  );
}
