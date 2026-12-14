"use client";

import { useCallback, useEffect, useState } from "react";
import { formatLKR } from "@/lib/catalog";
import {
  applyCustomShortcut,
  buildInsightsBreakdownCsv,
  todayInColombo,
  type DatePreset,
  type InsightsActionResponse,
  type OrderScope,
} from "@/lib/insights.utils";
import { useAdmin } from "../admin-app";
import { AlertIcon, DownloadIcon, RefreshIcon } from "../admin-icons";
import { Card, IconButton, Skeleton, TopBar } from "../ui";
import { InsightsAdvanceHub } from "./insights-advance-hub";
import { InsightsCategoryFabric } from "./insights-category-fabric";
import { InsightsChart } from "./insights-chart";
import { InsightsCustomers } from "./insights-customers";
import { InsightsDateFilter } from "./insights-date-filter";
import { InsightsExpensesSettings } from "./insights-expenses-settings";
import { InsightsGeographyCoupons } from "./insights-geography-coupons";
import { InsightsInventoryValuation } from "./insights-inventory-valuation";
import { InsightsLowStock } from "./insights-low-stock";
import { InsightsMetricCards } from "./insights-metric-cards";
import { InsightsPaymentMix } from "./insights-payment-mix";
import { InsightsPnlSummary } from "./insights-pnl-summary";
import { InsightsTopProducts } from "./insights-top-products";

type InsightsTab = "overview" | "products" | "customers" | "cashflow";

const INSIGHTS_TABS: { key: InsightsTab; label: string }[] = [
  { key: "overview", label: "Overview & Profit" },
  { key: "products", label: "Products & Inventory" },
  { key: "customers", label: "Customers & Marketing" },
  { key: "cashflow", label: "Cash Flow & Expenses" },
];

