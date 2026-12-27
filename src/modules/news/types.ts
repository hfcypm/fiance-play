export interface NewsItem {
  id: string;
  title: string;
  summary: string;
  source: string;
  time: number | null;
  tag: string;
  url?: string;
  isFlash: boolean;
  seq?: string;
  createTimeMs?: number;
  tags?: string[];
}

export interface NoticeRow {
  seq: string;
  title: string;
  date: string;
  time: string;
  type: string;
  url: string;
}

export interface TopicRow {
  id: string;
  title: string;
  summary: string;
  source: string;
  time: number | null;
  heat: number;
  url: string;
}

export interface AnomalyItem {
  thscode: string;
  name: string;
  tagName: string;
  analysis: string;
  time: string;
  keywords?: string[];
  linkUrl?: string;
  domain?: string;
}

export interface EventRow {
  id: string;
  name: string;
  summary: string;
  time: string;
  grading: string;
  url: string;
  industries: string[];
  concepts: string[];
}

export interface Article {
  title: string;
  author: string;
  summary: string;
  content: string;
  source: string;
  publishTime: number;
  isFlash: boolean;
}

export interface NoticeDetail {
  seq: string;
  title: string;
  reportPeriod: string;
  items: { title: string; content: string }[];
  interpretation: string;
}
