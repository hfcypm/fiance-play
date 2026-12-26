// 服务端配置：API Key 只存在于服务端环境与 .env.local，绝不写入客户端产物
export const API_BASE = process.env.HITHINK_FINANCE_BASE_URL || "https://fuyao.aicubes.cn";
export const API_KEY = process.env.HITHINK_FINANCE_API_KEY || "";

export const CLIENT_KEY_STORAGE = "hithink_api_key";

export function hasServerKey(): boolean {
  return Boolean(API_KEY && API_KEY !== "your-api-key-here");
}
