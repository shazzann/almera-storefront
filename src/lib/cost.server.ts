import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { resolveItemUnitCost, type CostSource, type ResolvedUnitCost } from "./insights.utils";

export { resolveItemUnitCost, type CostSource, type ResolvedUnitCost };

export type OrderItemForSnapshot = {
  id: string;
  product_id: string | null;
  variant_id: string | null;
  stitching: string;
};

/**
 * Snapshots point-in-time unit costs into public.order_item_costs for newly created order_items.
 * Gracefully no-ops if the cost tables have not been migrated yet (42P01).
 */
export async function snapshotOrderItemCosts(
  supabase: SupabaseClient,
  orderId: string,
  insertedOrderItems: OrderItemForSnapshot[],
): Promise<void> {
  if (!insertedOrderItems || insertedOrderItems.length === 0) return;

  try {
    const productIds = Array.from(
      new Set(insertedOrderItems.map((i) => i.product_id).filter((id): id is string => Boolean(id))),
    );
    const variantIds = Array.from(
      new Set(insertedOrderItems.map((i) => i.variant_id).filter((id): id is string => Boolean(id))),
    );

    const [productCostsRes, variantCostsRes] = await Promise.all([
      productIds.length > 0
        ? supabase
            .from("product_costs")
            .select("product_id, cost_unstitched, cost_stitched")
            .in("product_id", productIds)
        : Promise.resolve({ data: [], error: null }),
      variantIds.length > 0
        ? supabase
            .from("product_variant_costs")
            .select("variant_id, cost_override")
            .in("variant_id", variantIds)
        : Promise.resolve({ data: [], error: null }),
    ]);

    if (productCostsRes.error?.code === "42P01" || variantCostsRes.error?.code === "42P01") {
      return;
    }

    const productCostMap = new Map<
      string,
      { cost_unstitched: number | string | null; cost_stitched: number | string | null }
    >();
    for (const row of productCostsRes.data ?? []) {
      productCostMap.set(String(row.product_id), {
        cost_unstitched: row.cost_unstitched,
        cost_stitched: row.cost_stitched,
      });
    }

    const variantCostMap = new Map<string, number | string | null>();
    for (const row of variantCostsRes.data ?? []) {
      variantCostMap.set(String(row.variant_id), row.cost_override);
    }

    const snapshotRows = insertedOrderItems.map((item) => {
      const pCost = item.product_id ? productCostMap.get(item.product_id) : undefined;
      const vCost = item.variant_id ? variantCostMap.get(item.variant_id) : undefined;
      const resolved = resolveItemUnitCost({
        stitching: item.stitching,
        variantCostOverride: vCost ?? null,
        productCostUnstitched: pCost?.cost_unstitched ?? null,
        productCostStitched: pCost?.cost_stitched ?? null,
      });

      return {
        order_item_id: item.id,
        order_id: orderId,
        unit_cost: resolved.unitCost,
        cost_source: resolved.source === "snapshot" ? "manual" : resolved.source,
      };
    });

    const { error: insertErr } = await supabase
      .from("order_item_costs")
      .upsert(snapshotRows, { onConflict: "order_item_id" });

    if (insertErr && insertErr.code !== "42P01") {
      console.warn("[cost] Failed to snapshot order_item_costs:", insertErr.message);
    }
  } catch (err) {
    console.warn("[cost] Unexpected error snapshotting order item costs:", err);
  }
}
