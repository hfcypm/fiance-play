"use client";
import { Activity } from "lucide-react";
import { fmtPrice, fmtTime } from "@/lib/format";
import { Card, SectionHeader, LiveGate } from "@/components/ui";
import { CandleChart, LineChart } from "@/components/charts";
import { useHighFrequencyHistorical, useHighFrequencyIntraday } from "@/lib/queries";

export function HighFrequencyPanel({ code }: { code: string }) {
  const highFreq = useHighFrequencyHistorical(code);
  const ticks = useHighFrequencyIntraday(code);
  return (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <Card className="p-5">
            <SectionHeader title="高频历史 K 线" subtitle="high-frequency/historical" icon={Activity} />
            <LiveGate state={highFreq} emptyCheck={(d) => !d.length} height={240}>
              {(candles) => <CandleChart candles={candles} height={300} showVolume={false} />}
            </LiveGate>
          </Card>
          <Card className="p-5">
            <SectionHeader title="高频分时" subtitle="high-frequency/intraday" icon={Activity} />
            <LiveGate state={ticks} emptyCheck={(d) => !d.length} height={240}>
              {(list) => (
                <LineChart
                  series={[{ name: "价格", color: "#22d3ee", data: list.map((t) => ({ time: t.time, value: t.price })), fill: true }]}
                  height={300}
                  yFmt={(v) => fmtPrice(v)}
                  xFmt={(t) => fmtTime(t)}
                />
              )}
            </LiveGate>
          </Card>
        </div>
  );
}
