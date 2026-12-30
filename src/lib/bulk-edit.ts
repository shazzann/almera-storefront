/**
 * Works out what a bulk edit does to one product. The console uses it to preview a change
 * and the server to save it, so the summary the owner approves is what gets written.
 */

export type BulkListChange = { add: string[]; remove: string[] };

/** Only the fields present are changed. Prices, costs and stock skip products not sold that way. */
export type BulkChanges = {
  name?: string;
  description?: string;
  fabric?: string;
  care?: string | null;
  subcategory?: string | null;
  price_unstitched?: number;
  price_stitched?: number;
  was_price_unstitched?: number | null;
  was_price_stitched?: number | null;
  cost_unstitched?: number | null;
  cost_stitched?: number | null;
  categories?: BulkListChange;
  tags?: BulkListChange;
  pieces?: BulkListChange;
  is_active?: boolean;
  is_featured?: boolean;
  /** Pieces in stock by size, with "unstitched" for the fabric. */
  stock?: Record<string, number>;
};

export const UNSTITCHED_STOCK = "unstitched";

type Amount = number | string | null;

export type BulkProduct = {
  name: string;
  description?: string | null;
  fabric?: string | null;
  care?: string | null;
  subcategory?: string | null;
  price_unstitched?: Amount;
  price_stitched?: Amount;
  was_price_unstitched?: Amount;
  was_price_stitched?: Amount;
  categories?: string[] | null;
  tags?: string[] | null;
  pieces?: string[] | null;
  is_active?: boolean | null;
  is_featured?: boolean | null;
};

export type BulkPatch = {
  name?: string;
  description?: string;
  fabric?: string;
  care?: string | null;
  subcategory?: string | null;
  price_unstitched?: number;
  price_stitched?: number;
  was_price_unstitched?: number | null;
  was_price_stitched?: number | null;
  categories?: string[];
  tags?: string[];
  pieces?: string[];
  is_active?: boolean;
  is_featured?: boolean;
};

const amount = (v: Amount | undefined) => (v == null ? null : Number(v));

function applyList(current: string[], change: BulkListChange) {
  const kept = current.filter((x) => !change.remove.includes(x));
  return [...kept, ...change.add.filter((x) => !kept.includes(x))];
}

/** The columns that end up different for this product. Empty when nothing changes. */
export function bulkPatch(p: BulkProduct, c: BulkChanges): BulkPatch {
  const patch: BulkPatch = {};

  if (c.name !== undefined && c.name !== p.name) patch.name = c.name;
  if (c.description !== undefined && c.description !== (p.description ?? "")) patch.description = c.description;
  if (c.fabric !== undefined && c.fabric !== (p.fabric ?? "")) patch.fabric = c.fabric;
  if (c.care !== undefined && c.care !== (p.care || null)) patch.care = c.care;

  for (const way of ["unstitched", "stitched"] as const) {
    if (p[`price_${way}`] == null) continue;
    const price = c[`price_${way}`];
    if (price !== undefined && price !== amount(p[`price_${way}`])) patch[`price_${way}`] = price;
    const was = c[`was_price_${way}`];
    if (was !== undefined && was !== amount(p[`was_price_${way}`])) patch[`was_price_${way}`] = was;
  }

  for (const key of ["categories", "tags", "pieces"] as const) {
    const change = c[key];
    if (!change) continue;
    const current = p[key] ?? [];
    const next = applyList(current, change);
    if (next.join("\n") !== current.join("\n")) patch[key] = next;
  }

  // Types belong to a category, so losing a category drops the type, as on the product page.
  const lostCategory = Boolean(patch.categories && p.categories?.some((slug) => !patch.categories!.includes(slug)));
  const type = c.subcategory !== undefined ? c.subcategory : lostCategory ? null : undefined;
  if (type !== undefined && type !== (p.subcategory || null)) patch.subcategory = type;

  if (c.is_active !== undefined && c.is_active !== (p.is_active !== false)) patch.is_active = c.is_active;
  if (c.is_featured !== undefined && c.is_featured !== Boolean(p.is_featured)) patch.is_featured = c.is_featured;

  return patch;
}

/** What would make this product wrong in the store, or null when the change is fine. */
export function bulkProblem(p: BulkProduct, c: BulkChanges): { field: "categories" | "was_price_unstitched" | "was_price_stitched"; message: string } | null {
  const patch = bulkPatch(p, c);
  if (patch.categories && patch.categories.length === 0) {
    return { field: "categories", message: "Every colour needs at least one category." };
  }
  for (const way of ["unstitched", "stitched"] as const) {
    if (patch[`price_${way}`] === undefined && patch[`was_price_${way}`] === undefined) continue;
    const price = patch[`price_${way}`] ?? amount(p[`price_${way}`]);
    const was = patch[`was_price_${way}`] !== undefined ? patch[`was_price_${way}`] : amount(p[`was_price_${way}`]);
    if (price != null && was != null && was <= price) {
      return { field: `was_price_${way}`, message: "The old price must be higher than the price. Change it or remove it." };
    }
  }
  return null;
}
