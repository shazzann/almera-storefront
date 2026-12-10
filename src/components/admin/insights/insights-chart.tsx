"use client";

import { useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { formatLKR } from "@/lib/catalog";
import type { TimelineBucket } from "@/lib/insights.utils";
import { Card } from "../ui";

type ChartMode = "profit" | "cash" | "orders";

const MODES: { key: ChartMode; label: string }[] = [
  { key: "profit", label: "Revenue & Profit" },
  { key: "cash", label: "Cash Flow" },
  { key: "orders", label: "Orders" },
];

function compactLkr(v: number): string {
  const abs = Math.abs(v);
  if (abs >= 1_000_000) return `${(v / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `${Math.round(v / 1_000)}k`;
  return String(v);
}

type TooltipPayloadEntry = {
  dataKey?: string;
  name?: string;
  value?: number;
  color?: string;
  payload?: TimelineBucket;
};

function CustomTooltip({
  active,
  payload,
  label,
  mode,
}: {
  active?: boolean;
  payload?: TooltipPayloadEntry[];
  label?: string;
  mode: ChartMode;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const bucket = payload[0]?.payload;

  return (
    <div className="min-w-44 rounded-xl border border-line bg-ivory p-3 text-[0.8rem] shadow-lg">
      <p className="mb-1.5 font-semibold text-ink">{label}</p>
      <div className="space-y-1">
        {payload.map((entry) => (
          <div key={String(entry.dataKey)} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-1.5 text-ink/75">
              <span
                className="inline-block size-2 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              {entry.name}
            </span>
            <span className="font-semibold tabular-nums">
              {entry.dataKey === "orders"
                ? `${entry.value ?? 0}`
                : formatLKR(Number(entry.value ?? 0))}
            </span>
          </div>
        ))}
        {mode === "profit" && bucket && (
          <div className="mt-1.5 border-t border-line pt-1 text-[0.75rem] text-ink/60">
            <div className="flex justify-between gap-4">
              <span>Product COGS</span>
              <span className="tabular-nums">{formatLKR(bucket.cogs)}</span>
            </div>
            {bucket.operatingExpenses > 0 && (
              <div className="flex justify-between gap-4">
                <span>Operating expenses</span>
                <span className="tabular-nums">{formatLKR(bucket.operatingExpenses)}</span>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export function InsightsChart({ timeline }: { timeline: TimelineBucket[] }) {
  const [mode, setMode] = useState<ChartMode>("profit");
  const hasAnyActivity = timeline.some(
    (b) => b.netRevenue > 0 || b.orders > 0 || b.operatingExpenses > 0,
  );

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-[0.95rem] font-semibold">Performance Timeline</h2>
          <p className="text-[0.78rem] text-ink/60">
            {mode === "profit"
              ? "Net Revenue, Gross Profit & Est. Net Profit"
              : mode === "cash"
                ? "Net Revenue vs. Upfront Advance Deposits, Card & Bank Collections"
                : "Order volume and Average Order Value (AOV)"}
          </p>
        </div>
        <div className="flex rounded-xl bg-mist p-1" role="group" aria-label="Chart mode">
          {MODES.map((m) => (
            <button
              key={m.key}
              type="button"
              aria-pressed={mode === m.key}
              onClick={() => setMode(m.key)}
              className={`min-h-9 rounded-lg px-2.5 text-[0.8rem] font-medium whitespace-nowrap transition ${
                mode === m.key ? "bg-ivory text-ink shadow-sm" : "text-ink/65 hover:text-ink"
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {!hasAnyActivity ? (
        <div className="mt-4 grid h-56 place-items-center rounded-xl border border-dashed border-line text-center text-[0.88rem] text-ink/55">
          No orders or expenses recorded in this period.
        </div>
      ) : (
        <div className="mt-4 h-64 w-full sm:h-72">
          <ResponsiveContainer width="100%" height="100%">
            {mode === "profit" ? (
              <AreaChart data={timeline} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#2b2d1d" stopOpacity={0.18} />
                    <stop offset="95%" stopColor="#2b2d1d" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gpGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#4f6e5f" stopOpacity={0.22} />
                    <stop offset="95%" stopColor="#4f6e5f" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(43,45,29,0.08)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#2b2d1d" }} tickLine={false} />
                <YAxis tickFormatter={compactLkr} tick={{ fontSize: 11, fill: "#2b2d1d" }} tickLine={false} axisLine={false} />
                <Tooltip content={<CustomTooltip mode="profit" />} />
                <Area
                  type="monotone"
                  dataKey="netRevenue"
                  name="Net Revenue"
                  stroke="#2b2d1d"
                  strokeWidth={2}
                  fill="url(#revGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="grossProfit"
                  name="Gross Profit"
                  stroke="#4f6e5f"
                  strokeWidth={2}
                  fill="url(#gpGrad)"
                />
                <Line
                  type="monotone"
                  dataKey="estNetProfit"
                  name="Est. Net Profit"
                  stroke="#a9813f"
                  strokeWidth={2}
                  dot={false}
                />
              </AreaChart>
            ) : mode === "cash" ? (
              <AreaChart data={timeline} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(43,45,29,0.08)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#2b2d1d" }} tickLine={false} />
                <YAxis tickFormatter={compactLkr} tick={{ fontSize: 11, fill: "#2b2d1d" }} tickLine={false} axisLine={false} />
                <Tooltip content={<CustomTooltip mode="cash" />} />
                <Area
                  type="monotone"
                  dataKey="netRevenue"
                  name="Net Revenue"
                  stroke="#2b2d1d"
                  strokeWidth={2}
                  fill="rgba(43,45,29,0.08)"
                />
                <Line
                  type="monotone"
                  dataKey="cardCollected"
                  name="Card (Payments.lk)"
                  stroke="#4f6e5f"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="bankCollected"
                  name="Bank Verified"
                  stroke="#5e5c30"
                  strokeWidth={2}
                  dot={false}
                />
                <Line
                  type="monotone"
                  dataKey="advanceDeposits"
                  name="COD Advance Deposits"
                  stroke="#a9813f"
                  strokeWidth={2}
                  dot={false}
                />
              </AreaChart>
            ) : (
              <ComposedChart data={timeline} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(43,45,29,0.08)" />
                <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#2b2d1d" }} tickLine={false} />
                <YAxis yAxisId="left" allowDecimals={false} tick={{ fontSize: 11, fill: "#2b2d1d" }} tickLine={false} axisLine={false} />
                <YAxis yAxisId="right" orientation="right" tickFormatter={compactLkr} tick={{ fontSize: 11, fill: "#a9813f" }} tickLine={false} axisLine={false} />
                <Tooltip content={<CustomTooltip mode="orders" />} />
                <Bar yAxisId="left" dataKey="orders" name="Orders" fill="#4f6e5f" radius={[6, 6, 0, 0]} maxBarSize={32} />
                <Line yAxisId="right" type="monotone" dataKey="aov" name="AOV" stroke="#a9813f" strokeWidth={2} dot={false} />
              </ComposedChart>
            )}
          </ResponsiveContainer>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[0.76rem] text-ink/70">
        {mode === "profit" && (
          <>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-ink" /> Net Revenue</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-sage-deep" /> Gross Profit</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-gold" /> Est. Net Profit</span>
          </>
        )}
        {mode === "cash" && (
          <>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-ink" /> Net Revenue</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-sage-deep" /> Card</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-olive" /> Bank Verified</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-gold" /> COD Advance Deposits</span>
          </>
        )}
        {mode === "orders" && (
          <>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-sage-deep" /> Orders</span>
            <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-full bg-gold" /> AOV (LKR)</span>
          </>
        )}
      </div>
    </Card>
  );
}
