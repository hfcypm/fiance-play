"use client";
import { PieChart, TrendingUp, BarChart3 } from "lucide-react";
import { Card, SectionHeader, ProgressBar, LiveGate } from "@/components/ui";
import { LineChart, Donut } from "@/components/charts";
import { useFundAlloc, useFundIndustry, useFundAllocHistory } from "../queries";

export function AllocationPanel({ code }: { code: string }) {
  const alloc = useFundAlloc(code);
  const allocHist = useFundAllocHistory(code);
  const industry = useFundIndustry(code);
  return (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card className="p-5">
              <SectionHeader title="最新资产配置比例" icon={PieChart} />
              <LiveGate state={alloc} emptyCheck={(d) => !d.length} height={160}>
                {(items) => <Donut centerValue={`${items.reduce((a, b) => a + b.value, 0).toFixed(0)}%`} centerLabel="合计占比" items={items.map((a) => ({ name: `${a.name} ${a.value.toFixed(2)}%`, value: a.value }))} />}
              </LiveGate>
            </Card>
            <Card className="p-5">
              <SectionHeader title="行业配置（最新报告期）" icon={BarChart3} />
              <LiveGate state={industry} emptyCheck={(d) => !d.length} height={160}>
                {(items) => (
                  <div className="space-y-2">
                    {items.slice(0, 10).map((it) => (
                      <div key={it.name} className="flex items-center gap-3 text-[12px]"><span className="w-24 shrink-0 truncate text-mute">{it.name}</span><ProgressBar value={it.value} max={Math.max(...items.map((x) => x.value), 1)} className="flex-1" /><span className="tnum w-12 text-right text-white/85">{it.value.toFixed(2)}%</span></div>
                    ))}
                  </div>
                )}
              </LiveGate>
            </Card>
          </div>
          <Card className="p-5">
            <SectionHeader title="资产配置历史趋势（多报告期）" icon={TrendingUp} />
            <LiveGate state={allocHist} emptyCheck={(d) => !d.length} height={180}>
              {(rows) => <LineChart series={[{ name: "股票%", color: "#22d3ee", data: rows.map((r) => ({ time: r.time, value: r.stock })) }, { name: "债券%", color: "#f5a623", data: rows.map((r) => ({ time: r.time, value: r.bond })) }, { name: "现金存款%", color: "#818cf8", data: rows.map((r) => ({ time: r.time, value: r.deposit })) }]} height={240} yFmt={(v) => `${v.toFixed(1)}%`} />}
            </LiveGate>
          </Card>
        </div>
  );
}
