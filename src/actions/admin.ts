"use server";

import { after } from "next/server";
import { z } from "zod";
import { assertConsoleAccess, logAuditEvent } from "@/lib/admin-auth.server";
import type { ConsoleRole } from "@/lib/admin-config";
import { notifyCodDepositReceived, notifyOrderStatus } from "@/lib/email/notifications.server";
import { refreshCategoriesCache, refreshGalleryCache, refreshHeroCache, revalidateCatalogCache } from "@/lib/cache-invalidation.server";
import {
  categories as frontendCategories,
  categoryGroups,
  DEFAULT_GALLERY,
  DEFAULT_HERO,
  GALLERY_SIZE,
  HERO_SEASON_MAX,
  SIZES,
  type CategorySlug,
} from "@/lib/catalog";
import { DEFAULT_FINANCE_SETTINGS, type FinanceSettings } from "@/lib/insights.utils";
import { restoreStock, type StockItem } from "@/lib/stock-helpers.server";
import { getSupabaseAdmin } from "@/lib/supabase/admin.server";
import { PAYMENT_PROOF_BUCKET, purgeExpiredPaymentProofs } from "@/lib/payment-proofs.server";
import { UNSTITCHED_STOCK, bulkPatch, bulkProblem, type BulkChanges, type BulkPatch } from "@/lib/bulk-edit";
import sharp from "sharp";
import { IMAGE_VARIANT_WIDTHS, buildImageUrl, getStoragePath, hasVariants, variantPath, withVariantPaths } from "@/lib/image-url";

function buildFrontendCategoryRows() {
  return frontendCategories.map((c, idx) => {
    const group =
      categoryGroups.find((g) => g.slugs.includes(c.slug))?.title ?? "Everyday";
    return {
      slug: c.slug,
      name: c.name,
      nav_group: group,
      subcategories: c.subcategories ?? [],
      description: c.blurb,
      image_url: c.image,
      sort_order: idx + 1,
      is_active: true,
    };
  });
}

const COLOURS_NOT_SET_UP = "Colours aren't set up yet. Run the latest database update, then try again.";

/** Only touches the group column, so linking a colour can't overwrite the first product's stock. */
async function resolveColourGroup(supabase: ReturnType<typeof getSupabaseAdmin>, slug: string) {
  const { data: source, error } = await supabase
    .from("products")
    .select("id, colour_group")
    .eq("slug", slug)
    .single();
  if (error) throw new Error(error.code === "42703" ? COLOURS_NOT_SET_UP : error.message);
  if (source.colour_group) return source.colour_group as string;

  const group = crypto.randomUUID();
  const { error: linkError } = await supabase.from("products").update({ colour_group: group }).eq("id", source.id);
  if (linkError) throw new Error(linkError.message);
  return group;
}

/** One call for sign-in check and data, because the browser runs server actions one at a time. */
export async function openAdminConsoleAction(accessToken?: string | null) {
  let session: Awaited<ReturnType<typeof assertConsoleAccess>>;
  try {
    session = await assertConsoleAccess(accessToken);
  } catch (e) {
    return { ok: false as const, error: e instanceof Error ? e.message : "Unauthorized" };
  }
  return {
    ok: true as const,
    email: session.email,
    role: session.role,
    data: await loadDashboardData(accessToken, session.role),
  };
}

export async function getAdminDashboardDataAction(accessToken?: string | null) {
  const session = await assertConsoleAccess(accessToken);
  return loadDashboardData(accessToken, session.role);
}

