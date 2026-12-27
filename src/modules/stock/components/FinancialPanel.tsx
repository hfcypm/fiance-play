"use client";
import React from "react";
import { FileText, BarChart3 } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtMoney } from "@/lib/format";
import { Card, SectionHeader, SourceBadge, LiveGate } from "@/components/ui";
import { useFinIndicators, useStatements, latestReportPeriod, reportOptions } from "@/lib/queries";
type StmtKind = "income-statements" | "balance-sheets" | "cash-flow-statements";

export function FinancialPanel({ code }: { code: string }) {
  const [report, setReport] = React.useState(() => latestReportPeriod());
  const [stmtKind, setStmtKind] = React.useState<StmtKind>("income-statements");
  const indicators = useFinIndicators(code, report);
  const statements = useStatements(code, stmtKind);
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
        </div>
  );
}
