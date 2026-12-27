import type { NewsItem, NoticeRow, TopicRow, AnomalyItem, EventRow, Article, NoticeDetail } from "@/lib/types";
import { pick, rows, data, toMs, fmtDateSafe, fmtDateTimeSafe } from "@/core/http/fields";
import { num } from "@/lib/format";

export function normalizeNewsFlash(raw: any): NewsItem[] {
  const d = data(raw);
  return rows(d?.items ?? d).map((o: any, i: number): NewsItem => {
    const url = String(pick(o, ["encoded_url", "url", "pc_url", "jump_url"], ""));
    const hash = url ? url.split("/").pop()?.replace(/\.shtml$/i, "") ?? "" : "";
    const t = toMs(pick(o, ["create_time_ms", "publish_time_ms", "time", "timestamp"], 0)) || null;
    return {
      // 资讯详情接口 encoded_seq 需要 URL 末段哈希
      id: hash || String(pick(o, ["seq", "id"], `n${i}`)),
      seq: String(o.seq ?? ""),
      createTimeMs: t ?? undefined,
      title: String(pick(o, ["title", "headline"], "")),
      summary: String(pick(o, ["summary", "digest"], "")),
      source: String(pick(o, ["source", "media_name", "author"], "财经快讯")),
      time: t,
      tag: rows(o.tags).map((x: any) => String(typeof x === "string" ? x : x?.name ?? "")).filter(Boolean)[0] ?? String(pick(o, ["tag", "tag_name"], "快讯")),
      url: url || "#",
      isFlash: true,
    };
  });
}

export function normalizeStockTimeline(raw: any): NewsItem[] {
  return rows(data(raw)).map((o: any, i: number): NewsItem => ({
    id: String(o.id ?? `t${i}`),
    title: String(o.title ?? ""),
    summary: String(o.summary ?? ""),
    source: String(o.source ?? o.author ?? "市场资讯"),
    time: toMs(o.publish_time_ms) || null,
    tag: "个股资讯",
    url: String(o.jump_url ?? o.url ?? "#"),
    isFlash: false,
  }));
}

export function normalizeNotices(raw: any): NoticeRow[] {
  return rows(data(raw)).map((o: any): NoticeRow => ({
    seq: String(pick(o, ["seq", "id"], "")),
    title: String(o.title ?? ""),
    date: String(o.date ?? fmtDateSafe(o.time ?? o.publish_time_ms)),
    time: String(o.time ?? ""),
    type: String(o.type ?? o.note_type ?? "公告"),
    url: String(o.pc_url ?? "#"),
  }));
}

/** 去除月度解读 HTML 标签，保留段落换行（仅用于纯文本展示） */
function htmlToText(html: unknown): string {
  return String(html ?? "")
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?>|<\/(p|div|li|h[1-6]|tr|section)>/gi, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{2,}/g, "\n")
    .trim();
}

/** 月度公告解读（monthly_report_interpretation）：转为可读纯文本，避免直接展示 JSON */
function formatMonthlyInterpretation(v: any): string {
  if (typeof v === "string") return v.trim();
  if (!v || typeof v !== "object") return "";
  const parts: string[] = [];
  const summary = htmlToText(v.summary_html);
  if (summary) parts.push(summary);
  for (const f of rows(v.findings)) {
    const title = String(f.title ?? "").trim();
    const blocks = rows(f.blocks)
      .map((b: any) => {
        const sub = String(b.sub_title ?? "").trim();
        const content = htmlToText(b.content_html);
        return sub ? (content ? `${sub}：${content}` : sub) : content;
      })
      .filter(Boolean);
    if (title || blocks.length) parts.push([title, ...blocks].filter(Boolean).join("\n"));
  }
  return parts.join("\n\n");
}

/** 公告详情：上游仅财报类公告提供 summary 解读，其余类型 summary / report_period 为 null */
export function normalizeNoticeDetail(raw: any): NoticeDetail {
  const d = data(raw) ?? {};
  const summary = d.summary ?? {};
  return {
    seq: String(d.seq ?? ""),
    title: String(d.title ?? ""),
    reportPeriod: String(d.report_period ?? ""),
    items: rows(summary.items).map((x: any) => ({ title: String(x.title ?? ""), content: String(x.content ?? "") })),
    interpretation: formatMonthlyInterpretation(d.monthly_report_interpretation),
  };
}

