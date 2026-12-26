import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  async rewrites() {
    // 浏览器直连同花顺 API 的备用通道（服务端代理，避免 CORS）
    return [
      {
        source: "/upstream/:path*",
        destination: "https://fuyao.aicubes.cn/:path*",
      },
    ];
  },
};

export default nextConfig;
