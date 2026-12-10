#!/usr/bin/env node

/**
 * Imports product & variant costs from CSV into admin-only tables (product_costs, product_variant_costs),
 * and optionally backfills missing order_item_costs snapshots for historical orders.
 *
 * Usage:
 *   npm run costs:seed -- --dry-run
 *   npm run costs:seed -- --file scripts/exports/almera-product-costs.csv
 *   npm run costs:seed -- --backfill-orders
 */

import { createClient } from "@supabase/supabase-js";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

function loadEnv() {
  const envPath = resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, "utf-8").split("\n")) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) process.env[key] = val;
  }
}

loadEnv();

function argValue(flag) {
  const idx = process.argv.indexOf(flag);
  return idx >= 0 && idx + 1 < process.argv.length ? process.argv[idx + 1] : null;
}

const dryRun = process.argv.includes("--dry-run");
const backfillOrders = process.argv.includes("--backfill-orders");
const filePath = resolve(
  process.cwd(),
  argValue("--file") || "scripts/exports/almera-product-costs.csv",
);

const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceKey) {
  console.error("Missing SUPABASE_URL / NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});

function parseCsv(text) {
  const clean = text.replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(cell);
      cell = "";
    } else if (ch === "\n") {
      row.push(cell.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += ch;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell.replace(/\r$/, ""));
    rows.push(row);
  }
  return rows.filter((r) => r.some((c) => c.trim() !== ""));
}

async function seedFromCsv() {
  if (!existsSync(filePath)) {
    console.log(`CSV file not found at ${filePath}. Skipping CSV seed.`);
    return;
  }

  const parsed = parseCsv(readFileSync(filePath, "utf-8"));
  if (parsed.length < 2) {
    console.log("CSV has no data rows.");
    return;
  }

  const headers = parsed[0].map((h) => h.trim().toLowerCase());
  const idxSlug = headers.indexOf("product_slug");
  const idxStitch = headers.indexOf("variant_stitching");
  const idxSize = headers.indexOf("variant_size");
  const idxCost = headers.indexOf("current_cost");

  if (idxSlug < 0 || idxStitch < 0 || idxCost < 0) {
    throw new Error("CSV must include product_slug, variant_stitching, and current_cost columns.");
  }

  const { data: products, error: prodErr } = await supabase
    .from("products")
    .select("id, slug, product_variants(id, stitching, size)");
  if (prodErr) throw new Error(prodErr.message);

  const productBySlug = new Map();
  for (const p of products ?? []) {
    productBySlug.set(p.slug, p);
  }

  const productCostsAgg = new Map();
  const variantCostUpdates = [];
  let skipped = 0;

  for (let i = 1; i < parsed.length; i++) {
    const r = parsed[i];
    const slug = (r[idxSlug] ?? "").trim();
    const stitching = (r[idxStitch] ?? "").trim().toLowerCase();
    const size = idxSize >= 0 ? (r[idxSize] ?? "").trim() : "ALL";
    const rawCost = (r[idxCost] ?? "").trim();
    if (!slug || rawCost === "") continue;

    const cost = Number(rawCost);
    if (!Number.isFinite(cost) || cost < 0) {
      console.warn(`Row ${i + 1}: invalid cost "${rawCost}" for ${slug}, skipping.`);
      skipped++;
      continue;
    }

    const prod = productBySlug.get(slug);
    if (!prod) {
      console.warn(`Row ${i + 1}: product "${slug}" not found, skipping.`);
      skipped++;
      continue;
    }

    if (stitching === "unstitched") {
      const cur = productCostsAgg.get(prod.id) ?? { product_id: prod.id };
      cur.cost_unstitched = cost;
      productCostsAgg.set(prod.id, cur);
    } else if (stitching === "stitched" && (size === "" || size.toUpperCase() === "ALL")) {
      const cur = productCostsAgg.get(prod.id) ?? { product_id: prod.id };
      cur.cost_stitched = cost;
      productCostsAgg.set(prod.id, cur);
    } else if (stitching === "stitched") {
      const variant = (prod.product_variants ?? []).find(
        (v) => v.stitching === "stitched" && v.size === size,
      );
      if (!variant) {
        console.warn(`Row ${i + 1}: variant ${slug} (${stitching}/${size}) not found, skipping.`);
        skipped++;
        continue;
      }
      variantCostUpdates.push({
        variant_id: variant.id,
        product_id: prod.id,
        cost_override: cost,
        updated_at: new Date().toISOString(),
      });
    }
  }

  const productRows = Array.from(productCostsAgg.values()).map((r) => ({
    ...r,
    updated_at: new Date().toISOString(),
  }));

  console.log(
    `[costs:seed] ${dryRun ? "(DRY RUN) " : ""}Prepared ${productRows.length} product cost rows, ${variantCostUpdates.length} variant overrides, ${skipped} skipped.`,
  );

  if (dryRun) return;

  if (productRows.length > 0) {
    const { error } = await supabase
      .from("product_costs")
      .upsert(productRows, { onConflict: "product_id" });
    if (error) throw new Error(`Failed upserting product_costs: ${error.message}`);
  }

  if (variantCostUpdates.length > 0) {
    const { error } = await supabase
      .from("product_variant_costs")
      .upsert(variantCostUpdates, { onConflict: "variant_id" });
    if (error) throw new Error(`Failed upserting product_variant_costs: ${error.message}`);
  }
}

async function runBackfillOrders() {
  console.log(`[costs:seed] ${dryRun ? "(DRY RUN) " : ""}Scanning order_items missing cost snapshots...`);

  const [pCostRes, vCostRes] = await Promise.all([
    supabase.from("product_costs").select("product_id, cost_unstitched, cost_stitched"),
    supabase.from("product_variant_costs").select("variant_id, cost_override"),
  ]);
  if (pCostRes.error) throw new Error(pCostRes.error.message);
  if (vCostRes.error) throw new Error(vCostRes.error.message);

  const pCostMap = new Map();
  for (const r of pCostRes.data ?? []) pCostMap.set(r.product_id, r);
  const vCostMap = new Map();
  for (const r of vCostRes.data ?? []) vCostMap.set(r.variant_id, r.cost_override);

  const existingSnapIds = new Set();
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase
      .from("order_item_costs")
      .select("order_item_id")
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    for (const row of data ?? []) existingSnapIds.add(row.order_item_id);
    if ((data ?? []).length < 1000) break;
  }

  const toInsert = [];
  for (let from = 0; ; from += 500) {
    const { data: items, error } = await supabase
      .from("order_items")
      .select("id, order_id, product_id, variant_id, stitching")
      .range(from, from + 499);
    if (error) throw new Error(error.message);

    for (const it of items ?? []) {
      if (existingSnapIds.has(it.id)) continue;
      const vCost = it.variant_id ? vCostMap.get(it.variant_id) : null;
      const pCost = it.product_id ? pCostMap.get(it.product_id) : null;
      let resolved = null;
      if (vCost != null) {
        resolved = Number(vCost);
      } else if (pCost) {
        const raw = it.stitching === "stitched" ? pCost.cost_stitched : pCost.cost_unstitched;
        if (raw != null) resolved = Number(raw);
      }
      if (resolved != null) {
        toInsert.push({
          order_item_id: it.id,
          order_id: it.order_id,
          unit_cost: resolved,
          cost_source: "backfill",
        });
      }
    }

    if ((items ?? []).length < 500) break;
  }

  console.log(
    `[costs:seed] ${dryRun ? "(DRY RUN) " : ""}Found ${toInsert.length} order_items to backfill.`,
  );

  if (dryRun || toInsert.length === 0) return;

  for (let i = 0; i < toInsert.length; i += 500) {
    const chunk = toInsert.slice(i, i + 500);
    const { error } = await supabase
      .from("order_item_costs")
      .upsert(chunk, { onConflict: "order_item_id" });
    if (error) throw new Error(`Backfill failed: ${error.message}`);
  }
  console.log("[costs:seed] Backfill complete.");
}

async function main() {
  await seedFromCsv();
  if (backfillOrders) {
    await runBackfillOrders();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
