"use client";
import { Users } from "lucide-react";
import { fmtNum } from "@/lib/format";
import { Card, SectionHeader, ProgressBar, LiveGate } from "@/components/ui";
import { useFundHolders, useFundHolderStructure } from "../queries";

export function HoldersPanel({ code }: { code: string }) {
  const holders = useFundHolders(code);
  const holderStruct = useFundHolderStructure(code);
  const latestStruct = holderStruct.data[holderStruct.data.length - 1];
  return (
        <div className="space-y-4">
          <Card className="p-5">
            <SectionHeader title="持有人结构" subtitle={`报告期 ${latestStruct?.date ?? "--"}`} icon={Users} />
            <LiveGate state={holderStruct} emptyCheck={(d) => !d.length} height={100}>
              {(rows) => { const s = rows[rows.length - 1]; return (
                <div className="space-y-3">
                  <div className="grid grid-cols-2 gap-4">
                    <div><div className="mb-1 flex justify-between text-[12px]"><span className="text-mute">机构持有占比</span><span className="tnum text-accent">{s.instPct.toFixed(2)}%</span></div><ProgressBar value={s.instPct} tone="accent" /></div>
                    <div><div className="mb-1 flex justify-between text-[12px]"><span className="text-mute">个人持有占比</span><span className="tnum text-gold">{s.retailPct.toFixed(2)}%</span></div><ProgressBar value={s.retailPct} tone="gold" /></div>
                  </div>
                  <div className="text-[11.5px] text-mute">持有人户数 {fmtNum(s.holderCount, 0)} · 户均份额 {fmtNum(s.avgShare, 0)}</div>
                </div>
              ); }}
            </LiveGate>
          </Card>
          <Card className="p-5">
            <SectionHeader title="前十大持有人" icon={Users} />
            <LiveGate state={holders} emptyCheck={(d) => !d.length} height={120}>
              {(rows) => (
                <div className="space-y-2">
                  {rows.map((h, i) => (
                    <div key={i} className="flex items-center justify-between gap-3 rounded-xl border border-line bg-white/[0.02] px-4 py-3">
                      <div className="min-w-0"><div className="truncate text-[13px] text-white/85">{h.holderName || "持有人"}</div><div className="text-[10.5px] text-faint">{h.holderType} · {h.reportDate}</div></div>
                      <div className="shrink-0 text-right"><div className="tnum text-[13px] text-white/85">{h.weight.toFixed(2)}%</div><div className="tnum text-[10px] text-faint">{fmtNum(h.shares, 0)} 份</div></div>
                    </div>
                  ))}
                </div>
              )}
            </LiveGate>
          </Card>
        </div>
  );
}
