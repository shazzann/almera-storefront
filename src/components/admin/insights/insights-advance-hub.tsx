"use client";

import { useState } from "react";
import { formatLKR } from "@/lib/catalog";
import type { InsightsReport } from "@/lib/insights.utils";
import { useAdmin } from "../admin-app";
import { Card, StatusPill } from "../ui";

export function InsightsAdvanceHub({ cashFlow }: { cashFlow: InsightsReport["cashFlow"] }) {
  const { go } = useAdmin();
  const [ledgerOpen, setLedgerOpen] = useState(false);

  const total = Math.max(1, cashFlow.totalRealizableCash);
  const segments = [
    { label: "Card (Payments.lk)", value: cashFlow.cardCollected, color: "bg-sage-deep" },
    { label: "Bank Verified", value: cashFlow.bankVerifiedCollected, color: "bg-olive" },
    { label: "COD Advance Deposits", value: cashFlow.codAdvanceDeposits, color: "bg-gold" },
    { label: "Bank Pending Slip", value: cashFlow.bankPendingVerification, color: "bg-gold/45" },
    { label: "Courier COD Due", value: cashFlow.codCourierDue, color: "bg-ink/25" },
  ];

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-3">
        <div>
          <h3 className="text-[0.95rem] font-semibold">Advance Payments & Cash Realization Hub</h3>
          <p className="text-[0.78rem] text-ink/60">
            Realized upfront cash vs. balance awaiting bank slip verification or courier collection
          </p>
        </div>
        <span className="rounded-full bg-sage-soft px-3 py-1 text-[0.78rem] font-semibold text-sage-deep tabular-nums">
          {cashFlow.upfrontRealizedCashPct}% upfront realized
        </span>
      </div>

      {/* Multi-segment bar */}
      <div className="mt-4 flex h-3.5 w-full overflow-hidden rounded-full bg-mist">
        {segments.map((seg) =>
          seg.value > 0 ? (
            <div
              key={seg.label}
              title={`${seg.label}: ${formatLKR(seg.value)}`}
              className={seg.color}
              style={{ width: `${(seg.value / total) * 100}%` }}
            />
          ) : null,
        )}
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
        {segments.map((seg) => (
          <div key={seg.label} className="rounded-xl bg-mist/70 p-2.5">
            <div className="flex items-center gap-1.5 text-[0.73rem] text-ink/65">
              <span className={`size-2 rounded-full ${seg.color}`} />
              <span className="truncate">{seg.label}</span>
            </div>
            <p className="mt-1 text-[0.95rem] font-semibold tabular-nums">{formatLKR(seg.value)}</p>
          </div>
        ))}
      </div>

      <div className="mt-4 border-t border-line pt-3">
        <button
          type="button"
          onClick={() => setLedgerOpen((o) => !o)}
          className="flex w-full items-center justify-between text-left text-[0.86rem] font-semibold text-sage-deep"
        >
          <span>
            COD Advance Deposit Ledger ({cashFlow.advanceLedger.length}{" "}
            {cashFlow.advanceLedger.length === 1 ? "order" : "orders"})
          </span>
          <span>{ledgerOpen ? "Hide" : "Show"}</span>
        </button>

        {ledgerOpen && (
          <div className="mt-3 overflow-x-auto">
            {cashFlow.advanceLedger.length === 0 ? (
              <p className="py-4 text-[0.84rem] text-ink/55">
                No COD orders with advance deposits or pending deposit requirements in this period.
              </p>
            ) : (
              <table className="w-full min-w-[540px] text-left text-[0.82rem]">
                <thead>
                  <tr className="border-b border-line text-[0.73rem] text-ink/60">
                    <th className="pb-2 font-medium">Order</th>
                    <th className="pb-2 font-medium">Customer</th>
                    <th className="pb-2 font-medium">Status</th>
                    <th className="pb-2 text-right font-medium">Total</th>
                    <th className="pb-2 text-right font-medium">Deposit</th>
                    <th className="pb-2 text-right font-medium">Courier Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {cashFlow.advanceLedger.map((row) => (
                    <tr
                      key={row.orderId}
                      onClick={() => go({ view: "order", id: row.orderId })}
                      className="cursor-pointer hover:bg-mist/50"
                    >
                      <td className="py-2 font-semibold">{row.orderNumber}</td>
                      <td className="py-2">
                        <p className="font-medium">{row.customerName}</p>
                        <p className="text-[0.72rem] text-ink/55">
                          {row.district}
                          {row.slipReference ? ` · Ref: ${row.slipReference}` : ""}
                        </p>
                      </td>
                      <td className="py-2">
                        <StatusPill status={row.status} />
                      </td>
                      <td className="py-2 text-right tabular-nums">{formatLKR(Math.round(row.total))}</td>
                      <td className="py-2 text-right font-semibold text-sage-deep tabular-nums">
                        {formatLKR(Math.round(row.advanceDeposit))}
                      </td>
                      <td className="py-2 text-right font-semibold tabular-nums">
                        {formatLKR(Math.round(row.balanceDue))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        )}
      </div>
    </Card>
  );
}
