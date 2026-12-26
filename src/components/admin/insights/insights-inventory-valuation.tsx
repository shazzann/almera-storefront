"use client";

import { useState } from "react";
import { formatLKR } from "@/lib/catalog";
import type { InsightsReport } from "@/lib/insights.utils";
import { useAdmin } from "../admin-app";
import { Card } from "../ui";

const DEAD_PAGE_SIZE = 6;

export function InsightsInventoryValuation({
  inventory,
  stitchingMix,
  sizeDemand,
  brokenSizeProducts,
  deadStock,
}: {
  inventory: InsightsReport["inventory"];
  stitchingMix: InsightsReport["stitchingMix"];
  sizeDemand: InsightsReport["sizeDemand"];
  brokenSizeProducts: InsightsReport["brokenSizeProducts"];
  deadStock: InsightsReport["deadStock"];
}) {
  const { go } = useAdmin();
  const [deadPage, setDeadPage] = useState(0);
  const deadPages = Math.max(1, Math.ceil(deadStock.length / DEAD_PAGE_SIZE));
  const visibleDead = deadStock.slice(deadPage * DEAD_PAGE_SIZE, (deadPage + 1) * DEAD_PAGE_SIZE);

  return (
    <div className="space-y-4">
      {/* Stock Valuation Summary */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <div>
            <h3 className="text-[0.95rem] font-semibold">Inventory Valuation</h3>
            <p className="text-[0.78rem] text-ink/60">
              Variant-accurate stock value across {inventory.totalUnitsOnHand} units on hand
            </p>
          </div>
          <span className="rounded-full bg-sage-soft px-2.5 py-1 text-[0.75rem] font-semibold text-sage-deep tabular-nums">
            {inventory.skuCostCoveragePct}% SKU cost coverage ({inventory.costedSkuCount}/{inventory.totalSkuCount})
          </span>
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-mist p-3">
            <p className="text-[0.75rem] text-ink/60">Value at Cost</p>
            <p className="mt-1 text-[1.15rem] font-semibold tabular-nums">
              {formatLKR(inventory.stockValueAtCost)}
            </p>
          </div>
          <div className="rounded-xl bg-mist p-3">
            <p className="text-[0.75rem] text-ink/60">Value at Retail</p>
            <p className="mt-1 text-[1.15rem] font-semibold tabular-nums">
              {formatLKR(inventory.stockValueAtRetail)}
            </p>
          </div>
          <div className="rounded-xl bg-mist p-3">
            <p className="text-[0.75rem] text-ink/60">Potential Gross Profit</p>
            <p className="mt-1 text-[1.15rem] font-semibold text-sage-deep tabular-nums">
              {formatLKR(inventory.potentialGrossProfit)}
            </p>
          </div>
          <div className="rounded-xl bg-mist p-3">
            <p className="text-[0.75rem] text-ink/60">Projected Margin</p>
            <p className="mt-1 text-[1.15rem] font-semibold tabular-nums">
              {inventory.projectedMarginPct !== null ? `${inventory.projectedMarginPct}%` : "—"}
            </p>
          </div>
        </div>
      </Card>

      {/* Almera Extra: Unstitched vs. Stitched Mix & Size Demand */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <h3 className="text-[0.95rem] font-semibold">Unstitched vs. Stitched Mix</h3>
          <p className="text-[0.78rem] text-ink/60">
            Revenue, units & tailoring margin across both selling modes
          </p>
          <div className="mt-3 space-y-3">
            {stitchingMix.map((row) => (
              <div key={row.stitching} className="rounded-xl border border-line bg-mist/45 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-ink">{row.label}</span>
                  <span className="text-[0.82rem] font-semibold tabular-nums">
                    {formatLKR(Math.round(row.revenue))} ({row.sharePct.toFixed(0)}%)
                  </span>
                </div>
                <div className="mt-1.5 flex flex-wrap gap-x-4 gap-y-1 text-[0.78rem] text-ink/70 tabular-nums">
                  <span>{row.units} units</span>
                  <span>Avg {formatLKR(Math.round(row.avgUnitPrice))}</span>
                  <span>COGS {formatLKR(Math.round(row.cogs))}</span>
                  <span>
                    Margin{" "}
                    <strong
                      className={
                        row.marginPct === null
                          ? "text-ink/55"
                          : row.marginPct >= 35
                            ? "text-sage-deep"
                            : row.marginPct >= 15
                              ? "text-gold-deep"
                              : "text-[#a5432f]"
                      }
                    >
                      {row.marginPct !== null ? `${row.marginPct.toFixed(1)}%` : "—"}
                    </strong>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-4">
          <h3 className="text-[0.95rem] font-semibold">Size Demand & Stock Balance</h3>
          <p className="text-[0.78rem] text-ink/60">Units sold in period vs. current stock on hand</p>
          {sizeDemand.length === 0 ? (
            <p className="py-8 text-center text-[0.86rem] text-ink/55">No stitched size data yet.</p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-[0.83rem]">
                <thead>
                  <tr className="border-b border-line text-[0.74rem] text-ink/60">
                    <th className="pb-2 font-medium">Size</th>
                    <th className="pb-2 text-right font-medium">Sold</th>
                    <th className="pb-2 text-right font-medium">Share</th>
                    <th className="pb-2 text-right font-medium">Revenue</th>
                    <th className="pb-2 text-right font-medium">On hand</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {sizeDemand.map((s) => (
                    <tr key={s.size}>
                      <td className="py-2 font-semibold">{s.size}</td>
                      <td className="py-2 text-right tabular-nums">{s.unitsSold}</td>
                      <td className="py-2 text-right text-ink/65 tabular-nums">{s.sharePct.toFixed(0)}%</td>
                      <td className="py-2 text-right tabular-nums">{formatLKR(Math.round(s.revenue))}</td>
                      <td className="py-2 text-right tabular-nums">
                        <span className={s.stockOnHand <= 3 ? "font-semibold text-[#a5432f]" : ""}>
                          {s.stockOnHand}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {/* Broken Size Run Watch */}
      {brokenSizeProducts.length > 0 && (
        <Card className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-[0.95rem] font-semibold">Broken Size Runs (Core Sizes M / L Out)</h3>
              <p className="text-[0.78rem] text-ink/60">
                In-stock stitched pieces missing core sizes M or L
              </p>
            </div>
            <span className="rounded-full bg-gold/18 px-2.5 py-1 text-[0.74rem] font-semibold text-gold-deep tabular-nums">
              {brokenSizeProducts.length} products
            </span>
          </div>
          <div className="mt-3 divide-y divide-line">
            {brokenSizeProducts.slice(0, 8).map((item) => (
              <button
                key={item.slug}
                type="button"
                onClick={() => go({ view: "product", id: item.productId ?? item.slug })}
                className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-mist/50"
              >
                <div className="min-w-0">
                  <p className="truncate text-[0.88rem] font-medium">
                    {item.name} {item.colour ? `· ${item.colour}` : ""}
                  </p>
                  <p className="text-[0.77rem] text-ink/60">
                    Remaining: {item.inStockSizes.join(", ")}
                  </p>
                </div>
                <span className="shrink-0 rounded-full bg-[#a5432f]/12 px-2.5 py-0.5 text-[0.74rem] font-semibold text-[#a5432f]">
                  Out: {item.missingCoreSizes.join(", ")}
                </span>
              </button>
            ))}
          </div>
        </Card>
      )}

      {/* Slow Movers & Dead Stock (60+ Days) */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
          <div>
            <h3 className="text-[0.95rem] font-semibold">Slow Movers & Dead Stock (60+ Days)</h3>
            <p className="text-[0.78rem] text-ink/60">
              Active in-stock items with zero orders in the last 60 days, ranked by capital tied up
            </p>
          </div>
          <span className="rounded-full bg-mist px-2.5 py-1 text-[0.75rem] font-semibold text-ink/70 tabular-nums">
            {deadStock.length} items
          </span>
        </div>

        {deadStock.length === 0 ? (
          <p className="py-8 text-center text-[0.88rem] text-ink/55">
            Every active in-stock product had sales in the last 60 days.
          </p>
        ) : (
          <>
            <div className="mt-2 divide-y divide-line">
              {visibleDead.map((d) => (
                <button
                  key={d.slug}
                  type="button"
                  onClick={() => go({ view: "product", id: d.productId ?? d.slug })}
                  className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-mist/50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-[0.88rem] font-medium">{d.name}</p>
                    <p className="text-[0.76rem] text-ink/60">
                      {d.fabric} · {d.stock} units on hand · Retail {formatLKR(Math.round(d.retailValue))}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="text-[0.86rem] font-semibold tabular-nums">
                      {formatLKR(Math.round(d.capitalTiedUp))}
                    </p>
                    <p className="text-[0.72rem] text-ink/55">
                      {d.hasCost ? "at cost" : "at retail (no cost)"}
                    </p>
                  </div>
                </button>
              ))}
            </div>

            {deadPages > 1 && (
              <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[0.8rem]">
                <button
                  type="button"
                  disabled={deadPage === 0}
                  onClick={() => setDeadPage((p) => Math.max(0, p - 1))}
                  className="rounded-lg border border-line px-3 py-1.5 font-medium disabled:opacity-40"
                >
                  Previous
                </button>
                <span className="text-ink/60 tabular-nums">
                  Page {deadPage + 1} of {deadPages}
                </span>
                <button
                  type="button"
                  disabled={deadPage >= deadPages - 1}
                  onClick={() => setDeadPage((p) => Math.min(deadPages - 1, p + 1))}
                  className="rounded-lg border border-line px-3 py-1.5 font-medium disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
