"use client";

import { useMemo, useState } from "react";
import { formatLKR } from "@/lib/catalog";
import type { ProductProfitabilityRow } from "@/lib/insights.utils";
import { useAdmin } from "../admin-app";
import { Card, SearchBox } from "../ui";

type SortKey = "profit" | "revenue" | "units" | "top_margin" | "low_margin";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "profit", label: "Profit" },
  { key: "revenue", label: "Revenue" },
  { key: "units", label: "Units" },
  { key: "top_margin", label: "Top margin" },
  { key: "low_margin", label: "Low margin" },
];

const PAGE_SIZE = 10;

function marginBadgeClass(marginPct: number | null): string {
  if (marginPct === null) return "bg-mist text-ink/55";
  if (marginPct >= 35) return "bg-sage-soft text-sage-deep";
  if (marginPct >= 15) return "bg-gold/18 text-gold-deep";
  return "bg-[#a5432f]/12 text-[#a5432f]";
}

export function InsightsTopProducts({ rows }: { rows: ProductProfitabilityRow[] }) {
  const { go } = useAdmin();
  const [sort, setSort] = useState<SortKey>("revenue");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? rows.filter((r) =>
          [r.name, r.colour, r.fabric, r.subcategory ?? "", ...r.categories]
            .join(" ")
            .toLowerCase()
            .includes(q),
        )
      : [...rows];

    list.sort((a, b) => {
      if (sort === "profit") return (b.grossProfit ?? -1e9) - (a.grossProfit ?? -1e9);
      if (sort === "revenue") return b.revenue - a.revenue;
      if (sort === "units") return b.units - a.units;
      if (sort === "top_margin") return (b.marginPct ?? -1e9) - (a.marginPct ?? -1e9);
      return (a.marginPct ?? 1e9) - (b.marginPct ?? 1e9);
    });
    return list;
  }, [rows, query, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages - 1);
  const visible = filtered.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-[0.95rem] font-semibold">Product Profitability</h3>
          <p className="text-[0.78rem] text-ink/60">
            {filtered.length} sold products in selected period
          </p>
        </div>
      </div>

      <div className="mt-3 space-y-2.5">
        <SearchBox
          value={query}
          onChange={(v) => {
            setQuery(v);
            setPage(0);
          }}
          placeholder="Search product, fabric, colour or category"
        />
        <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
          {SORTS.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => {
                setSort(s.key);
                setPage(0);
              }}
              aria-pressed={sort === s.key}
              className={`min-h-9 shrink-0 rounded-full border px-3 text-[0.8rem] font-medium ${
                sort === s.key ? "border-ink bg-ink text-ivory" : "border-line bg-mist/60 text-ink/75"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="py-10 text-center text-[0.88rem] text-ink/55">No matching sold products.</p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[540px] text-left text-[0.84rem]">
            <thead>
              <tr className="border-b border-line text-[0.74rem] text-ink/60">
                <th className="pb-2 font-medium">Product</th>
                <th className="pb-2 text-right font-medium">Units</th>
                <th className="pb-2 text-right font-medium">Revenue</th>
                <th className="pb-2 text-right font-medium">COGS</th>
                <th className="pb-2 text-right font-medium">Gross Profit</th>
                <th className="pb-2 text-right font-medium">Margin</th>
                <th className="pb-2 text-right font-medium">Stock</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {visible.map((r) => (
                <tr
                  key={r.slug}
                  onClick={() => go({ view: "product", id: r.productId ?? r.slug })}
                  className="cursor-pointer hover:bg-mist/50"
                >
                  <td className="py-2.5 pr-3">
                    <p className="font-medium text-ink">{r.name}</p>
                    <p className="text-[0.74rem] text-ink/55">
                      {r.fabric}
                      {r.colour ? ` · ${r.colour}` : ""}
                      {r.costCoveragePct < 100 && r.costCoveragePct > 0
                        ? ` · ${Math.round(r.costCoveragePct)}% costed`
                        : ""}
                    </p>
                  </td>
                  <td className="py-2.5 text-right tabular-nums">{r.units}</td>
                  <td className="py-2.5 text-right font-medium tabular-nums">
                    {formatLKR(Math.round(r.revenue))}
                  </td>
                  <td className="py-2.5 text-right text-ink/70 tabular-nums">
                    {r.grossProfit !== null ? formatLKR(Math.round(r.cogs)) : "—"}
                  </td>
                  <td className="py-2.5 text-right font-semibold tabular-nums">
                    {r.grossProfit !== null ? formatLKR(Math.round(r.grossProfit)) : "—"}
                  </td>
                  <td className="py-2.5 text-right">
                    <span
                      className={`inline-block rounded-full px-2 py-0.5 text-[0.73rem] font-semibold tabular-nums ${marginBadgeClass(
                        r.marginPct,
                      )}`}
                    >
                      {r.marginPct !== null
                        ? `${r.marginPct.toFixed(1)}%`
                        : r.grossProfit !== null
                          ? "—"
                          : "No cost"}
                    </span>
                  </td>
                  <td className="py-2.5 text-right tabular-nums">
                    <span
                      className={
                        r.stock === 0
                          ? "font-semibold text-[#a5432f]"
                          : r.stock <= 3
                            ? "font-semibold text-gold-deep"
                            : "text-ink/70"
                      }
                    >
                      {r.stock}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {totalPages > 1 && (
        <div className="mt-3 flex items-center justify-between border-t border-line pt-3 text-[0.8rem]">
          <button
            type="button"
            disabled={currentPage === 0}
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            className="rounded-lg border border-line px-3 py-1.5 font-medium disabled:opacity-40"
          >
            Previous
          </button>
          <span className="text-ink/60 tabular-nums">
            Page {currentPage + 1} of {totalPages}
          </span>
          <button
            type="button"
            disabled={currentPage >= totalPages - 1}
            onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
            className="rounded-lg border border-line px-3 py-1.5 font-medium disabled:opacity-40"
          >
            Next
          </button>
        </div>
      )}
    </Card>
  );
}
