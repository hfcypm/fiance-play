"use client";
import React from "react";
import { FileText, BarChart3 } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtMoney } from "@/lib/format";
import { Card, SectionHeader, SourceBadge, LiveGate } from "@/components/ui";
import { useFinIndicators, useStatements, useStatementsBatch, latestReportPeriod, reportOptions } from "@/lib/queries";
type StmtKind = "income-statements" | "balance-sheets" | "cash-flow-statements";

export function FinancialPanel({ code }: { code: string }) {
  const [report, setReport] = React.useState(() => latestReportPeriod());
  const [stmtKind, setStmtKind] = React.useState<StmtKind>("income-statements");
  const indicators = useFinIndicators(code, report);
  const statements = useStatements(code, stmtKind);
  const [batchInput, setBatchInput] = React.useState(code);
  const [batchCodes, setBatchCodes] = React.useState<string[]>([code]);
  const [batchKind, setBatchKind] = React.useState<StmtKind>("income-statements");
  const [batchPeriod, setBatchPeriod] = React.useState<"annual" | "quarterly">("annual");
  const [batchLimit, setBatchLimit] = React.useState(4);
  const batch = useStatementsBatch(batchCodes, batchKind, batchPeriod, batchLimit);
  const applyBatch = () => {
    const list = Array.from(new Set(batchInput.toUpperCase().split(/[,\s]+/).map((x) => x.trim()).filter(Boolean))).slice(0, 10);
    if (list.length) setBatchCodes(list);
  };
  return (
        <div className="space-y-4">
          <Card className="p-5">
            <SectionHeader
              title={`财务指标（${reportOptions(8).find((o) => o.value === report)?.label ?? report}）`}
              subtitle="报告期格式 yyyy-1 ~ yyyy-4"
              icon={BarChart3}
              extra={
                <div className="flex items-center gap-2">
                  <select value={report} onChange={(e) => setReport(e.target.value)} className="rounded-lg border border-line bg-ink-900 px-2.5 py-1.5 text-[12px] text-white">
                    {reportOptions(8).map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
                  </select>
                  <SourceBadge status={indicators.status} error={indicators.error} updatedAt={indicators.updatedAt} onRefresh={indicators.refresh} loading={indicators.loading} />
                </div>
              }
            />
            <LiveGate state={indicators} emptyCheck={(d) => !d.length} height={140}>
              {(list) => (
                <div className="grid grid-cols-2 gap-2.5 md:grid-cols-3 lg:grid-cols-4">
                  {list.map((f, i) => (
                    <div key={`${f.name}-${i}`} className="rounded-lg border border-line bg-white/[0.02] px-3 py-2.5">
                      <div className="truncate text-[10.5px] text-faint" title={f.name}>{f.name}</div>
                      <div className="tnum mt-0.5 text-[15px] font-medium text-white/90">
                        {f.value == null ? "--" : f.unit === "%" ? `${f.value.toFixed(2)}%` : f.unit === "倍/次" ? `${f.value.toFixed(3)} ${f.unit}` : fmtMoney(f.value)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </LiveGate>
          </Card>
          <Card className="p-5">
            <SectionHeader
              title="三大财务报表（季度）"
              subtitle="最近 8 期"
              icon={FileText}
              extra={<SourceBadge status={statements.status} error={statements.error} updatedAt={statements.updatedAt} onRefresh={statements.refresh} loading={statements.loading} />}
            />
            <div className="mb-3 flex gap-2">
              {([["income-statements", "利润表"], ["balance-sheets", "资产负债表"], ["cash-flow-statements", "现金流量表"]] as [StmtKind, string][]).map(([k, label]) => (
                <button key={k} onClick={() => setStmtKind(k)} className={cn("rounded-lg px-3 py-1.5 text-[12px] transition-colors", stmtKind === k ? "bg-accent/15 text-accent" : "bg-white/5 text-mute hover:text-white/85")}>{label}</button>
              ))}
            </div>
            <LiveGate state={statements} emptyCheck={(d) => !d.length} height={200}>
              {(rows) => {
                const cols = rows.slice(-4);
                const last = cols[cols.length - 1];
                return (
                  <div className="max-h-96 overflow-auto">
                    <table className="w-full border-collapse text-[12px]">
                      <thead>
                        <tr className="border-b border-line text-left text-faint">
                          <th className="py-2 pr-2 font-medium">项目</th>
                          {cols.map((s, i) => <th key={i} className="px-2 py-2 text-right font-medium">{s.fiscalYear} {s.fiscalPeriod}</th>)}
                        </tr>
                      </thead>
                      <tbody>
                        {last.items.map((item, j) => (
                          <tr key={j} className="border-b border-line/50">
                            <td className="py-2 pr-2 text-mute">{item.name}</td>
                            {cols.map((s, i) => {
                              const it = s.items.find((x) => x.name === item.name);
                              return <td key={i} className="tnum px-2 py-2 text-right text-white/85">{it?.value == null ? "--" : fmtMoney(it.value)}</td>;
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              }}
            </LiveGate>
          </Card>
          <Card className="p-5">
            <SectionHeader
              title="多股财务对比（批量报表）"
              subtitle="单次最多 10 只 A 股，共用报告期与取数模式；按各股最新一期并列对比"
              icon={BarChart3}
              extra={<SourceBadge status={batch.status} error={batch.error} updatedAt={batch.updatedAt} onRefresh={batch.refresh} loading={batch.loading} />}
            />
            <div className="mb-3 flex flex-wrap items-center gap-2">
              <input
                value={batchInput}
                onChange={(e) => setBatchInput(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") applyBatch(); }}
                placeholder="代码逗号分隔，如 600519.SH,000858.SZ"
                className="w-72 rounded-lg border border-line bg-ink-900 px-2.5 py-1.5 font-mono text-[12px] text-white placeholder:text-faint"
              />
              <button onClick={applyBatch} className="rounded-lg border border-accent/30 bg-accent/10 px-3 py-1.5 text-[12px] text-accent">查询对比</button>
              <div className="flex gap-2">
                {([["income-statements", "利润表"], ["balance-sheets", "资产负债表"], ["cash-flow-statements", "现金流量表"]] as [StmtKind, string][]).map(([k, label]) => (
                  <button key={k} onClick={() => setBatchKind(k)} className={cn("rounded-lg px-3 py-1.5 text-[12px] transition-colors", batchKind === k ? "bg-accent/15 text-accent" : "bg-white/5 text-mute hover:text-white/85")}>{label}</button>
                ))}
              </div>
              <select value={batchPeriod} onChange={(e) => setBatchPeriod(e.target.value as "annual" | "quarterly")} className="rounded-lg border border-line bg-ink-900 px-2 py-1.5 text-[12px] text-white">
                <option value="annual">年报</option>
                <option value="quarterly">季报</option>
              </select>
              <select value={batchLimit} onChange={(e) => setBatchLimit(Number(e.target.value))} className="rounded-lg border border-line bg-ink-900 px-2 py-1.5 text-[12px] text-white">
                {[2, 4, 8].map((n) => <option key={n} value={n}>近 {n} 期</option>)}
              </select>
            </div>
            <LiveGate state={batch} emptyCheck={(groups) => groups.every((g) => !g.rows.length)} emptyTitle="所选标的暂无该报表数据" height={160}>
              {(groups) => {
                const cols = groups.map((g) => ({ thscode: g.thscode, row: g.rows[g.rows.length - 1] }));
                const names = Array.from(new Set(cols.flatMap((c) => c.row?.items.map((it) => it.name) ?? [])));
                return (
                  <div className="max-h-96 overflow-auto">
                    <table className="w-full border-collapse text-[12px]">
                      <thead>
                        <tr className="border-b border-line text-left text-faint">
                          <th className="py-2 pr-2 font-medium">项目</th>
                          {cols.map((c) => (
                            <th key={c.thscode} className="px-2 py-2 text-right font-medium">
                              <div className="tnum text-white/85">{c.thscode}</div>
                              <div className="text-[10px] font-normal text-faint">{c.row ? `${c.row.fiscalYear} ${c.row.fiscalPeriod}` : "无数据"}</div>
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {names.map((name) => (
                          <tr key={name} className="border-b border-line/50">
                            <td className="py-2 pr-2 text-mute">{name}</td>
                            {cols.map((c) => {
                              const it = c.row?.items.find((x) => x.name === name);
                              return <td key={c.thscode} className="tnum px-2 py-2 text-right text-white/85">{it?.value == null ? "--" : fmtMoney(it.value)}</td>;
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                );
              }}
            </LiveGate>
          </Card>
        </div>
  );
}
