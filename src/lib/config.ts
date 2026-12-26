// 服务端配置：API Key 只存在于服务端环境与 .env.local，绝不写入客户端产物
export const API_BASE = process.env.FINANCE_API_BASE_URL || "";
export const API_KEY = process.env.FINANCE_API_KEY || "";

export const CLIENT_KEY_STORAGE = "finance_api_key";

export function hasServerKey(): boolean {
  return Boolean(API_KEY && API_KEY !== "your-api-key-here");
}
