import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  // 允许局域网 IP 访问开发服务器（否则 Next 16 会拦截 dev 资源导致页面不水合、数据不加载）
  allowedDevOrigins: ["192.168.1.5", "localhost", "127.0.0.1"],
};

export default nextConfig;
