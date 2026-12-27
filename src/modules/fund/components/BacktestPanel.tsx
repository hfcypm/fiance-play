"use client";
import React from "react";
import { FlaskConical } from "lucide-react";
import { cn } from "@/lib/cn";
import { fmtPct } from "@/lib/format";
import { Card, SectionHeader, SourceBadge, Badge, LiveGate } from "@/components/ui";
import { LineChart } from "@/components/charts";
import { useFundBacktest, useFundBacktestIndicators, type BacktestParams } from "../queries";

export function BacktestPanel({ code, active }: { code: string; active: boolean }) {
  // 回测表单状态
  const [indCode, setIndCode] = React.useState("rsi_pct");
  const [buyOp, setBuyOp] = React.useState(">");
  const [buyVal, setBuyVal] = React.useState("0.5");
  const [sellOp, setSellOp] = React.useState("<");
  const [sellVal, setSellVal] = React.useState("0.3");
  const [freq, setFreq] = React.useState("WEEKLY");
  const [maxTimes, setMaxTimes] = React.useState(5);
  const [perAmount, setPerAmount] = React.useState(100);
  const [btParams, setBtParams] = React.useState<BacktestParams | null>(null);

  const backtestIndicators = useFundBacktestIndicators({ enabled: active });
  const backtest = useFundBacktest(btParams, { enabled: active && btParams?.thscode === code });
  if (!active) return null;
  const selectedIndicator = backtestIndicators.data.find((i) => i.code === indCode);
  const availableOps = (selectedIndicator?.operations || ">/<").split("/").filter(Boolean);

  const valid = [buyVal, sellVal].every(v => v.trim() && Number.isFinite(Number(v))) &&
    [maxTimes, perAmount].every(v => Number.isSafeInteger(v) && v > 0);
  const runBacktest = () => {
    if (!valid) return;
    const next = {
      thscode: code,
      buy_conditions: JSON.stringify({ indicator_code: indCode, operator: buyOp, value: Number(buyVal) || 0 }),
      sell_conditions: JSON.stringify({ indicator_code: indCode, operator: sellOp, value: Number(sellVal) || 0 }),
      buy_frequency_type: freq,
      max_buy_times: Math.max(1, Math.round(maxTimes)),
      per_buy_amount: perAmount,
    };
    if (JSON.stringify(next) === JSON.stringify(btParams)) backtest.refresh();
    else setBtParams(next);
  };

  return (
        <div className="space-y-4">
          <Card className="p-5">
            <SectionHeader title="在线指标策略回测" subtitle="参数提交后调用 /fund/backtest/result，计算约需 5~25 秒，请耐心等待" icon={FlaskConical} />
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <label className="text-[12px] text-faint">回测指标<select value={indCode} onChange={(e) => { const c = e.target.value; setIndCode(c); const ind = backtestIndicators.data.find((x) => x.code === c); const ops = (ind?.operations || ">, <").split("/").filter(Boolean); if (ops.length) { setBuyOp(ops[0]); setSellOp(ops[1] ?? ops[0]); } }} className="mt-1 w-full rounded-lg border border-line bg-ink-900 px-2.5 py-2 text-[12px] text-white">{backtestIndicators.data.map((i) => <option key={i.code} value={i.code}>{i.name} ({i.code})</option>)}{!backtestIndicators.data.some((i) => i.code === indCode) && <option value={indCode}>{indCode}</option>}</select></label>
              <div className="text-[12px] text-faint">买入条件<div className="mt-1 flex gap-1"><select value={buyOp} onChange={(e) => setBuyOp(e.target.value)} className="w-16 rounded-lg border border-line bg-ink-900 px-1 py-2 text-center text-white">{availableOps.map((o) => <option key={o} value={o}>{o}</option>)}</select><input value={buyVal} onChange={(e) => setBuyVal(e.target.value)} className="w-full rounded-lg border border-line bg-ink-900 px-2.5 py-2 font-mono text-white" /></div></div>
              <div className="text-[12px] text-faint">卖出条件<div className="mt-1 flex gap-1"><select value={sellOp} onChange={(e) => setSellOp(e.target.value)} className="w-16 rounded-lg border border-line bg-ink-900 px-1 py-2 text-center text-white">{availableOps.map((o) => <option key={o} value={o}>{o}</option>)}</select><input value={sellVal} onChange={(e) => setSellVal(e.target.value)} className="w-full rounded-lg border border-line bg-ink-900 px-2.5 py-2 font-mono text-white" /></div></div>
              <label className="text-[12px] text-faint">买入频率<select value={freq} onChange={(e) => setFreq(e.target.value)} className="mt-1 w-full rounded-lg border border-line bg-ink-900 px-2.5 py-2 text-white"><option value="WEEKLY">每周 (WEEKLY)</option><option value="MONTHLY">每月 (MONTHLY)</option></select></label>
              <label className="text-[12px] text-faint">最大买入次数<input type="number" value={maxTimes} onChange={(e) => setMaxTimes(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-line bg-ink-900 px-2.5 py-2 text-white" /></label>
              <label className="text-[12px] text-faint">每次买入金额（元）<input type="number" value={perAmount} onChange={(e) => setPerAmount(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-line bg-ink-900 px-2.5 py-2 text-white" /></label>
            </div>
            {!valid && <div role="alert" className="mt-2 text-xs text-gold">请填写有效的买卖条件，次数与金额必须为正整数。</div>}
            <button disabled={!valid || backtest.loading} onClick={runBacktest} className="mt-4 rounded-xl bg-gradient-to-r from-accent to-accent-2 px-6 py-2.5 text-[13px] font-semibold text-ink-950">运行回测</button>
          </Card>
          <Card className="p-5">
            {!btParams ? (
              <div className="py-12 text-center text-[12.5px] text-faint">请配置上方策略参数并点击「运行回测」，此处将展示真实策略收益、超额收益与交易明细</div>
            ) : (
              <LiveGate state={backtest} height={260}>
                {(bt) => (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11.5px] text-mute">
                      <span>回测区间：<span className="tnum text-white/85">{bt.startDate} ~ {bt.endDate}</span> · 交易笔数 {bt.tradeCount}</span>
                      <SourceBadge status={backtest.status} error={backtest.error} updatedAt={backtest.updatedAt} onRefresh={backtest.refresh} loading={backtest.loading} />
                    </div>
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
                      {[
                        { l: "策略收益率", v: bt.strategyReturn, cls: "text-up" },
                        { l: "基金同期收益率", v: bt.fundReturn, cls: "text-white" },
                        { l: "超额收益率", v: bt.excessReturn, cls: (bt.excessReturn ?? 0) >= 0 ? "text-up" : "text-down" },
                        { l: "最大回撤", v: bt.maxDrawdown, cls: "text-down" },
                        { l: "胜率", v: bt.winRate, cls: "text-accent" },
                      ].map((x) => <div key={x.l} className="rounded-xl border border-line bg-white/[0.02] p-3"><div className="text-[10.5px] text-faint">{x.l}</div><div className={cn("tnum mt-1 text-[17px] font-semibold", x.cls)}>{x.v == null ? "--" : fmtPct(x.v)}</div></div>)}
                    </div>
                    {bt.curve.length > 0 && <LineChart series={[{ name: "策略累计收益率(%)", color: "#22d3ee", data: bt.curve, fill: true }]} height={260} yFmt={(v) => `${v.toFixed(1)}%`} />}
                    {bt.trades.length > 0 && (
                      <div className="max-h-64 overflow-auto">
                        <table className="w-full border-collapse text-[12px]">
                          <thead><tr className="border-b border-line text-left text-faint"><th className="py-2">日期</th><th className="py-2">方向</th><th className="py-2 text-right">净值/价格</th><th className="py-2 text-right">金额</th><th className="py-2 text-right">份额</th></tr></thead>
                          <tbody>{bt.trades.slice(0, 30).map((t, i) => <tr key={i} className="border-b border-line/50"><td className="tnum py-1.5 text-mute">{t.date}</td><td className="py-1.5"><Badge tone={t.type === "BUY" ? "up" : "down"}>{t.type}</Badge></td><td className="tnum py-1.5 text-right">{t.price.toFixed(4)}</td><td className="tnum py-1.5 text-right">{t.amount.toFixed(0)}</td><td className="tnum py-1.5 text-right">{t.shares.toFixed(2)}</td></tr>)}</tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </LiveGate>
            )}
          </Card>
        </div>
  );
}
