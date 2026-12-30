#!/usr/bin/env node

/**
 * Deletes the retired 640px and 960px copies (name-w640.webp, name-w960.webp) from storage.
 * The store now uses only the original photo and its 320px copy.
 *
 * Usage:
 *   node scripts/delete-old-image-sizes.mjs          # Dry run: counts what would be deleted
 *   node scripts/delete-old-image-sizes.mjs --live   # Permanently deletes them
 *
 * Run --live only after the version that stopped using these copies is deployed.
 * A copy is deleted only if its original photo is still in storage. Safe to run again.
 */

import { createClient } from "@supabase/supabase-js";
import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

function loadEnv() {
  const envPath = resolve(process.cwd(), ".env.local");
  if (!existsSync(envPath)) return;
  for (const line of readFileSync(envPath, "utf-8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].replace(/^(["'])(.*)\1$/, "$2");
  }
}

loadEnv();

const isLive = process.argv.includes("--live");
const BUCKET = "product-images";
const RETIRED = /-w(640|960)\.webp$/;
const PAGE = 1000;
const supabaseUrl = process.env.SUPABASE_URL || process.env.NEXT_PUBLIC_SUPABASE_URL;
const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!supabaseUrl || !serviceKey?.startsWith("sb_secret_")) {
  console.error("Needs NEXT_PUBLIC_SUPABASE_URL and a secret SUPABASE_SERVICE_ROLE_KEY in .env.local.");
  process.exit(1);
}

const supabase = createClient(supabaseUrl, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
const mb = (files) => `${(files.reduce((sum, f) => sum + f.size, 0) / 1e6).toFixed(1)} MB`;

/** Lists every file in the bucket, walking into folders and paging through long ones. */
async function listAll(prefix = "") {
  const files = [];
  for (let offset = 0; ; offset += PAGE) {
    const { data, error } = await supabase.storage.from(BUCKET).list(prefix, { limit: PAGE, offset, sortBy: { column: "name", order: "asc" } });
    if (error) throw new Error(`Listing ${prefix || "bucket"}: ${error.message}`);
    for (const entry of data) {
      const path = prefix ? `${prefix}/${entry.name}` : entry.name;
      if (entry.id === null) files.push(...(await listAll(path)));
      else files.push({ path, size: entry.metadata?.size ?? 0 });
    }
    if (data.length < PAGE) return files;
  }
}

async function run() {
  const files = await listAll();
  const existing = new Set(files.map((f) => f.path));
  const retired = files.filter((f) => RETIRED.test(f.path));
  const removable = retired.filter((f) => existing.has(f.path.replace(RETIRED, ".webp")));
  const originals = files.filter((f) => f.path.endsWith(".webp") && !/-w\d+\.webp$/.test(f.path));
  const noSmall = originals.filter((f) => !existing.has(f.path.replace(/\.webp$/, "-w320.webp")));

  console.log(`\nMode: ${isLive ? "LIVE" : "dry run"}`);
  console.log(`In storage now: ${files.length} files, ${mb(files)}`);
  console.log(`640px and 960px copies to delete: ${removable.length} files, ${mb(removable)}`);
  console.log(`Kept because their original is missing: ${retired.length - removable.length}`);
  console.log(`Originals without a 320px copy: ${noSmall.length}`);
  if (!isLive) {
    console.log("Dry run only, nothing deleted. Add --live to delete them.\n");
    return;
  }

  let deleted = 0;
  for (let i = 0; i < removable.length; i += 100) {
    const batch = removable.slice(i, i + 100).map((f) => f.path);
    const { data, error } = await supabase.storage.from(BUCKET).remove(batch);
    if (error) throw new Error(`Deleting: ${error.message}`);
    deleted += data.length;
    process.stdout.write(`\r${deleted}/${removable.length} deleted`);
  }
  console.log("\nDone.\n");
}

run().catch((err) => {
  console.error(`\nStopped: ${err.message}`);
  process.exit(1);
});
