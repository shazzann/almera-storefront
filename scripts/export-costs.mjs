#!/usr/bin/env node

/**
 * Exports all products & variants with their current retail prices, stock, and admin-only costs
 * to an Excel-compatible UTF-8 BOM CSV file.
 *
 * Usage:
 *   npm run costs:export
 *   npm run costs:export -- --out scripts/exports/custom.csv
 */

import { createClient } from "@supabase/supabase-js";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";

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

const outPath = resolve(
  process.cwd(),
  argValue("--out") || "scripts/exports/almera-product-costs.csv",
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

function csvCell(v) {
  const s = v === null || v === undefined ? "" : String(v);
  return `"${s.replace(/"/g, '""')}"`;
}

async function main() {
  const [productsRes, costsRes, variantCostsRes] = await Promise.all([
    supabase
      .from("products")
      .select("id, slug, name, price_unstitched, price_stitched, stock, is_active, product_variants(id, stitching, size, price_override, stock, is_active)")
      .order("name", { ascending: true }),
    supabase.from("product_costs").select("product_id, cost_unstitched, cost_stitched"),
    supabase.from("product_variant_costs").select("variant_id, cost_override"),
  ]);

  if (productsRes.error) {
    throw new Error(`Failed to query products: ${productsRes.error.message}`);
  }
  if (costsRes.error && costsRes.error.code !== "42P01") {
    throw new Error(`Failed to query product_costs: ${costsRes.error.message}`);
  }

  const productCostMap = new Map();
  for (const row of costsRes.data ?? []) {
    productCostMap.set(row.product_id, {
      cost_unstitched: row.cost_unstitched,
      cost_stitched: row.cost_stitched,
    });
  }

  const variantCostMap = new Map();
  for (const row of variantCostsRes.data ?? []) {
    variantCostMap.set(row.variant_id, row.cost_override);
  }

  const headers = [
    "product_slug",
    "product_name",
    "variant_stitching",
    "variant_size",
    "retail_price",
    "current_cost",
    "margin_pct",
    "stock",
    "is_active",
  ];

  const rows = [];
  for (const p of productsRes.data ?? []) {
    const pCost = productCostMap.get(p.id) ?? {};
    const variants = (p.product_variants ?? []).filter((v) => v.is_active !== false);

    if (p.price_unstitched != null) {
      const price = Number(p.price_unstitched);
      const cost = pCost.cost_unstitched != null ? Number(pCost.cost_unstitched) : "";
      const margin = cost !== "" && price > 0 ? (((price - cost) / price) * 100).toFixed(1) : "";
      const uv = variants.find((v) => v.stitching === "unstitched");
      rows.push([
        p.slug,
        p.name,
        "unstitched",
        "-",
        price,
        cost,
        margin,
        uv ? Number(uv.stock) : Number(p.stock),
        p.is_active !== false,
      ]);
    }

    if (p.price_stitched != null) {
      const price = Number(p.price_stitched);
      const cost = pCost.cost_stitched != null ? Number(pCost.cost_stitched) : "";
      const margin = cost !== "" && price > 0 ? (((price - cost) / price) * 100).toFixed(1) : "";
      const stitchedVariants = variants.filter((v) => v.stitching === "stitched");
      const stitchedStock = stitchedVariants.length
        ? stitchedVariants.reduce((s, v) => s + Number(v.stock), 0)
        : Number(p.stock);
      rows.push([
        p.slug,
        p.name,
        "stitched",
        "ALL",
        price,
        cost,
        margin,
        stitchedStock,
        p.is_active !== false,
      ]);

      for (const sv of stitchedVariants) {
        const vPrice = sv.price_override != null ? Number(sv.price_override) : price;
        const vCost = variantCostMap.has(sv.id) ? Number(variantCostMap.get(sv.id)) : "";
        const vMargin = vCost !== "" && vPrice > 0 ? (((vPrice - vCost) / vPrice) * 100).toFixed(1) : "";
        rows.push([
          p.slug,
          p.name,
          "stitched",
          sv.size,
          vPrice,
          vCost,
          vMargin,
          Number(sv.stock),
          p.is_active !== false,
        ]);
      }
    }
  }

  mkdirSync(dirname(outPath), { recursive: true });
  const csv = "\uFEFF" + [headers.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))].join("\n");
  writeFileSync(outPath, csv, "utf-8");
  console.log(`Exported ${rows.length} rows to ${outPath}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
