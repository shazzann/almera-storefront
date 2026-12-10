"use client";

import { formatLKR } from "@/lib/catalog";
import type { InsightsReport } from "@/lib/insights.utils";
import { Card } from "../ui";

export function InsightsPaymentMix({ cashFlow }: { cashFlow: InsightsReport["cashFlow"] }) {
  return (
    <Card className="p-4">
      <div className="border-b border-line pb-3">
        <h3 className="text-[0.95rem] font-semibold">3-Channel Payment Mix</h3>
        <p className="text-[0.78rem] text-ink/60">
          Online Card (Payments.lk), Bank Transfer, and Cash on Delivery (COD)
        </p>
      </div>

      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
        {cashFlow.paymentMix.map((ch) => (
          <div key={ch.method} className="rounded-xl border border-line bg-mist/45 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[0.86rem] font-semibold">{ch.label}</p>
              <span className="rounded-full bg-ivory px-2 py-0.5 text-[0.72rem] font-semibold tabular-nums">
                {ch.sharePct.toFixed(0)}%
              </span>
            </div>
            <p className="mt-2 text-[1.25rem] font-semibold tabular-nums">
              {formatLKR(Math.round(ch.netTotal))}
            </p>
            <div className="mt-2 space-y-1 text-[0.78rem] text-ink/70 tabular-nums">
              <div className="flex justify-between">
                <span>Orders</span>
                <span className="font-medium text-ink">{ch.orders}</span>
              </div>
              <div className="flex justify-between">
                <span>Collected upfront</span>
                <span className="font-medium text-sage-deep">
                  {formatLKR(Math.round(ch.collectedUpfront))}
                </span>
              </div>
              {ch.courierDue > 0 && (
                <div className="flex justify-between">
                  <span>Courier due</span>
                  <span className="font-medium text-gold-deep">
                    {formatLKR(Math.round(ch.courierDue))}
                  </span>
                </div>
              )}
              {ch.estGatewayFee > 0 && (
                <div className="flex justify-between">
                  <span>Est. gateway fee</span>
                  <span className="font-medium text-[#a5432f]">
                    −{formatLKR(Math.round(ch.estGatewayFee))}
                  </span>
                </div>
              )}
            </div>
          </div>
        ))}
      </div>
    </Card>
  );
}
