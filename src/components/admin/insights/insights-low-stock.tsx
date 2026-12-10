"use client";

import { useMemo, useState } from "react";
import { formatLKR } from "@/lib/catalog";
import type { LowStockRow } from "@/lib/insights.utils";
import { useAdmin } from "../admin-app";
import { Card, SearchBox } from "../ui";

type Threshold = 5 | 3 | 0;
const PAGE_SIZE = 8;

export function InsightsLowStock({ rows }: { rows: LowStockRow[] }) {
  const { go } = useAdmin();
  const [threshold, setThreshold] = useState<Threshold>(5);
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (r.stock > threshold) return false;
      if (!q) return true;
      return `${r.name} ${r.colour} ${r.stitching} ${r.size}`.toLowerCase().includes(q);
    });
  }, [rows, threshold, query]);

  const totalRestockCost = useMemo(
    () => filtered.reduce((sum, r) => sum + (r.estRestockCost ?? 0), 0),
    [filtered],
  );

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages - 1);
  const visible = filtered.slice(currentPage * PAGE_SIZE, (currentPage + 1) * PAGE_SIZE);

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-[0.95rem] font-semibold">Low Stock & Restock Budget</h3>
          <p className="text-[0.78rem] text-ink/60">
            Estimated cost to replenish each low SKU to 10 units
          </p>
        </div>
        {totalRestockCost > 0 && (
          <span className="rounded-full bg-gold/18 px-3 py-1 text-[0.75rem] font-semibold text-gold-deep tabular-nums">
            Est. restock: {formatLKR(Math.round(totalRestockCost))}
          </span>
        )}
      </div>

      <div className="mt-3 space-y-2.5">
        <SearchBox
          value={query}
          onChange={(v) => {
            setQuery(v);
            setPage(0);
          }}
          placeholder="Filter low stock items or sizes"
        />
        <div className="flex gap-1.5">
          {(
            [
              { val: 5 as Threshold, label: "≤ 5 units" },
              { val: 3 as Threshold, label: "≤ 3 units" },
              { val: 0 as Threshold, label: "Out of stock (0)" },
            ]
          ).map((t) => (
            <button
              key={t.val}
              type="button"
              aria-pressed={threshold === t.val}
              onClick={() => {
                setThreshold(t.val);
                setPage(0);
              }}
              className={`min-h-9 rounded-full border px-3 text-[0.8rem] font-medium ${
                threshold === t.val
                  ? "border-ink bg-ink text-ivory"
                  : "border-line bg-mist/60 text-ink/75"
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>
      </div>

      {visible.length === 0 ? (
        <p className="py-8 text-center text-[0.88rem] text-ink/55">
          No active variants at or below {threshold} units.
        </p>
      ) : (
        <div className="mt-3 divide-y divide-line">
          {visible.map((r) => (
            <button
              key={`${r.slug}-${r.stitching}-${r.size}`}
              type="button"
              onClick={() => go({ view: "product", id: r.productId ?? r.slug })}
              className="flex w-full items-center justify-between gap-3 py-2.5 text-left hover:bg-mist/50"
            >
              <div className="min-w-0">
                <p className="truncate text-[0.88rem] font-medium">{r.name}</p>
                <p className="text-[0.76rem] text-ink/60 capitalize">
                  {r.stitching}
                  {r.size && r.size !== "-" ? ` · Size ${r.size}` : ""}
                  {r.unitCost !== null ? ` · Unit cost ${formatLKR(Math.round(r.unitCost))}` : " · No cost"}
                </p>
              </div>
              <div className="shrink-0 text-right">
                <span
                  className={`inline-block rounded-full px-2.5 py-0.5 text-[0.75rem] font-semibold tabular-nums ${
                    r.stock === 0
                      ? "bg-[#a5432f]/12 text-[#a5432f]"
                      : "bg-gold/18 text-gold-deep"
                  }`}
                >
                  {r.stock === 0 ? "Sold out" : `${r.stock} left`}
                </span>
                {r.estRestockCost !== null && (
                  <p className="mt-0.5 text-[0.72rem] text-ink/60 tabular-nums">
                    +{r.restockUnitsNeeded} → {formatLKR(Math.round(r.estRestockCost))}
                  </p>
                )}
              </div>
            </button>
          ))}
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