export function InsightsDashboard() {
  const { source, toast, go, canViewInsights } = useAdmin();
  const initialCustom = applyCustomShortcut("last_30");

  const [preset, setPreset] = useState<DatePreset>("month");
  const [anchorDate, setAnchorDate] = useState<string>(todayInColombo);
  const [customStart, setCustomStart] = useState<string>(initialCustom.customStart);
  const [customEnd, setCustomEnd] = useState<string>(initialCustom.customEnd);
  const [scope, setScope] = useState<OrderScope>("all_active");
  const [tab, setTab] = useState<InsightsTab>("overview");

  const [payload, setPayload] = useState<InsightsActionResponse | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [showUncosted, setShowUncosted] = useState(false);

  const fetchInsights = useCallback(async () => {
    if (!canViewInsights) return;
    setLoading(true);
    setError(null);
    try {
      const res = await source.loadInsights({
        preset,
        anchorDate,
        customStart,
        customEnd,
        scope,
      });
      setPayload(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load insights.");
    } finally {
      setLoading(false);
    }
  }, [canViewInsights, source, preset, anchorDate, customStart, customEnd, scope]);

  useEffect(() => {
    const t = setTimeout(() => {
      fetchInsights();
    }, 0);
    return () => clearTimeout(t);
  }, [fetchInsights]);

  function handleDownloadCsv() {
    if (!payload) return;
    const csv = buildInsightsBreakdownCsv(payload.report);
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `almera-insights-${payload.report.range.startDate}-to-${payload.report.range.endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast("Insights breakdown CSV downloaded");
  }

  const report = payload?.report;

  if (!canViewInsights) return null;

  return (
    <>
      <TopBar
        title="insights"
        subtitle={report ? `${report.range.label} · Sri Lanka time` : "Financial & inventory analytics"}
        right={
          <div className="flex items-center gap-1">
            <IconButton label="Export CSV breakdown" onClick={handleDownloadCsv} disabled={!report || loading}>
              <DownloadIcon className="size-5" />
            </IconButton>
            <IconButton label="Refresh insights" onClick={fetchInsights} disabled={loading}>
              <RefreshIcon className={`size-5 ${loading ? "animate-spin" : ""}`} />
            </IconButton>
          </div>
        }
      />

      <div className="mx-auto max-w-5xl space-y-4 px-4 pt-4 pb-8">
        <InsightsDateFilter
          preset={preset}
          anchorDate={anchorDate}
          customStart={customStart}
          customEnd={customEnd}
          scope={scope}
          rangeLabel={report?.range.label ?? anchorDate}
          prevLabel={report?.range.prevLabel ?? "previous period"}
          loading={loading}
          onChangeRange={(next) => {
            setPreset(next.preset);
            setAnchorDate(next.anchorDate);
            setCustomStart(next.customStart);
            setCustomEnd(next.customEnd);
          }}
          onChangeScope={setScope}
        />

        {payload?.migrationPending && (
          <div className="rounded-[1.25rem] border border-gold/40 bg-gold/12 px-4 py-3 text-[0.84rem] text-ink">
            <strong className="font-semibold">Cost & expense tables pending migration:</strong>{" "}
            Revenue, orders, customer, district, and retail stock insights are live. Apply{" "}
            <code className="rounded bg-ivory px-1.5 py-0.5 text-[0.78rem]">
              20261210000000_admin_insights_and_costs.sql
            </code>{" "}
            to enable COGS snapshots, fee settings, and operating expenses.
          </div>
        )}

        {report && report.kpis.costCoveragePct < 100 && report.uncostedItems.length > 0 && (
          <Card className="border-gold/40 bg-gold/10 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <AlertIcon className="mt-0.5 size-5 shrink-0 text-gold-deep" />
                <div>
                  <p className="text-[0.88rem] font-semibold text-ink">
                    Cost coverage: {report.kpis.costCoveragePct}% of sold product revenue has cost data
                  </p>
                  <p className="mt-0.5 text-[0.8rem] text-ink/70">
                    Uncosted items ({formatLKR(report.kpis.uncostedProductRevenue)}) are excluded from Gross
                    Margin % so margins are never artificially inflated.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowUncosted((v) => !v)}
                className="rounded-full border border-gold/40 bg-ivory px-3 py-1.5 text-[0.78rem] font-semibold text-gold-deep"
              >
                {showUncosted ? "Hide missing costs" : `View ${report.uncostedItems.length} uncosted items`}
              </button>
            </div>

            {showUncosted && (
              <div className="mt-3 divide-y divide-line border-t border-gold/25 pt-2">
                {report.uncostedItems.map((u) => (
                  <button
                    key={`${u.slug}-${u.stitching}-${u.size ?? ""}`}
                    type="button"
                    onClick={() => go({ view: "product", id: u.productId ?? u.slug })}
                    className="flex w-full items-center justify-between gap-3 py-2 text-left text-[0.83rem] hover:bg-ivory/50"
                  >
                    <span className="min-w-0 truncate">
                      <strong className="font-medium">{u.name}</strong>{" "}
                      <span className="text-ink/60 capitalize">
                        ({u.stitching}
                        {u.size && u.size !== "-" ? ` · ${u.size}` : ""})
                      </span>
                    </span>
                    <span className="shrink-0 font-semibold tabular-nums">
                      {u.units} sold · {formatLKR(Math.round(u.revenue))} → Add cost
                    </span>
                  </button>
                ))}
              </div>
            )}
          </Card>
        )}

        {/* 4-Tab Bar */}
        <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Insights sections">
          {INSIGHTS_TABS.map((t) => {
            const on = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                role="tab"
                aria-selected={on}
                onClick={() => setTab(t.key)}
                className={`min-h-11 shrink-0 rounded-full border px-4 text-[0.86rem] font-medium transition ${
                  on
                    ? "border-ink bg-ink text-ivory"
                    : "border-line bg-ivory text-ink/75 hover:bg-sage-soft/50"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {error && (
          <Card className="border-[#a5432f]/30 bg-[#a5432f]/8 p-4 text-[0.88rem] text-[#a5432f]">
            <p className="font-semibold">Couldn&apos;t load insights</p>
            <p className="mt-1">{error}</p>
            <button onClick={fetchInsights} className="btn btn-primary mt-3">
              Try again
            </button>
          </Card>
        )}

        {!report && loading && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }, (_, i) => (
                <Skeleton key={i} className="h-28" />
              ))}
            </div>
            <Skeleton className="h-72" />
          </div>
        )}

        {report && tab === "overview" && (
          <div className="space-y-4">
            <InsightsMetricCards kpis={report.kpis} />
            <InsightsChart timeline={report.timeline} />
            <InsightsPnlSummary
              pnl={report.pnl}
              statusFunnel={report.statusFunnel}
              checkoutHolds={report.checkoutHolds}
            />
          </div>
        )}

        {report && tab === "products" && (
          <div className="space-y-4">
            <InsightsInventoryValuation
              inventory={report.inventory}
              stitchingMix={report.stitchingMix}
              sizeDemand={report.sizeDemand}
              brokenSizeProducts={report.brokenSizeProducts}
              deadStock={report.deadStock}
            />
            <InsightsTopProducts rows={report.topProducts} />
            <InsightsCategoryFabric
              groupPerformance={report.groupPerformance}
              markdownPerformance={report.markdownPerformance}
            />
            <InsightsLowStock rows={report.lowStock} />
          </div>
        )}

        {report && tab === "customers" && (
          <div className="space-y-4">
            <InsightsCustomers customers={report.customers} />
            <InsightsGeographyCoupons
              geography={report.geography}
              coupons={report.coupons}
              codCompliance={report.codCompliance}
            />
          </div>
        )}

        {report && payload && tab === "cashflow" && (
          <div className="space-y-4">
            <InsightsAdvanceHub cashFlow={report.cashFlow} />
            <InsightsPaymentMix cashFlow={report.cashFlow} />
            <InsightsExpensesSettings
              key={`${payload.financeSettings.updated_at ?? "init"}-${report.range.startDate}-${report.range.endDate}`}
              financeSettings={payload.financeSettings}
              expenses={payload.expenses}
              expensesByCategory={report.expensesByCategory}
              migrationPending={payload.migrationPending}
              onRefreshInsights={fetchInsights}
            />
          </div>
        )}
      </div>
    </>
  );
}
