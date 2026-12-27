"use client";
import { TrendingUp, Gauge } from "lucide-react";
import { cn } from "@/lib/cn";
import { Card, SectionHeader, Badge, ProgressBar, LiveGate } from "@/components/ui";
import type { LiveState } from "@/hooks/useLive";
import type { LimitStats } from "../types";

export function LimitPanel({ stats, poolDate }: { stats: LiveState<LimitStats>; poolDate: string }) {
  const s = stats.data;
  return (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-[1.4fr_1fr]">
          <Card className="p-5">
            <SectionHeader title={`涨停统计（${s.date || poolDate}）`} subtitle="当日涨停 / 炸板 / 触板与封板率" icon={TrendingUp} />
            <LiveGate state={stats} height={180}>
              {() => (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {[
                      { l: "涨停家数", v: s.limitUpCount, cls: "text-up" },
                      { l: "炸板家数", v: s.openCount, cls: "text-gold" },
                      { l: "触及涨停", v: s.touchedCount, cls: "text-accent" },
                      { l: "封板率", v: `${s.sealRate.toFixed(1)}%`, cls: "text-violet" },
                    ].map((x) => (
                      <div key={x.l} className="rounded-xl border border-line bg-white/[0.02] p-4">
                        <div className="text-[10.5px] text-faint">{x.l}</div>
                        <div className={cn("tnum mt-1 text-[22px] font-bold", x.cls)}>{x.v}</div>
                      </div>
                    ))}
                  </div>
                  <div className="mt-5 space-y-2.5">
                    <div className="text-[11.5px] text-mute">连板档位分布</div>
                    {s.levels.map((l) => (
                      <div key={l.level} className="flex items-center gap-3">
                        <span className="w-20 shrink-0 text-[11px] text-mute">{l.level}</span>
                        <ProgressBar value={l.count} max={Math.max(...s.levels.map((x) => x.count), 1)} tone={l.level === "首板" ? "accent" : "up"} className="flex-1" />
                        <span className="tnum w-8 shrink-0 text-right text-[11.5px] text-white/85">{l.count}</span>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </LiveGate>
          </Card>
          <Card className="p-5">
            <SectionHeader title="精确连板梯队" subtitle="各板数股票家数" icon={Gauge} />
            <LiveGate state={stats} emptyCheck={(d) => !d.exactBoards.length} height={160}>
              {(d) => (
                <div className="max-h-80 space-y-2 overflow-auto">
                  {d.exactBoards.map((b) => (
                    <div key={b.boards} className="flex items-center justify-between rounded-lg border border-line bg-white/[0.02] px-3.5 py-2.5">
                      <Badge tone={b.boards >= 4 ? "gold" : b.boards >= 3 ? "up" : "accent"}>{b.boards} 连板</Badge>
                      <span className="tnum text-[14px] font-semibold text-white/90">{b.count} 家</span>
                    </div>
                  ))}
                </div>
              )}
            </LiveGate>
          </Card>
        </div>
  );
}
