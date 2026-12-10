"use client";

import { formatLKR } from "@/lib/catalog";
import type { InsightsReport } from "@/lib/insights.utils";
import { Card } from "../ui";

export function InsightsCustomers({ customers }: { customers: InsightsReport["customers"] }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Card className="p-4">
          <p className="text-[0.76rem] text-ink/60">Active Buyers</p>
          <p className="mt-1 text-[1.4rem] font-semibold tabular-nums">{customers.activeBuyers}</p>
          <p className="mt-0.5 text-[0.75rem] text-ink/60 tabular-nums">
            {customers.newCustomers} new · {customers.returningCustomers} returning
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-[0.76rem] text-ink/60">New Customers</p>
          <p className="mt-1 text-[1.4rem] font-semibold tabular-nums">{customers.newCustomers}</p>
          <p className="mt-0.5 text-[0.75rem] text-ink/60">First order in period</p>
        </Card>
        <Card className="p-4">
          <p className="text-[0.76rem] text-ink/60">Repeat Buyer Rate</p>
          <p className="mt-1 text-[1.4rem] font-semibold text-sage-deep tabular-nums">
            {customers.repeatBuyerRatePct}%
          </p>
          <p className="mt-0.5 text-[0.75rem] text-ink/60">Checked vs. all-time history</p>
        </Card>
        <Card className="p-4">
          <p className="text-[0.76rem] text-ink/60">Returning Rev. Share</p>
          <p className="mt-1 text-[1.4rem] font-semibold tabular-nums">
            {customers.returningRevenueSharePct}%
          </p>
          <p className="mt-0.5 text-[0.75rem] text-ink/60">Of period net revenue</p>
        </Card>
      </div>

      <Card className="p-4">
        <h3 className="text-[0.95rem] font-semibold">Top Customers</h3>
        <p className="text-[0.78rem] text-ink/60">
          Ranked by net spend in this period with Gross Profit contribution
        </p>
        {customers.topCustomers.length === 0 ? (
          <p className="py-8 text-center text-[0.88rem] text-ink/55">No customers in this period.</p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[480px] text-left text-[0.84rem]">
              <thead>
                <tr className="border-b border-line text-[0.74rem] text-ink/60">
                  <th className="pb-2 font-medium">Customer</th>
                  <th className="pb-2 font-medium">Location</th>
                  <th className="pb-2 text-right font-medium">Orders</th>
                  <th className="pb-2 text-right font-medium">Net Spend</th>
                  <th className="pb-2 text-right font-medium">Est. GP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {customers.topCustomers.slice(0, 15).map((c) => (
                  <tr key={c.key}>
                    <td className="py-2.5 pr-3">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-ink">{c.name}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-[0.68rem] font-semibold ${
                            c.isReturning ? "bg-sage-soft text-sage-deep" : "bg-mist text-ink/65"
                          }`}
                        >
                          {c.isReturning ? "Returning" : "New"}
                        </span>
                      </div>
                      <p className="text-[0.74rem] text-ink/55 tabular-nums">{c.phone}</p>
                    </td>
                    <td className="py-2.5 text-ink/75">
                      {c.city}, {c.district}
                    </td>
                    <td className="py-2.5 text-right tabular-nums">{c.orders}</td>
                    <td className="py-2.5 text-right font-semibold tabular-nums">
                      {formatLKR(Math.round(c.netSpend))}
                    </td>
                    <td className="py-2.5 text-right text-sage-deep tabular-nums">
                      {c.estGrossProfit !== null ? formatLKR(Math.round(c.estGrossProfit)) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>
    </div>
  );
}