export function normalizeTopics(raw: any): TopicRow[] {
  return rows(data(raw)).map((o: any, i: number): TopicRow => ({
    id: String(o.id ?? `t${i}`),
    title: String(o.title ?? ""),
    summary: String(pick(o, ["summary", "digest", "seo_key", "propagation_chain"], "") || ""),
    source: "深度专题",
    time: toMs(pick(o, ["publish_time_ms", "create_time_ms", "update_time_ms", "time", "source_created_at", "source_updated_at"], 0)) || null,
    heat: num(pick(o, ["heat", "important_flag"], 0), 0),
    url: String(o.url ?? o.pc_url ?? "#"),
  }));
}

/** 日期范围异动解读（news/anomaly/analysis） */
export function normalizeNewsAnomaly(raw: any): AnomalyItem[] {
  const d = data(raw);
  return rows(d?.items ?? d).map((o: any): AnomalyItem => ({
    thscode: "",
    name: Array.isArray(o.key_word_list) && o.key_word_list.length ? String(o.key_word_list[0]) : String(o.domain ?? "市场异动"),
    tagName: String(o.tag_name ?? o.tag_code ?? "异动"),
    analysis: String(o.analysis_content ?? ""),
    time: fmtDateTimeSafe(pick(o, ["last_anomaly_time", "first_publish_time", "create_time"], null)) || String(o.create_time ?? ""),
    keywords: Array.isArray(o.key_word_list) ? o.key_word_list.map(String) : [],
    linkUrl: o.link_url ? String(o.link_url) : undefined,
    domain: String(o.domain ?? ""),
  }));
}

export function normalizeAnomalyAnalysis(raw: any): AnomalyItem[] {
  return normalizeNewsAnomaly(raw);
}

export function normalizeAnomaly(raw: any): AnomalyItem[] {
  return normalizeNewsAnomaly(raw);
}

export function normalizeEvents(raw: any): EventRow[] {
  return rows(data(raw)).map((o: any): EventRow => ({
    id: String(o.event_id ?? o.id ?? ""),
    name: String(o.event_name ?? o.name ?? ""),
    summary: String(o.event_summary ?? o.summary ?? ""),
    time: String(o.standard_time ?? o.time ?? ""),
    grading: String(o.event_grading_score ?? o.grading ?? ""),
    url: String(o.url ?? "#"),
    industries: rows(o.related_industries).map((x: any) => String(pick(x, ["name"], x))),
    concepts: rows(o.related_concepts).map((x: any) => String(pick(x, ["name"], x))),
  }));
}

export function normalizeArticle(raw: any): Article {
  const d = data(raw) ?? {};
  return {
    title: String(d.title ?? ""),
    author: String(d.author ?? ""),
    summary: String(d.summary ?? ""),
    content: String(d.content ?? ""),
    source: String(d.source ?? "财经快讯"),
    publishTime: toMs(pick(d, ["publish_time_ms", "publish_time"], 0)),
    isFlash: Boolean(d.is_kuaixun),
  };
}

/* ---------------- 港股 / 日历 ---------------- */

/** 十进制序号字符串比较（避免超出安全整数精度） */
function compareSeq(a: string, b: string) {
  if (a.length !== b.length) return a.length - b.length;
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * 增量刷新游标：seq 与 create_time_ms 必须取自同一条最新已知记录，
 * 且 create_time_ms 必须能被 1000 整除（上游约束），否则不发起刷新。
 */
export function latestFlashCursor(items: NewsItem[]): { seq: string; createTimeMs: number } | null {
  let best: { seq: string; createTimeMs: number } | null = null;
  for (const item of items) {
    const seq = item.seq ?? "";
    const ct = item.createTimeMs;
    if (!seq || !/^\d+$/.test(seq) || !ct || ct <= 0 || ct % 1000 !== 0) continue;
    if (!best || ct > best.createTimeMs || (ct === best.createTimeMs && compareSeq(seq, best.seq) > 0)) {
      best = { seq, createTimeMs: ct };
    }
  }
  return best;
}

/** 合并快讯并去重（按 seq，缺省用 id），按时间倒序 */
export function mergeFlashItems(...groups: NewsItem[][]): NewsItem[] {
  const map = new Map<string, NewsItem>();
  for (const group of groups) for (const n of group) map.set(n.seq || n.id, n);
  return Array.from(map.values()).sort((a, b) => (b.time ?? 0) - (a.time ?? 0));
}
