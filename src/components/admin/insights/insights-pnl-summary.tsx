"use client";

import { formatLKR } from "@/lib/catalog";
import type { InsightsReport } from "@/lib/insights.utils";
import { STATUS_TONE } from "../lib";
import { Card } from "../ui";

export function InsightsPnlSummary({
  pnl,
  statusFunnel,
  checkoutHolds,
}: {
  pnl: InsightsReport["pnl"];
  statusFunnel: InsightsReport["statusFunnel"];
  checkoutHolds: InsightsReport["checkoutHolds"];
}) {
  const deliverySurplus = pnl.deliveryNet >= 0;

  const waterfallRows = [
    { label: "Gross Product Sales", amount: pnl.grossProductSales, tone: "normal" as const },
    { label: "Promo Discounts", amount: -pnl.promoDiscounts, tone: "deduct" as const },
    { label: "Product Refunds", amount: -pnl.productRefunds, tone: "deduct" as const },
    { label: "Net Product Sales", amount: pnl.netProductSales, tone: "subtotal" as const },
    ...(pnl.uncostedProductSales > 0
      ? [
          {
            label: "Uncosted Product Sales (excluded)",
            amount: -pnl.uncostedProductSales,
            tone: "muted" as const,
          },
          { label: "Costed Product Sales", amount: pnl.costedProductSales, tone: "normal" as const },
        ]
      : []),
    { label: "Product COGS (Costed Items)", amount: -pnl.cogs, tone: "deduct" as const },
    { label: "Gross Profit", amount: pnl.grossProfit, tone: "subtotal" as const },
    { label: "Delivery Billed (Net)", amount: pnl.deliveryBilled, tone: "add" as const },
    { label: "Est. Actual Courier Charges", amount: -pnl.estCourierCost, tone: "deduct" as const },
    { label: "Payments.lk Gateway Fees", amount: -pnl.gatewayFees, tone: "deduct" as const },
    { label: "Packaging Cost", amount: -pnl.packagingCost, tone: "deduct" as const },
    { label: "Operating Expenses", amount: -pnl.operatingExpenses, tone: "deduct" as const },
    { label: "Estimated Net Profit", amount: pnl.estNetProfit, tone: "total" as const },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <Card className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div>
              <h3 className="text-[0.95rem] font-semibold">Profit & Loss Waterfall</h3>
              <p className="text-[0.78rem] text-ink/60 tabular-nums">
                Net Revenue: {formatLKR(pnl.netRevenue)} (product + net delivery)
              </p>
            </div>
            <span
              className={`rounded-full px-2.5 py-1 text-[0.75rem] font-semibold tabular-nums ${
                deliverySurplus ? "bg-sage-soft text-sage-deep" : "bg-[#a5432f]/12 text-[#a5432f]"
              }`}
            >
              Delivery Net: {deliverySurplus ? "+" : "−"}
              {formatLKR(Math.abs(pnl.deliveryNet))} ({deliverySurplus ? "surplus" : "subsidy"})
            </span>
          </div>

          <div className="mt-2 divide-y divide-line text-[0.86rem]">
            {waterfallRows.map((row) => {
              const isSub = row.tone === "subtotal";
              const isTotal = row.tone === "total";
              const isMuted = row.tone === "muted";
              const formatted =
                row.amount < 0 ? `−${formatLKR(Math.abs(row.amount))}` : formatLKR(row.amount);
              return (
                <div
                  key={row.label}
                  className={`flex items-center justify-between gap-3 py-2 ${
                    isTotal
                      ? "mt-1 rounded-xl bg-ink px-3 py-2.5 font-semibold text-ivory"
                      : isSub
                        ? "font-semibold text-ink"
                        : isMuted
                          ? "text-ink/55 italic"
                          : "text-ink/80"
                  }`}
                >
                  <span>{row.label}</span>
                  <span
                    className={`tabular-nums ${
                      isTotal
                        ? row.amount < 0
                          ? "text-[#f2a899]"
                          : "text-ivory"
                        : row.tone === "deduct" && row.amount < 0
                          ? "text-[#a5432f]"
                          : row.tone === "add" && row.amount > 0
                            ? "text-sage-deep"
                            : ""
                    }`}
                  >
                    {formatted}
                  </span>
                </div>
              );
            })}
          </div>

          {(pnl.freeDeliveryThresholdOrders > 0 || pnl.freeDeliveryCouponOrders > 0) && (
            <div className="mt-3 rounded-xl bg-mist px-3 py-2.5 text-[0.78rem] text-ink/75">
              <span className="font-semibold">Free-delivery breakdown:</span>{" "}
              {pnl.freeDeliveryThresholdOrders} orders ≥ Rs. 25k ({formatLKR(pnl.freeDeliveryThresholdWaived)} waived) ·{" "}
              {pnl.freeDeliveryCouponOrders} coupon free-delivery ({formatLKR(pnl.freeDeliveryCouponWaived)} waived)
            </div>
          )}
        </Card>

        <Card className="p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
            <div>
              <h3 className="text-[0.95rem] font-semibold">Order Status Funnel</h3>
              <p className="text-[0.78rem] text-ink/60">{statusFunnel.totalPlaced} placed orders in range</p>
            </div>
            <div className="flex gap-1.5 text-[0.74rem] font-semibold">
              <span className="rounded-full bg-[#a5432f]/12 px-2.5 py-1 text-[#a5432f] tabular-nums">
                Cancel {statusFunnel.cancellationRatePct}%
              </span>
              <span className="rounded-full bg-gold/18 px-2.5 py-1 text-gold-deep tabular-nums">
                Refund {statusFunnel.refundRatePct}%
              </span>
            </div>
          </div>

          {statusFunnel.rows.length === 0 ? (
            <p className="py-10 text-center text-[0.88rem] text-ink/55">No placed orders in this period.</p>
          ) : (
            <div className="mt-3 space-y-3">
              {statusFunnel.rows.map((r) => (
                <div key={r.status} className="space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[0.84rem]">
                    <span className="flex items-center gap-2 font-medium">
                      <span
                        className={`inline-block rounded-full px-2 py-0.5 text-[0.72rem] font-semibold ${
                          STATUS_TONE[r.status] ?? "bg-mist text-ink/70"
                        }`}
                      >
                        {r.label}
                      </span>
                      <span className="text-ink/60 tabular-nums">{r.count}</span>
                    </span>
                    <span className="font-semibold tabular-nums">
                      {formatLKR(r.value)} <span className="font-normal text-ink/55">({r.sharePct.toFixed(0)}%)</span>
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-mist">
                    <div
                      className={`h-full rounded-full ${
                        r.status === "cancelled" || r.status === "refunded"
                          ? "bg-[#a5432f]/70"
                          : r.status === "delivered"
                            ? "bg-sage-deep"
                            : "bg-gold"
                      }`}
                      style={{ width: `${Math.max(3, r.sharePct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Almera Checkout Hold & Payment Drop-off Monitor */}
      <Card className="p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-[0.95rem] font-semibold">Checkout Holds & Payment Drop-off</h3>
            <p className="text-[0.78rem] text-ink/60">
              Tracks 15-min card holds, 1-hour bank transfer holds, and verification turnaround
            </p>
          </div>
          {checkoutHolds.processingFailedCount > 0 && (
            <span className="rounded-full bg-[#a5432f]/15 px-3 py-1 text-[0.76rem] font-semibold text-[#a5432f]">
              {checkoutHolds.processingFailedCount} paid-but-sold-out order(s) need refund
            </span>
          )}
        </div>

        <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-xl bg-mist p-3">
            <p className="text-[0.75rem] text-ink/60">Card Checkout Conv.</p>
            <p className="mt-1 text-[1.2rem] font-semibold tabular-nums">
              {checkoutHolds.cardConversionPct !== null ? `${checkoutHolds.cardConversionPct}%` : "—"}
            </p>
            <p className="mt-0.5 text-[0.74rem] text-ink/60 tabular-nums">
              {checkoutHolds.cardPaid} paid / {checkoutHolds.cardInitiated} started
            </p>
          </div>

          <div className="rounded-xl bg-mist p-3">
            <p className="text-[0.75rem] text-ink/60">Card Abandoned Holds</p>
            <p className="mt-1 text-[1.2rem] font-semibold tabular-nums">{checkoutHolds.cardAbandonedHolds}</p>
            <p className="mt-0.5 text-[0.74rem] text-ink/60">15-min holds unpaid/expired</p>
          </div>

          <div className="rounded-xl bg-mist p-3">
            <p className="text-[0.75rem] text-ink/60">Bank Slip Submission</p>
            <p className="mt-1 text-[1.2rem] font-semibold tabular-nums">
              {checkoutHolds.bankProofConversionPct !== null ? `${checkoutHolds.bankProofConversionPct}%` : "—"}
            </p>
            <p className="mt-0.5 text-[0.74rem] text-ink/60 tabular-nums">
              {checkoutHolds.bankProofSubmitted} / {checkoutHolds.bankInitiated} bank orders
            </p>
          </div>

          <div className="rounded-xl bg-mist p-3">
            <p className="text-[0.75rem] text-ink/60">Avg Bank Verify Time</p>
            <p className="mt-1 text-[1.2rem] font-semibold tabular-nums">
              {checkoutHolds.avgBankVerificationMinutes !== null
                ? checkoutHolds.avgBankVerificationMinutes >= 60
                  ? `${(checkoutHolds.avgBankVerificationMinutes / 60).toFixed(1)} hr`
                  : `${checkoutHolds.avgBankVerificationMinutes} min`
                : "—"}
            </p>
            <p className="mt-0.5 text-[0.74rem] text-ink/60">Order placed → slip confirmed</p>
          </div>
        </div>
      </Card>
    </div>
  );
}