async function loadDashboardData(accessToken?: string | null, role: ConsoleRole = "admin") {
  const frontendCategoryRows = buildFrontendCategoryRows();
  const supabase = getSupabaseAdmin(accessToken);
  const readCategories = () => supabase.from("categories").select("*").order("sort_order", { ascending: true });

  const [firstCategoriesRes, productsRes, ordersRes, couponsRes, auditRes, heroRes, galleryRes, productCostsRes, variantCostsRes, financeRes] = await Promise.all([
    readCategories(),
    supabase
      .from("products")
      .select("*, product_variants(*)")
      .order("created_at", { ascending: false }),
    supabase
      .from("orders")
      .select("*, order_items(*)")
      .order("created_at", { ascending: false })
      .limit(100),
    supabase.from("coupons").select("*").order("created_at", { ascending: false }),
    supabase.from("audit_log").select("*").order("created_at", { ascending: false }).limit(50),
    supabase.from("site_settings").select("value").eq("key", "hero").maybeSingle(),
    supabase.from("site_settings").select("value").eq("key", "gallery").maybeSingle(),
    supabase.from("product_costs").select("product_id, cost_unstitched, cost_stitched"),
    supabase.from("product_variant_costs").select("variant_id, cost_override"),
    role === "admin"
      ? supabase.from("finance_settings").select("*").eq("id", 1).maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  // Seed any missing storefront categories, without overwriting edits made in the console
  let categoriesRes = firstCategoriesRes;
  const missing = frontendCategoryRows.filter((row) => !firstCategoriesRes.data?.some((c) => c.slug === row.slug));
  if (missing.length > 0) {
    await supabase.from("categories").upsert(missing, { onConflict: "slug", ignoreDuplicates: true });
    categoriesRes = await readCategories();
  }

  const rawOrders = ordersRes.data ?? [];
  const proofPaths = Array.from(
    new Set(
      rawOrders
        .map((o: any) => o.payment_proof_path)
        .filter((p: unknown): p is string => typeof p === "string" && p.length > 0),
    ),
  );

  const signedUrlMap = new Map<string, string>();
  if (proofPaths.length > 0) {
    try {
      const { data: signedData } = await supabase.storage
        .from(PAYMENT_PROOF_BUCKET)
        .createSignedUrls(proofPaths, 3600);
      for (const item of signedData ?? []) {
        if (item.path && item.signedUrl) {
          signedUrlMap.set(item.path, item.signedUrl);
        }
      }
    } catch (err) {
      console.warn("[admin] Failed to sign payment proof URLs:", err);
    }
  }

  const orders = rawOrders.map((o: any) => ({
    ...o,
    payment_proof_url: o.payment_proof_path ? (signedUrlMap.get(o.payment_proof_path) ?? null) : null,
  }));

  const pCostMap = new Map<string, { cost_unstitched: number | null; cost_stitched: number | null }>();
  if (!productCostsRes.error) {
    for (const row of productCostsRes.data ?? []) {
      pCostMap.set(String(row.product_id), {
        cost_unstitched: row.cost_unstitched != null ? Number(row.cost_unstitched) : null,
        cost_stitched: row.cost_stitched != null ? Number(row.cost_stitched) : null,
      });
    }
  }

  const vCostMap = new Map<string, number | null>();
  if (!variantCostsRes.error) {
    for (const row of variantCostsRes.data ?? []) {
      vCostMap.set(String(row.variant_id), row.cost_override != null ? Number(row.cost_override) : null);
    }
  }

  const products = (productsRes.data ?? []).map((p: any) => {
    const pCost = p.id ? pCostMap.get(p.id) : undefined;
    return {
      ...p,
      cost_unstitched: pCost?.cost_unstitched ?? null,
      cost_stitched: pCost?.cost_stitched ?? null,
      product_variants: (p.product_variants ?? []).map((v: any) => ({
        ...v,
        cost_override: v.id ? (vCostMap.get(v.id) ?? null) : null,
      })),
    };
  });

  const financeSettings: FinanceSettings =
    !financeRes.error && financeRes.data
      ? {
          card_fee_pct: Number(financeRes.data.card_fee_pct ?? DEFAULT_FINANCE_SETTINGS.card_fee_pct),
          courier_first_piece: Number(financeRes.data.courier_first_piece ?? DEFAULT_FINANCE_SETTINGS.courier_first_piece),
          courier_extra_piece: Number(financeRes.data.courier_extra_piece ?? DEFAULT_FINANCE_SETTINGS.courier_extra_piece),
          cod_extra_fee: Number(financeRes.data.cod_extra_fee ?? DEFAULT_FINANCE_SETTINGS.cod_extra_fee),
          packaging_cost_per_order: Number(
            financeRes.data.packaging_cost_per_order ?? DEFAULT_FINANCE_SETTINGS.packaging_cost_per_order,
          ),
          default_tailoring_cost: Number(
            financeRes.data.default_tailoring_cost ?? DEFAULT_FINANCE_SETTINGS.default_tailoring_cost,
          ),
          updated_at: financeRes.data.updated_at,
        }
      : { ...DEFAULT_FINANCE_SETTINGS };

  return {
    supabaseConfigured: true,
    categories:
      categoriesRes.data && categoriesRes.data.length > 0
        ? categoriesRes.data
        : frontendCategoryRows,
    products,
    orders,
    coupons: couponsRes.data ?? [],
    auditLogs: auditRes.data ?? [],
    hero: { ...DEFAULT_HERO, ...(heroRes.data?.value ?? {}) },
    gallery: { ...DEFAULT_GALLERY, ...(galleryRes.data?.value ?? {}) },
    financeSettings,
  };
}

export async function upsertProductAction(
  accessToken: string | null | undefined,
  payload: {
    id?: string;
    slug: string;
    name: string;
    categories: CategorySlug[];
    subcategory?: string | null;
    colour: string;
    fabric: string;
    price_unstitched?: number | null;
    price_stitched?: number | null;
    was_price_unstitched?: number | null;
    was_price_stitched?: number | null;
    images: string[];
    pieces: string[];
    sizes: string[];
    tags: ("new" | "bestseller" | "festive")[];
    description: string;
    care?: string | null;
    stock: number;
    unstitched_stock?: number | null;
    size_stocks?: Record<string, number>;
    is_featured: boolean;
    is_active: boolean;
    /** Slug of the product this one is another colour of. */
    colour_of?: string | null;
    cost_unstitched?: number | null;
    cost_stitched?: number | null;
    variant_cost_overrides?: Record<string, number | null>;
  },
) {
  const admin = await assertConsoleAccess(accessToken);
  const supabase = getSupabaseAdmin(accessToken);
  const colourGroup = payload.colour_of ? await resolveColourGroup(supabase, payload.colour_of) : null;

  // Track any images removed from this product during edit to purge them from storage
  let removedImages: string[] = [];
  if (payload.id) {
    const { data: existingProd } = await supabase
      .from("products")
      .select("images")
      .eq("id", payload.id)
      .maybeSingle();

    const oldImages = Array.isArray(existingProd?.images) ? (existingProd.images as string[]) : [];
    const newImages = new Set(payload.images);
    removedImages = oldImages.filter((img) => !newImages.has(img));
  }

  const normalizedSizes =
    payload.sizes.length > 0 ? payload.sizes : [...SIZES];

  const unstitchedQty =
    payload.price_unstitched != null
      ? Math.max(0, Math.floor(Number(payload.unstitched_stock ?? 0)))
      : 0;

  const stitchedSizeTotal =
    payload.price_stitched != null
      ? normalizedSizes.reduce(
          (sum, sz) => sum + Math.max(0, Math.floor(Number(payload.size_stocks?.[sz] ?? 0))),
          0,
        )
      : 0;

  const hasVariantBreakdown =
    payload.unstitched_stock !== undefined || payload.size_stocks !== undefined;

  const computedTotalStock = hasVariantBreakdown
    ? unstitchedQty + stitchedSizeTotal
    : Math.max(0, Math.floor(payload.stock));

  const row = {
    slug: payload.slug.trim().toLowerCase(),
    name: payload.name.trim(),
    categories: payload.categories,
    subcategory: payload.subcategory?.trim() || null,
    colour: payload.colour.trim(),
    fabric: payload.fabric.trim(),
    price_unstitched: payload.price_unstitched ?? null,
    price_stitched: payload.price_stitched ?? null,
    was_price_unstitched: payload.was_price_unstitched ?? null,
    was_price_stitched: payload.was_price_stitched ?? null,
    images: payload.images,
    pieces: payload.pieces,
    sizes: normalizedSizes,
    tags: payload.tags,
    description: payload.description.trim(),
    care: payload.care?.trim() || null,
    stock: computedTotalStock,
    is_featured: payload.is_featured,
    is_active: payload.is_active,
    updated_at: new Date().toISOString(),
    ...(colourGroup ? { colour_group: colourGroup } : {}),
    ...(payload.id ? { id: payload.id } : {}),
  };

  const { data, error } = await supabase
    .from("products")
    .upsert(row, { onConflict: "slug" })
    .select("*")
    .single();

  if (error) throw new Error(error.message);

  // Sync per-option and per-size inventory rows in public.product_variants
  const desiredVariants: Array<{
    product_id: string;
    stitching: "unstitched" | "stitched";
    size: string;
    stock: number;
    is_active: boolean;
    sort_order: number;
  }> = [];

  if (payload.price_unstitched != null) {
    desiredVariants.push({
      product_id: data.id,
      stitching: "unstitched",
      size: "-",
      stock: unstitchedQty,
      is_active: true,
      sort_order: 0,
    });
  }

  if (payload.price_stitched != null) {
    normalizedSizes.forEach((sz, idx) => {
      desiredVariants.push({
        product_id: data.id,
        stitching: "stitched",
        size: sz,
        stock: Math.max(0, Math.floor(Number(payload.size_stocks?.[sz] ?? 0))),
        is_active: true,
        sort_order: idx + 1,
      });
    });
  }

  // Remove any obsolete variant rows for this product that are no longer active
  const { data: existingVariants } = await supabase
    .from("product_variants")
    .select("id, stitching, size")
    .eq("product_id", data.id);

  const desiredKeys = new Set(desiredVariants.map((v) => `${v.stitching}:${v.size}`));
  const obsoleteIds = (existingVariants ?? [])
    .filter((v: any) => !desiredKeys.has(`${v.stitching}:${v.size}`))
    .map((v: any) => v.id);

  if (obsoleteIds.length > 0) {
    await supabase.from("product_variants").delete().in("id", obsoleteIds);
  }

  if (desiredVariants.length > 0) {
    const { data: savedVariants, error: varErr } = await supabase
      .from("product_variants")
      .upsert(desiredVariants, { onConflict: "product_id,stitching,size" })
      .select("id, stitching, size");
    if (varErr) throw new Error(varErr.message);

    // Sync admin-only variant cost overrides when provided
    if (payload.variant_cost_overrides !== undefined && savedVariants) {
      const toUpsert: Array<{ variant_id: string; product_id: string; cost_override: number; updated_at: string }> = [];
      const toDeleteIds: string[] = [];
      const nowIso = new Date().toISOString();

      for (const sv of savedVariants as Array<{ id: string; stitching: string; size: string }>) {
        const key = `${sv.stitching}:${sv.size}`;
        const rawCost = payload.variant_cost_overrides[key];
        if (rawCost != null && Number.isFinite(Number(rawCost)) && Number(rawCost) >= 0) {
          toUpsert.push({
            variant_id: sv.id,
            product_id: data.id,
            cost_override: Number(rawCost),
            updated_at: nowIso,
          });
        } else {
          toDeleteIds.push(sv.id);
        }
      }

      if (toUpsert.length > 0) {
        await supabase.from("product_variant_costs").upsert(toUpsert, { onConflict: "variant_id" });
      }
      if (toDeleteIds.length > 0) {
        await supabase.from("product_variant_costs").delete().in("variant_id", toDeleteIds);
      }
    }
  }

  // Sync admin-only product costs when provided
  if (payload.cost_unstitched !== undefined || payload.cost_stitched !== undefined) {
    const cu =
      payload.price_unstitched != null &&
      payload.cost_unstitched != null &&
      Number.isFinite(Number(payload.cost_unstitched)) &&
      Number(payload.cost_unstitched) >= 0
        ? Number(payload.cost_unstitched)
        : null;
    const cs =
      payload.price_stitched != null &&
      payload.cost_stitched != null &&
      Number.isFinite(Number(payload.cost_stitched)) &&
      Number(payload.cost_stitched) >= 0
        ? Number(payload.cost_stitched)
        : null;

    const { error: costErr } = await supabase.from("product_costs").upsert(
      {
        product_id: data.id,
        cost_unstitched: cu,
        cost_stitched: cs,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "product_id" },
    );
    if (costErr && costErr.code !== "42P01" && costErr.code !== "PGRST205") {
      console.warn("[admin] Failed to save product_costs:", costErr.message);
    }
  }

  await logAuditEvent({
    userId: admin.userId,
    action: "upsert_product",
    entityType: "product",
    entityId: data.id,
    details: {
      slug: data.slug,
      stock: computedTotalStock,
      unstitched_stock: payload.price_unstitched != null ? unstitchedQty : null,
      size_stocks: payload.price_stitched != null ? payload.size_stocks : null,
    },
    accessToken,
  });

  // Immediately purge removed photos from Supabase Storage
  if (removedImages.length > 0) {
    const pathsToRemove = removedImages
      .map(getStoragePath)
      .filter((p): p is string => Boolean(p));

    if (pathsToRemove.length > 0) {
      await supabase.storage.from("product-images").remove(withVariantPaths(pathsToRemove));
    }
  }


  revalidateCatalogCache([data.slug], data.categories);
  return data;
}

const bulkText = (max: number) => z.string().trim().max(max);
const bulkAmount = z.number().finite().min(0).max(99_999_999);
const bulkList = z.object({ add: z.array(bulkText(80).min(1)).max(50), remove: z.array(bulkText(80).min(1)).max(50) });
const bulkEditSchema = z.object({
  ids: z.array(z.string().min(1).max(64)).min(1).max(300),
  changes: z.strictObject({
    name: bulkText(200).min(2).optional(),
    description: bulkText(5000).optional(),
    fabric: bulkText(120).optional(),
    care: bulkText(500).min(1).nullable().optional(),
    subcategory: bulkText(80).min(1).nullable().optional(),
    price_unstitched: bulkAmount.positive().optional(),
    price_stitched: bulkAmount.positive().optional(),
    was_price_unstitched: bulkAmount.positive().nullable().optional(),
    was_price_stitched: bulkAmount.positive().nullable().optional(),
    cost_unstitched: bulkAmount.nullable().optional(),
    cost_stitched: bulkAmount.nullable().optional(),
    categories: bulkList.optional(),
    tags: z.object({ add: z.array(z.enum(["new", "bestseller", "festive"])), remove: z.array(z.enum(["new", "bestseller", "festive"])) }).optional(),
    pieces: bulkList.optional(),
    is_active: z.boolean().optional(),
    is_featured: z.boolean().optional(),
    stock: z.record(z.string().min(1).max(20), z.number().int().min(0).max(100_000)).optional(),
  }),
});

/**
 * Changes the same details on many products. Writes only the columns that change, so photos and
 * stock sold in the meantime are never overwritten by what the phone had loaded.
 */
export async function bulkUpdateProductsAction(
  accessToken: string | null | undefined,
  input: { ids: string[]; changes: BulkChanges },
): Promise<{ ok: true } | { ok: false; error: string }> {
  const admin = await assertConsoleAccess(accessToken);
  const parsed = bulkEditSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Some of those details aren't valid. Check them and try again." };

  const ids = [...new Set(parsed.data.ids)];
  const changes: BulkChanges = parsed.data.changes;
  const supabase = getSupabaseAdmin(accessToken);

  const { data: rows, error } = await supabase
    .from("products")
    .select(
      "id, slug, name, description, fabric, care, subcategory, categories, tags, pieces, sizes, price_unstitched, price_stitched, was_price_unstitched, was_price_stitched, is_active, is_featured",
    )
    .in("id", ids);
  if (error) return { ok: false, error: "The products couldn't be loaded. Nothing was changed." };
  if (rows.length !== ids.length) return { ok: false, error: "Some of these colours were deleted. Go back and try again. Nothing was changed." };

  for (const row of rows) {
    const problem = bulkProblem(row, changes);
    if (problem) return { ok: false, error: `${problem.message} Nothing was changed.` };
  }

  const updatedAt = new Date().toISOString();
  const failures: string[] = [];

  // Colours of one item mostly get the same new values, so they share an update.
  const byPatch = new Map<string, { patch: BulkPatch; ids: string[] }>();
  for (const row of rows) {
    const patch = bulkPatch(row, changes);
    if (Object.keys(patch).length === 0) continue;
    const key = JSON.stringify(patch);
    const same = byPatch.get(key);
    if (same) same.ids.push(row.id);
    else byPatch.set(key, { patch, ids: [row.id] });
  }
  const updates = [...byPatch.values()];
  for (let i = 0; i < updates.length; i += 10) {
    const results = await Promise.all(
      updates.slice(i, i + 10).map((u) => supabase.from("products").update({ ...u.patch, updated_at: updatedAt }).in("id", u.ids).select("id")),
    );
    results.forEach((r, n) => {
      if (r.error) failures.push(r.error.message);
      else if (r.data.length !== updates[i + n].ids.length) failures.push("Some products were not updated");
    });
  }

  if (changes.stock) {
    const stock = changes.stock;
    // The database keeps each product's total in step with these rows.
    const variants = rows.flatMap((row) => {
      const sizes: string[] = row.sizes?.length ? row.sizes : [...SIZES];
      return [
        ...(row.price_unstitched != null && stock[UNSTITCHED_STOCK] !== undefined
          ? [{ product_id: row.id, stitching: "unstitched", size: "-", stock: stock[UNSTITCHED_STOCK], is_active: true, sort_order: 0 }]
          : []),
        ...(row.price_stitched != null
          ? sizes.flatMap((size, i) =>
              stock[size] !== undefined ? [{ product_id: row.id, stitching: "stitched", size, stock: stock[size], is_active: true, sort_order: i + 1 }] : [],
            )
          : []),
      ];
    });
    if (variants.length > 0) {
      const { error: stockError } = await supabase.from("product_variants").upsert(variants, { onConflict: "product_id,stitching,size" });
      if (stockError) failures.push(stockError.message);
    }
  }

  for (const way of ["unstitched", "stitched"] as const) {
    const cost = changes[`cost_${way}`];
    if (cost === undefined) continue;
    const costs = rows
      .filter((row) => row[`price_${way}`] != null)
      .map((row) => ({ product_id: row.id, [`cost_${way}`]: cost, updated_at: updatedAt }));
    if (costs.length === 0) continue;
    const { error: costError } = await supabase.from("product_costs").upsert(costs, { onConflict: "product_id" });
    if (costError) failures.push(costError.message);
  }

  await logAuditEvent({
    userId: admin.userId,
    action: "bulk_edit_products",
    entityType: "product",
    details: { name: `${changes.name ?? rows[0].name} (${rows.length} colours)`, slugs: rows.map((r) => r.slug), changes, failed: failures.length > 0 },
    accessToken,
  });

  const categories = new Set([...rows.flatMap((r) => (r.categories ?? []) as string[]), ...(changes.categories?.add ?? [])]);
  revalidateCatalogCache(rows.map((r) => r.slug), [...categories]);

  if (failures.length > 0) {
    console.error("[admin] Bulk edit partly failed:", failures);
    return { ok: false, error: "Some changes didn't save. Check the colours, then save again." };
  }
  return { ok: true };
}

export async function deleteProductAction(
  accessToken: string | null | undefined,
  productId: string,
) {
  const admin = await assertConsoleAccess(accessToken);
  const supabase = getSupabaseAdmin(accessToken);

  const { data, error } = await supabase
    .from("products")
    .delete()
    .eq("id", productId)
    .select("id, slug, name, categories, images")
    .single();

  if (error) throw new Error(error.message);

  // Immediately purge all product images from Supabase Storage
  if (Array.isArray(data.images) && data.images.length > 0) {
    const pathsToRemove = (data.images as string[])
      .map(getStoragePath)
      .filter((p): p is string => Boolean(p));

    if (pathsToRemove.length > 0) {
      await supabase.storage.from("product-images").remove(withVariantPaths(pathsToRemove));
    }
  }

  await logAuditEvent({
    userId: admin.userId,
    action: "delete_product",
    entityType: "product",
    entityId: data.id,
    details: { name: data.name, slug: data.slug },
    accessToken,
  });
  // If the deleted product was selected as homepage hero, reset it
  const { data: heroRow } = await supabase
    .from("site_settings")
    .select("value")
    .eq("key", "hero")
    .maybeSingle();

  if (heroRow?.value && (heroRow.value as { productSlug?: string }).productSlug === data.slug) {
    await supabase
      .from("site_settings")
      .update({
        value: {
          ...(heroRow.value as object),
          productSlug: null,
          imageUrl: null,
        },
        updated_at: new Date().toISOString(),
      })
      .eq("key", "hero");
    refreshHeroCache();
  }


  revalidateCatalogCache([data.slug], data.categories);
  return { success: true };
}

export async function updateOrderStatusAction(
  accessToken: string | null | undefined,
  params: {
    orderId: string;
    nextStatus:
      | "pending"
      | "awaiting_bank_slip"
      | "confirmed"
      | "shipped"
      | "delivered"
      | "cancelled"
      | "processing_failed";
  },
) {
  const admin = await assertConsoleAccess(accessToken);
  const supabase = getSupabaseAdmin(accessToken);
  const { data: order, error: fetchErr } = await supabase
    .from("orders")
    .select("*, order_items(*)")
    .eq("id", params.orderId)
    .single();

  if (fetchErr || !order) throw new Error("Order not found.");
  const prevStatus: string = order.status;
  if (prevStatus === params.nextStatus) return order;

  const activeStatuses = ["pending", "awaiting_bank_slip", "confirmed", "shipped", "payment_pending"];
  if (params.nextStatus === "cancelled" && activeStatuses.includes(prevStatus)) {
    const stockItems: StockItem[] = (order.order_items ?? [])
      .map((item: any) =>
        item.variant_id
          ? {
              id: item.variant_id,
              quantity: Number(item.quantity),
              table: "product_variants" as const,
              slug: item.product_slug,
            }
          : item.product_id
            ? {
                id: item.product_id,
                quantity: Number(item.quantity),
                table: "products" as const,
                slug: item.product_slug,
              }
            : null,
      )
      .filter((x: StockItem | null): x is StockItem => x !== null);

    if (stockItems.length > 0) {
      await restoreStock(stockItems);
      revalidateCatalogCache(stockItems.map((s) => s.slug));
    }

    if (order.coupon_code) {
      await supabase.rpc("decrement_coupon_usage", { p_code: order.coupon_code });
    }
  }

  const confirmingBankOrder =
    order.payment_method === "bank" &&
    ["confirmed", "shipped", "delivered"].includes(params.nextStatus);
  const nowIso = new Date().toISOString();

  const updatePayload: Record<string, unknown> = {
    status: params.nextStatus,
    stock_reserved: params.nextStatus === "cancelled" ? false : order.stock_reserved,
    updated_at: nowIso,
  };
  if (confirmingBankOrder && !order.payment_proof_confirmed_at) {
    updatePayload.payment_proof_confirmed_at = nowIso;
  }

  let { data: updated, error: updateErr } = await supabase
    .from("orders")
    .update(updatePayload)
    .eq("id", params.orderId)
    .select("*")
    .single();

  if (updateErr?.code === "42703" && "payment_proof_confirmed_at" in updatePayload) {
    delete updatePayload.payment_proof_confirmed_at;
    ({ data: updated, error: updateErr } = await supabase
      .from("orders")
      .update(updatePayload)
      .eq("id", params.orderId)
      .select("*")
      .single());
  }

  if (updateErr) throw new Error(updateErr.message);

  if (["confirmed", "shipped", "delivered"].includes(params.nextStatus)) {
    after(() => purgeExpiredPaymentProofs().catch(() => {}));
  }

  await logAuditEvent({
    userId: admin.userId,
    action: "update_order_status",
    entityType: "order",
    entityId: params.orderId,
    details: { order_number: order.order_number, from: prevStatus, to: params.nextStatus },
    accessToken,
  });

  if (order.email) {
    after(() =>
      notifyOrderStatus(order.id, params.nextStatus).catch((e) => console.error("[order] Status email failed:", e)),
    );
  }

  return updated;
}

export async function recordBankDepositAction(
  accessToken: string | null | undefined,
  params: {
    orderId: string;
    depositAmount: number;
    slipReference: string;
    depositNote?: string | null;
    confirmOrder?: boolean;
  },
) {
  const admin = await assertConsoleAccess(accessToken);
  const supabase = getSupabaseAdmin(accessToken);
  const { data: order } = await supabase
    .from("orders")
    .select("*")
    .eq("id", params.orderId)
    .single();
  if (!order) throw new Error("Order not found.");

  const orderTotal = Number(order.total ?? 0);
  if (params.depositAmount < 0 || params.depositAmount > orderTotal) {
    throw new Error(`Deposit amount must be between Rs. 0 and Rs. ${orderTotal.toLocaleString("en-LK")}.`);
  }

  const nextStatus = params.confirmOrder ? "confirmed" : order.status;
  const nowIso = new Date().toISOString();

  const depositUpdatePayload: Record<string, unknown> = {
    advance_deposit: Math.max(0, params.depositAmount),
    bank_slip_reference: params.slipReference.trim() || null,
    advance_deposit_note: params.depositNote?.trim() || null,
    advance_deposit_at: nowIso,
    status: nextStatus,
    updated_at: nowIso,
  };
  if (params.confirmOrder && order.payment_method === "bank" && !order.payment_proof_confirmed_at) {
    depositUpdatePayload.payment_proof_confirmed_at = nowIso;
  }

  let { data: updated, error } = await supabase
    .from("orders")
    .update(depositUpdatePayload)
    .eq("id", params.orderId)
    .select("*")
    .single();

  if (error?.code === "42703" && "payment_proof_confirmed_at" in depositUpdatePayload) {
    delete depositUpdatePayload.payment_proof_confirmed_at;
    ({ data: updated, error } = await supabase
      .from("orders")
      .update(depositUpdatePayload)
      .eq("id", params.orderId)
      .select("*")
      .single());
  }

  if (error) throw new Error(error.message);

  await logAuditEvent({
    userId: admin.userId,
    action: "record_bank_slip",
    entityType: "order",
    entityId: params.orderId,
    details: {
      order_number: order.order_number,
      depositAmount: params.depositAmount,
      slipReference: params.slipReference,
      depositNote: params.depositNote ?? null,
      status: nextStatus,
    },
    accessToken,
  });

  if (params.confirmOrder) {
    after(() => purgeExpiredPaymentProofs().catch(() => {}));
  }

  if (order.email) {
    if (order.payment_method === "bank" && params.confirmOrder && order.status !== "confirmed") {
      after(() =>
        notifyOrderStatus(order.id, "confirmed").catch((e) => console.error("[order] Confirm email failed:", e)),
      );
    } else if (order.payment_method === "cod" && params.depositAmount > 0) {
      after(() =>
        notifyCodDepositReceived(order.id).catch((e) => console.error("[order] Deposit email failed:", e)),
      );
    }
  }

  return updated;
}

export async function refundOrderAction(
  accessToken: string | null | undefined,
  params: {
    orderId: string;
    refundAmount: number;
    reason: string;
  },
) {
  const admin = await assertConsoleAccess(accessToken);
  const supabase = getSupabaseAdmin(accessToken);
  const { data: order } = await supabase
    .from("orders")
    .select("*, order_items(*)")
    .eq("id", params.orderId)
    .single();

  if (!order) throw new Error("Order not found.");

  const existingRefund = Number(order.refund_amount ?? 0);
  const newRefundTotal = existingRefund + Number(params.refundAmount);
  const orderTotal = Number(order.total);

  if (params.refundAmount <= 0 || newRefundTotal > orderTotal) {
    throw new Error(`Refund amount cannot exceed remaining order total (${orderTotal - existingRefund}).`);
  }

  const isFullRefund = newRefundTotal >= orderTotal;
  const nextStatus = isFullRefund ? "refunded" : "partially_refunded";

  if (isFullRefund && order.status !== "cancelled" && order.status !== "refunded") {
    const stockItems: StockItem[] = (order.order_items ?? [])
      .map((item: any) =>
        item.variant_id
          ? {
              id: item.variant_id,
              quantity: Number(item.quantity),
              table: "product_variants" as const,
              slug: item.product_slug,
            }
          : item.product_id
            ? {
                id: item.product_id,
                quantity: Number(item.quantity),
                table: "products" as const,
                slug: item.product_slug,
              }
            : null,
      )
      .filter((x: StockItem | null): x is StockItem => x !== null);

    if (stockItems.length > 0) {
      await restoreStock(stockItems);
      revalidateCatalogCache(stockItems.map((s) => s.slug));
    }

    if (order.coupon_code) {
      await supabase.rpc("decrement_coupon_usage", { p_code: order.coupon_code });
    }
  }

  const { data: updated, error } = await supabase
    .from("orders")
    .update({
      refund_amount: newRefundTotal,
      refund_reason: params.reason.trim() || null,
      refunded_at: new Date().toISOString(),
      status: nextStatus,
      updated_at: new Date().toISOString(),
    })
    .eq("id", params.orderId)
    .select("*")
    .single();

  if (error) throw new Error(error.message);

  await logAuditEvent({
    userId: admin.userId,
    action: "refund_order",
    entityType: "order",
    entityId: params.orderId,
    details: {
      order_number: order.order_number,
      refunded: params.refundAmount,
      totalRefunded: newRefundTotal,
      status: nextStatus,
    },
    accessToken,
  });

  return updated;
}

const couponInputSchema = z
  .object({
    id: z.string().uuid().optional(),
    code: z
      .string()
      .trim()
      .min(2, "Promo code must be at least 2 characters.")
      .max(40, "Promo code cannot exceed 40 characters.")
      .regex(/^[A-Za-z0-9_-]+$/, "Promo code can only contain letters, numbers, hyphens, and underscores."),
    discount_type: z.enum(["percentage", "fixed", "free_delivery"]),
    discount_value: z.number().min(0, "Discount value cannot be negative."),
    min_order_value: z.number().min(0, "Minimum order value cannot be negative."),
    max_discount_amount: z.number().min(0).optional().nullable(),
    max_uses: z.number().int().min(1).optional().nullable(),
    expires_at: z.string().optional().nullable(),
    is_active: z.boolean(),
    is_public: z.boolean().optional().default(true),
    first_order_only: z.boolean(),
    exclude_sale_items: z.boolean().optional().default(false),
    allowed_categories: z.array(z.string()).default([]),
    allowed_subcategories: z.array(z.string()).default([]),
  })
  .refine(
    (c) => c.discount_type !== "percentage" || (c.discount_value > 0 && c.discount_value <= 100),
    {
      message: "Percentage discount must be between 1% and 100%.",
      path: ["discount_value"],
    },
  );

export async function upsertCouponAction(
  accessToken: string | null | undefined,
  rawPayload: z.input<typeof couponInputSchema>,
) {
  const admin = await assertConsoleAccess(accessToken);
  const payload = couponInputSchema.parse(rawPayload);
  const supabase = getSupabaseAdmin(accessToken);

  const row = {
    code: payload.code.trim().toUpperCase(),
    discount_type: payload.discount_type,
    discount_value:
      payload.discount_type === "free_delivery" ? 0 : Math.max(0, payload.discount_value),
    min_order_value: Math.max(0, payload.min_order_value),
    max_discount_amount:
      payload.max_discount_amount && payload.max_discount_amount > 0
        ? payload.max_discount_amount
        : null,
    max_uses: payload.max_uses && payload.max_uses > 0 ? Math.floor(payload.max_uses) : null,
    expires_at: payload.expires_at ? new Date(payload.expires_at).toISOString() : null,
    is_active: payload.is_active,
    is_public: payload.is_public ?? true,
    first_order_only: payload.first_order_only,
    exclude_sale_items: payload.exclude_sale_items ?? false,
    allowed_categories: payload.allowed_categories,
    allowed_subcategories: payload.allowed_subcategories,
    updated_at: new Date().toISOString(),
    ...(payload.id ? { id: payload.id } : {}),
  };

  const { data, error } = await supabase
    .from("coupons")
    .upsert(row, { onConflict: "code" })
    .select("*")
    .single();

  if (error) throw new Error(error.message);

  await logAuditEvent({
    userId: admin.userId,
    action: "upsert_coupon",
    entityType: "coupon",
    entityId: data.id,
    details: {
      code: data.code,
      discount_type: data.discount_type,
      discount_value: data.discount_value,
      is_public: data.is_public,
      first_order_only: data.first_order_only,
    },
    accessToken,
  });

  return data;
}

export async function deleteCouponAction(
  accessToken: string | null | undefined,
  couponIdOrCode: string,
) {
  const admin = await assertConsoleAccess(accessToken);
  const supabase = getSupabaseAdmin(accessToken);

  const identifier = couponIdOrCode?.trim();
  if (!identifier) {
    throw new Error("Coupon identifier is required.");
  }

  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(identifier);

  const selectQuery = supabase.from("coupons").select("id, code");
  const { data: existing, error: selectErr } = isUuid
    ? await selectQuery.eq("id", identifier).maybeSingle()
    : await selectQuery.eq("code", identifier.toUpperCase()).maybeSingle();

  if (selectErr) throw new Error(selectErr.message);

  const targetId = existing?.id ?? (isUuid ? identifier : null);
  const targetCode = existing?.code ?? identifier.toUpperCase();

  const deleteQuery = supabase.from("coupons").delete();
  const { error } = targetId
    ? await deleteQuery.eq("id", targetId)
    : await deleteQuery.eq("code", targetCode);

  if (error) throw new Error(error.message);

  await logAuditEvent({
    userId: admin.userId,
    action: "delete_coupon",
    entityType: "coupon",
    entityId: targetId ?? identifier,
    details: { code: targetCode },
    accessToken,
  });

  return { ok: true };
}


const categoryInputSchema = z.object({
  id: z.string().uuid().optional(),
  slug: z
    .string()
    .trim()
    .min(2)
    .max(50)
    .regex(/^[a-z0-9-]+$/, "Category slug must be lowercase letters, numbers, and hyphens."),
  name: z.string().trim().min(2).max(80),
  nav_group: z.enum(["Everyday", "Special", "More"]).default("Everyday"),
  subcategories: z.array(z.string()).default([]),
  description: z.string().trim().default(""),
  image_url: z.string().trim().default(""),
  sort_order: z.number().int().min(0).default(0),
  is_active: z.boolean().default(true),
});

export async function upsertCategoryAction(
  accessToken: string | null | undefined,
  rawPayload: z.input<typeof categoryInputSchema>,
) {
  const admin = await assertConsoleAccess(accessToken);
  const payload = categoryInputSchema.parse(rawPayload);
  const supabase = getSupabaseAdmin(accessToken);

  const row = {
    slug: payload.slug,
    name: payload.name,
    nav_group: payload.nav_group,
    subcategories: payload.subcategories.map((s) => s.trim()).filter(Boolean),
    description: payload.description,
    image_url: payload.image_url,
    sort_order: payload.sort_order,
    is_active: payload.is_active,
    ...(payload.id ? { id: payload.id } : {}),
  };

  // Check if old category image is being replaced
  const { data: existingCat } = await supabase
    .from("categories")
    .select("image_url")
    .eq("slug", payload.slug)
    .maybeSingle();

  const { data, error } = await supabase
    .from("categories")
    .upsert(row, { onConflict: "slug" })
    .select("*")
    .single();

  if (error) throw new Error(error.message);

  if (existingCat?.image_url && existingCat.image_url !== payload.image_url) {
    const oldPath = getStoragePath(existingCat.image_url);
    if (oldPath) {
      await supabase.storage.from("product-images").remove(withVariantPaths([oldPath]));
    }
  }

  await logAuditEvent({
    userId: admin.userId,
    action: "upsert_category",
    entityType: "category",
    entityId: data.id,
    details: { slug: data.slug, name: data.name, subcategories: data.subcategories },
    accessToken,
  });

  revalidateCatalogCache([], [data.slug]);
  refreshCategoriesCache();
  return data;
}

export async function reorderCategoriesAction(
  accessToken: string | null | undefined,
  rawSlugs: string[],
) {
  const admin = await assertConsoleAccess(accessToken);
  const slugs = z.array(z.string().trim().min(2).max(50)).min(1).max(200).parse(rawSlugs);
  const supabase = getSupabaseAdmin(accessToken);

  const results = await Promise.all(
    slugs.map((slug, i) => supabase.from("categories").update({ sort_order: i + 1 }).eq("slug", slug)),
  );
  const failed = results.find((r) => r.error);
  if (failed?.error) throw new Error(failed.error.message);

  await logAuditEvent({
    userId: admin.userId,
    action: "reorder_categories",
    entityType: "category",
    entityId: null,
    details: { order: slugs },
    accessToken,
  });

  refreshCategoriesCache();
  return slugs;
}

const heroInputSchema = z.object({
  productSlug: z.string().trim().min(1).max(200).nullable(),
  imageUrl: z.string().trim().url().nullable(),
  seasonText: z.string().trim().max(HERO_SEASON_MAX),
});

export async function updateHeroAction(
  accessToken: string | null | undefined,
  rawPayload: z.input<typeof heroInputSchema>,
) {
  const admin = await assertConsoleAccess(accessToken);
  const value = heroInputSchema.parse(rawPayload);
  const supabase = getSupabaseAdmin(accessToken);

  const { error } = await supabase
    .from("site_settings")
    .upsert({ key: "hero", value, updated_at: new Date().toISOString() }, { onConflict: "key" });

  if (error) {
    throw new Error(
      error.code === "PGRST205" || error.code === "42P01"
        ? "Homepage settings aren't set up yet. Run the latest database update, then try again."
        : error.message,
    );
  }

  await logAuditEvent({
    userId: admin.userId,
    action: "update_hero",
    entityType: "site_settings",
    entityId: null,
    details: { slug: value.productSlug ?? "newest product", seasonText: value.seasonText },
    accessToken,
  });

  refreshHeroCache();
  return value;
}

const galleryInputSchema = z.object({
  tiles: z.array(z.string().trim().url().nullable()).length(GALLERY_SIZE),
});

export async function updateGalleryAction(
  accessToken: string | null | undefined,
  rawPayload: z.input<typeof galleryInputSchema>,
) {
  const admin = await assertConsoleAccess(accessToken);
  const value = galleryInputSchema.parse(rawPayload);
  const supabase = getSupabaseAdmin(accessToken);

  const { error } = await supabase
    .from("site_settings")
    .upsert({ key: "gallery", value, updated_at: new Date().toISOString() }, { onConflict: "key" });

  if (error) throw new Error(error.message);

  await logAuditEvent({
    userId: admin.userId,
    action: "update_gallery",
    entityType: "site_settings",
    entityId: null,
    details: { photos: value.tiles.filter(Boolean).length },
    accessToken,
  });

  refreshGalleryCache();
  return value;
}


export async function uploadProductImageAction(
  accessToken: string | null | undefined,
  formData: FormData,
): Promise<{ ok: boolean; url?: string; error?: string }> {
  try {
    await assertConsoleAccess(accessToken);
    const file = formData.get("file");
    const rawFolder = String(formData.get("folder") || "products");
    const folder = rawFolder.replace(/[^a-zA-Z0-9_-]/g, "") || "products";

    if (!file || !(file instanceof Blob)) {
      return { ok: false, error: "No image file provided." };
    }

    const rawBuffer = Buffer.from(await file.arrayBuffer());
    if (rawBuffer.length === 0) {
      return { ok: false, error: "The provided file is empty." };
    }

    const originalName = file instanceof File ? file.name : "upload.jpg";
    const baseName =
      originalName
        .replace(/\.[^/.]+$/, "")
        .replace(/[^a-zA-Z0-9._-]/g, "-")
        .slice(0, 60) || "photo";

    const mime = (file.type || "").toLowerCase();

    let outputBuffer: Buffer;
    let extension = "webp";
    let contentType = "image/webp";

    if (mime === "image/svg+xml") {
      outputBuffer = rawBuffer;
      extension = "svg";
      contentType = "image/svg+xml";
    } else if (mime === "image/gif") {
      outputBuffer = rawBuffer;
      extension = "gif";
      contentType = "image/gif";
    } else {
      // Use sharp to auto-orient, constrain dimensions, and compress to WebP
      outputBuffer = await sharp(rawBuffer)
        .rotate() // auto-orient based on EXIF tag (critical for iPhone camera photos)
        .resize({
          width: 1200,
          height: 1600,
          fit: "inside",
          withoutEnlargement: true,
        })
        .webp({ quality: 82, effort: 4 })
        .toBuffer();
    }

    const path = `${folder}/${Date.now()}-${baseName}.${extension}`;
    const supabase = getSupabaseAdmin();

    const { error: uploadError } = await supabase.storage
      .from("product-images")
      .upload(path, outputBuffer, {
        contentType,
        cacheControl: "31536000",
        upsert: false,
      });

    if (uploadError) {
      return { ok: false, error: uploadError.message };
    }

    // Smaller copies for thumbnails and phone grids. The store falls back to the original if one is missing.
    if (hasVariants(path)) {
      await Promise.all(
        IMAGE_VARIANT_WIDTHS.map(async (width) => {
          const small = await sharp(outputBuffer).resize({ width, withoutEnlargement: true }).webp({ quality: 80 }).toBuffer();
          await supabase.storage
            .from("product-images")
            .upload(variantPath(path, width), small, { contentType: "image/webp", cacheControl: "31536000", upsert: true });
        }),
      ).catch((err) => console.error("[upload] Smaller copies failed:", err));
    }

    const url = buildImageUrl(path);
    return { ok: true, url };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "Image upload failed.";
    return { ok: false, error: message };
  }
}
