"use client";
import React from "react";
import { CircleDollarSign, Gauge } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtMoney } from "@/lib/format";
import { Card, SectionHeader, SourceBadge, ProgressBar, LiveGate, Tabs } from "@/components/ui";
import { useFundDiagnostics, useFundFinTables } from "../queries";

export function FundFinancePanel({ code }: { code: string }) {
  const [diagYear, setDiagYear] = React.useState("1");
  const [finKind, setFinKind] = React.useState<"indicators" | "income" | "balance">("indicators");
  const diagnostics = useFundDiagnostics(code);
  const finTables = useFundFinTables(code, finKind);
  return (
        <div className="space-y-4">
          <Card className="p-5">
            <SectionHeader title="基金财务报表数据" icon={CircleDollarSign} extra={<Tabs size="sm" tabs={[{ key: "indicators", label: "主要财务指标" }, { key: "income", label: "利润表" }, { key: "balance", label: "资产负债表" }]} active={finKind} onChange={(k) => setFinKind(k as "indicators" | "income" | "balance")} />} />
            <LiveGate state={finTables} emptyCheck={(d) => !d.length} height={140}>
              {(rows) => {
                const cols = rows.slice(-4);
                const last = cols[cols.length - 1];
                return (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-[12px]">
                      <thead><tr className="border-b border-line text-left text-faint"><th className="py-2 pr-3">科目</th>{cols.map((c, i) => <th key={i} className="py-2 px-3 text-right">{c.report}</th>)}</tr></thead>
                      <tbody>{last.items.map((it) => <tr key={it.name} className="border-b border-line/50"><td className="py-2 pr-3 text-mute">{it.name}</td>{cols.map((c, i) => { const f = c.items.find((x) => x.name === it.name); return <td key={i} className="tnum px-3 py-2 text-right text-white/85">{f?.value != null ? (Math.abs(f.value) < 100 ? f.value.toFixed(4) : fmtMoney(f.value)) : "--"}</td>; })}</tr>)}</tbody>
                    </table>
                  </div>
                );
              }}
            </LiveGate>
          </Card>
          <Card className="p-5">
            <SectionHeader title="基金诊断评分" subtitle="不同持有年限维度的综合评分" icon={Gauge} extra={<SourceBadge status={diagnostics.status} error={diagnostics.error} updatedAt={diagnostics.updatedAt} onRefresh={diagnostics.refresh} loading={diagnostics.loading} />} />
            <LiveGate state={diagnostics} emptyCheck={(d) => !d.length} height={140}>
              {(rows) => {
                const active = rows.find((r) => r.year === diagYear) ?? rows[0];
                return (
                  <div>
                    <div className="mb-4 flex gap-2">{rows.map((r) => <button key={r.year} onClick={() => setDiagYear(r.year)} className={cn("rounded-lg px-3 py-1.5 text-[12px]", active.year === r.year ? "bg-accent/15 text-accent" : "bg-white/5 text-mute")}>{r.year === "1" ? "近1年视角" : r.year === "3" ? "近3年视角" : `${r.year} 年维度`}</button>)}</div>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                      {active.scores.map((s) => <div key={s.name} className="rounded-xl border border-line bg-white/[0.02] p-3.5"><div className="flex justify-between text-[12px]"><span className="text-mute">{s.name}</span><span className="tnum font-bold text-accent">{s.value.toFixed(1)}</span></div><ProgressBar value={s.value} max={10} className="mt-2" /></div>)}
                    </div>
                    {active.resilience.length > 0 && <div className="mt-4 flex flex-wrap gap-3">{active.resilience.map((r) => <div key={r.label} className="rounded-lg border border-line px-3 py-2 text-[12px] text-mute">{r.label}：最大回撤 <b className="text-down">{r.maxDown.toFixed(2)}</b> · 夏普 <b className="text-accent">{r.sharpe}</b></div>)}</div>}
                  </div>
                );
              }}
            </LiveGate>
          </Card>
        </div>
  );
}
