"use client";

import { useState } from "react";
import { formatLKR } from "@/lib/catalog";
import type { InsightsReport } from "@/lib/insights.utils";
import { Card } from "../ui";

type GroupView = "categories" | "fabrics" | "subcategories" | "colourGroups";

const VIEWS: { key: GroupView; label: string }[] = [
  { key: "categories", label: "Categories" },
  { key: "fabrics", label: "Fabrics" },
  { key: "subcategories", label: "Types" },
  { key: "colourGroups", label: "Colour Families" },
];

export function InsightsCategoryFabric({
  groupPerformance,
  markdownPerformance,
}: {
  groupPerformance: InsightsReport["groupPerformance"];
  markdownPerformance: InsightsReport["markdownPerformance"];
}) {
  const [view, setView] = useState<GroupView>("categories");
  const rows = groupPerformance[view];

  return (
    <div className="space-y-4">
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-[0.95rem] font-semibold">Category, Fabric & Design Performance</h3>
            <p className="text-[0.78rem] text-ink/60">
              Revenue share, COGS, Gross Profit, and Margin % by dimension
            </p>
          </div>
          <div className="no-scrollbar flex gap-1 overflow-x-auto rounded-xl bg-mist p-1">
            {VIEWS.map((v) => (
              <button
                key={v.key}
                type="button"
                aria-pressed={view === v.key}
                onClick={() => setView(v.key)}
                className={`min-h-9 rounded-lg px-2.5 text-[0.8rem] font-medium whitespace-nowrap transition ${
                  view === v.key ? "bg-ivory text-ink shadow-sm" : "text-ink/65"
                }`}
              >
                {v.label}
              </button>
            ))}
          </div>
        </div>

        {rows.length === 0 ? (
          <p className="py-8 text-center text-[0.88rem] text-ink/55">No sales recorded for this view.</p>
        ) : (
          <div className="mt-4 space-y-3">
            {rows.map((r) => (
              <div key={r.key} className="space-y-1">
                <div className="flex flex-wrap items-baseline justify-between gap-2 text-[0.85rem]">
                  <span className="font-medium text-ink">
                    {r.label}{" "}
                    <span className="text-[0.76rem] font-normal text-ink/60 tabular-nums">
                      · {r.units} {r.units === 1 ? "unit" : "units"}
                    </span>
                  </span>
                  <div className="flex items-center gap-2.5 text-[0.8rem] tabular-nums">
                    <span className="text-ink/60">COGS {formatLKR(Math.round(r.cogs))}</span>
                    <span className="font-semibold">{formatLKR(Math.round(r.revenue))}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[0.72rem] font-semibold ${
                        r.marginPct === null
                          ? "bg-mist text-ink/55"
                          : r.marginPct >= 35
                            ? "bg-sage-soft text-sage-deep"
                            : r.marginPct >= 15
                              ? "bg-gold/18 text-gold-deep"
                              : "bg-[#a5432f]/12 text-[#a5432f]"
                      }`}
                    >
                      {r.marginPct !== null ? `${r.marginPct.toFixed(1)}%` : "—"}
                    </span>
                  </div>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-mist">
                  <div
                    className="h-full rounded-full bg-sage-deep"
                    style={{ width: `${Math.max(3, r.sharePct)}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {/* Full-price vs. Marked-down performance */}
      <Card className="p-4">
        <h3 className="text-[0.95rem] font-semibold">Full-Price vs. Marked-Down Sales</h3>
        <p className="text-[0.78rem] text-ink/60">
          Compares items sold at regular price against items with a slashed &ldquo;was price&rdquo;
        </p>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-mist p-3">
            <p className="text-[0.76rem] font-medium text-ink/60">Full-Price Pieces</p>
            <p className="mt-1 text-[1.15rem] font-semibold tabular-nums">
              {formatLKR(markdownPerformance.fullPriceRevenue)}
            </p>
            <p className="mt-0.5 text-[0.76rem] text-ink/65 tabular-nums">
              {markdownPerformance.fullPriceUnits} units ·{" "}
              {markdownPerformance.fullPriceMarginPct !== null
                ? `${markdownPerformance.fullPriceMarginPct}% margin`
                : "No cost"}
            </p>
          </div>
          <div className="rounded-xl bg-mist p-3">
            <p className="text-[0.76rem] font-medium text-ink/60">Markdown / Sale Pieces</p>
            <p className="mt-1 text-[1.15rem] font-semibold tabular-nums">
              {formatLKR(markdownPerformance.markdownRevenue)}
            </p>
            <p className="mt-0.5 text-[0.76rem] text-ink/65 tabular-nums">
              {markdownPerformance.markdownUnits} units ·{" "}
              {markdownPerformance.markdownMarginPct !== null
                ? `${markdownPerformance.markdownMarginPct}% margin`
                : "No cost"}
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
