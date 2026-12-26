"use client";

import { useState } from "react";
import { formatLKR } from "@/lib/catalog";
import { COD_DEPOSIT_THRESHOLD, COD_MIN_DEPOSIT } from "@/lib/cod-deposit";
import type { InsightsReport } from "@/lib/insights.utils";
import { Card } from "../ui";

export function InsightsGeographyCoupons({
  geography,
  coupons,
  codCompliance,
}: {
  geography: InsightsReport["geography"];
  coupons: InsightsReport["coupons"];
  codCompliance: InsightsReport["codCompliance"];
}) {
  const [geoView, setGeoView] = useState<"districts" | "cities">("districts");

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Sri Lankan Districts & Cities */}
        <Card className="p-4">
          <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
            <div>
              <h3 className="text-[0.95rem] font-semibold">Sri Lanka Geography</h3>
              <p className="text-[0.78rem] text-ink/60">Order volume, Gross Profit & COD share</p>
            </div>
            <div className="flex rounded-xl bg-mist p-1">
              {(["districts", "cities"] as const).map((v) => (
                <button
                  key={v}
                  type="button"
                  aria-pressed={geoView === v}
                  onClick={() => setGeoView(v)}
                  className={`min-h-8 rounded-lg px-2.5 text-[0.78rem] font-medium capitalize ${
                    geoView === v ? "bg-ivory text-ink shadow-sm" : "text-ink/65"
                  }`}
                >
                  {v}
                </button>
              ))}
            </div>
          </div>

          {geoView === "districts" ? (
            geography.districts.length === 0 ? (
              <p className="py-8 text-center text-[0.86rem] text-ink/55">No orders in this period.</p>
            ) : (
              <div className="mt-3 space-y-3">
                {geography.districts.slice(0, 12).map((d) => (
                  <div key={d.district} className="space-y-1">
                    <div className="flex items-baseline justify-between gap-2 text-[0.84rem]">
                      <span className="font-medium">
                        {d.district}{" "}
                        <span className="text-[0.74rem] font-normal text-ink/55">
                          ({d.topCity}) · {d.orders} {d.orders === 1 ? "order" : "orders"}
                        </span>
                      </span>
                      <span className="font-semibold tabular-nums">
                        {formatLKR(Math.round(d.revenue))}{" "}
                        <span className="text-[0.74rem] font-normal text-ink/55">
                          ({d.sharePct.toFixed(0)}%)
                        </span>
                      </span>
                    </div>
                    <div className="flex items-center gap-2 text-[0.73rem] text-ink/60 tabular-nums">
                      <span>
                        GP {d.grossProfit !== null ? formatLKR(Math.round(d.grossProfit)) : "—"}
                      </span>
                      <span>·</span>
                      <span>COD {d.codPct.toFixed(0)}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-mist">
                      <div
                        className="h-full rounded-full bg-sage-deep"
                        style={{ width: `${Math.max(3, d.sharePct)}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : geography.topCities.length === 0 ? (
            <p className="py-8 text-center text-[0.86rem] text-ink/55">No city data in this period.</p>
          ) : (
            <div className="mt-2 divide-y divide-line text-[0.84rem]">
              {geography.topCities.map((c) => (
                <div key={`${c.city}-${c.district}`} className="flex items-center justify-between py-2">
                  <span>
                    <strong className="font-medium">{c.city}</strong>{" "}
                    <span className="text-[0.76rem] text-ink/55">· {c.district}</span>
                  </span>
                  <span className="tabular-nums">
                    <span className="mr-3 text-ink/60">{c.orders} orders</span>
                    <strong>{formatLKR(Math.round(c.revenue))}</strong>
                  </span>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Discounts & Coupon ROI */}
        <Card className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div>
              <h3 className="text-[0.95rem] font-semibold">Discounts & Coupon ROI</h3>
              <p className="text-[0.78rem] text-ink/60">
                Promo discounts are {coupons.discountPctOfGrossSales}% of gross sales
              </p>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-3 gap-2">
            <div className="rounded-xl bg-mist p-2.5">
              <p className="text-[0.72rem] text-ink/60">Promo Codes</p>
              <p className="mt-0.5 text-[0.98rem] font-semibold tabular-nums">
                {formatLKR(coupons.promoCodeDiscounts)}
              </p>
            </div>
            <div className="rounded-xl bg-mist p-2.5">
              <p className="text-[0.72rem] text-ink/60">Free Delivery</p>
              <p className="mt-0.5 text-[0.98rem] font-semibold tabular-nums">
                {formatLKR(coupons.freeDeliveryWaived)}
              </p>
            </div>
            <div className="rounded-xl bg-mist p-2.5">
              <p className="text-[0.72rem] text-ink/60">Sale Markdowns</p>
              <p className="mt-0.5 text-[0.98rem] font-semibold tabular-nums">
                {formatLKR(coupons.saleMarkdownSavings)}
              </p>
            </div>
          </div>

          {coupons.rows.length === 0 ? (
            <p className="py-8 text-center text-[0.86rem] text-ink/55">
              No promo codes used in this period.
            </p>
          ) : (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-[0.82rem]">
                <thead>
                  <tr className="border-b border-line text-[0.73rem] text-ink/60">
                    <th className="pb-2 font-medium">Code</th>
                    <th className="pb-2 text-right font-medium">Uses</th>
                    <th className="pb-2 text-right font-medium">Revenue</th>
                    <th className="pb-2 text-right font-medium">Discount</th>
                    <th className="pb-2 text-right font-medium">Post-Disc Margin</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {coupons.rows.map((c) => (
                    <tr key={c.code}>
                      <td className="py-2 font-semibold">{c.code}</td>
                      <td className="py-2 text-right tabular-nums">{c.uses}</td>
                      <td className="py-2 text-right tabular-nums">{formatLKR(Math.round(c.revenue))}</td>
                      <td className="py-2 text-right text-[#a5432f] tabular-nums">
                        −{formatLKR(Math.round(c.discountGiven))}
                      </td>
                      <td
                        className={`py-2 text-right font-semibold tabular-nums ${
                          c.postDiscountMarginPct === null
                            ? "text-ink/55"
                            : c.postDiscountMarginPct >= 35
                              ? "text-sage-deep"
                              : c.postDiscountMarginPct >= 15
                                ? "text-gold-deep"
                                : "text-[#a5432f]"
                        }`}
                      >
                        {c.postDiscountMarginPct !== null ? `${c.postDiscountMarginPct.toFixed(1)}%` : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Card>
      </div>

      {/* Almera Extra: COD Deposit Policy Compliance (> Rs. 3,000 vs <= Rs. 3,000) */}
      <Card className="p-4">
        <h3 className="text-[0.95rem] font-semibold">
          COD Advance Deposit Policy (&gt; {formatLKR(COD_DEPOSIT_THRESHOLD)})
        </h3>
        <p className="text-[0.78rem] text-ink/60">
          Compares cancellation and confirmation rates for COD orders requiring a {formatLKR(COD_MIN_DEPOSIT)} deposit vs. smaller COD orders
        </p>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="rounded-xl bg-mist p-3">
            <div className="flex items-center justify-between">
              <span className="text-[0.84rem] font-semibold">
                COD &gt; {formatLKR(COD_DEPOSIT_THRESHOLD)} (Deposit required)
              </span>
              <span className="rounded-full bg-gold/18 px-2 py-0.5 text-[0.72rem] font-semibold text-gold-deep tabular-nums">
                {codCompliance.aboveThresholdCancelRatePct}% cancel rate
              </span>
            </div>
            <p className="mt-1.5 text-[0.8rem] text-ink/70 tabular-nums">
              {codCompliance.aboveThresholdCount} placed · {codCompliance.aboveThresholdConfirmedPlus} confirmed+ ·{" "}
              {codCompliance.aboveThresholdCancelled} cancelled
            </p>
            <p className="mt-1 text-[0.78rem] font-medium text-sage-deep tabular-nums">
              Deposits collected: {formatLKR(codCompliance.aboveThresholdDepositsCollected)}
            </p>
          </div>
          <div className="rounded-xl bg-mist p-3">
            <div className="flex items-center justify-between">
              <span className="text-[0.84rem] font-semibold">
                COD ≤ {formatLKR(COD_DEPOSIT_THRESHOLD)} (No deposit)
              </span>
              <span className="rounded-full bg-ivory px-2 py-0.5 text-[0.72rem] font-semibold text-ink/70 tabular-nums">
                {codCompliance.belowOrEqualCancelRatePct}% cancel rate
              </span>
            </div>
            <p className="mt-1.5 text-[0.8rem] text-ink/70 tabular-nums">
              {codCompliance.belowOrEqualCount} placed · {codCompliance.belowOrEqualConfirmedPlus} confirmed+ ·{" "}
              {codCompliance.belowOrEqualCancelled} cancelled
            </p>
          </div>
        </div>
      </Card>
    </div>
  );
}
