"use client";

import { formatLKR } from "@/lib/catalog";
import type { InsightsReport } from "@/lib/insights.utils";

function DeltaPill({
  delta,
  invert = false,
}: {
  delta: number | null;
  invert?: boolean;
}) {
  if (delta === null) {
    return (
      <span className="rounded-full bg-mist px-2 py-0.5 text-[0.72rem] font-semibold text-ink/50">
        New
      </span>
    );
  }
  const positive = invert ? delta < 0 : delta > 0;
  const negative = invert ? delta > 0 : delta < 0;
  const tone = positive
    ? "bg-sage-soft text-sage-deep"
    : negative
      ? "bg-[#a5432f]/12 text-[#a5432f]"
      : "bg-mist text-ink/60";
  const sign = delta > 0 ? "+" : "";
  return (
    <span className={`rounded-full px-2 py-0.5 text-[0.72rem] font-semibold tabular-nums ${tone}`}>
      {sign}
      {delta.toFixed(1)}%
    </span>
  );
}

export function InsightsMetricCards({ kpis }: { kpis: InsightsReport["kpis"] }) {
  const cards = [
    {
      label: "Net Revenue",
      value: formatLKR(kpis.netRevenue),
      delta: kpis.netRevenueDeltaPct,
      invert: false,
      dark: true,
      sub: `${kpis.orderCount} ${kpis.orderCount === 1 ? "order" : "orders"}${
        kpis.refundAmount > 0 ? ` · −${formatLKR(kpis.refundAmount)} refunds` : ""
      }`,
    },
    {
      label: "Gross Profit",
      value: formatLKR(kpis.grossProfit),
      delta: kpis.grossProfitDeltaPct,
      invert: false,
      dark: false,
      sub:
        kpis.grossMarginPct !== null
          ? `${kpis.grossMarginPct}% margin · ${kpis.costCoveragePct}% costed`
          : `No costed items yet (${kpis.costCoveragePct}% coverage)`,
    },
    {
      label: "Est. Net Profit",
      value: formatLKR(kpis.estNetProfit),
      delta: kpis.estNetProfitDeltaPct,
      invert: false,
      dark: false,
      sub:
        kpis.netMarginPct !== null
          ? `${kpis.netMarginPct}% net margin${
              kpis.costCoveragePct < 100 ? " (costed basis)" : " (after fees & opex)"
            }`
          : "No costed items yet",
    },
    {
      label: "Product COGS",
      value: formatLKR(kpis.cogs),
      delta: kpis.cogsDeltaPct,
      invert: true,
      dark: false,
      sub: `Fees, courier & pkg: ${formatLKR(kpis.combinedVariableCosts)}`,
    },
    {
      label: "Average Order Value",
      value: formatLKR(kpis.aov),
      delta: kpis.aovDeltaPct,
      invert: false,
      dark: false,
      sub:
        kpis.totalDiscounts > 0
          ? `Discounts given: ${formatLKR(kpis.totalDiscounts)}`
          : "No promo discounts",
    },
    {
      label: "Orders",
      value: String(kpis.orderCount),
      delta: kpis.orderCountDeltaPct,
      invert: false,
      dark: false,
      sub: `${kpis.pendingCount} awaiting action · ${kpis.cancelledCount} cancelled`,
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map((c) => (
        <section
          key={c.label}
          className={`rounded-[1.25rem] p-4 ${
            c.dark ? "bg-ink text-ivory" : "border border-line bg-ivory text-ink"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <p className={`text-[0.82rem] font-medium ${c.dark ? "text-ivory/75" : "text-ink/60"}`}>
              {c.label}
            </p>
            <DeltaPill delta={c.delta} invert={c.invert} />
          </div>
          <p className="mt-2 text-[1.55rem] leading-tight font-semibold tabular-nums">{c.value}</p>
          <p className={`mt-1.5 text-[0.78rem] ${c.dark ? "text-ivory/70" : "text-ink/60"}`}>{c.sub}</p>
        </section>
      ))}
    </div>
  );
}
