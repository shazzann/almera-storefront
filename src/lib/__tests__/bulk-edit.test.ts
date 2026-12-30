import assert from "node:assert/strict";
import { test } from "node:test";
import { bulkPatch, bulkProblem } from "@/lib/bulk-edit";

const both = {
  name: "Double Hue", description: "Soft", fabric: "Lawn", care: null, subcategory: "Semi Rich",
  price_unstitched: "4000.00", price_stitched: "5500.00", was_price_unstitched: null, was_price_stitched: "6000.00",
  categories: ["lawns", "casual"], tags: ["new"], pieces: ["Kurta"], is_active: true, is_featured: false,
};
const stitchedOnly = { ...both, price_unstitched: null };

test("no changes or the same values give an empty patch", () => {
  assert.deepEqual(bulkPatch(both, {}), {});
  assert.deepEqual(bulkPatch(both, { name: "Double Hue", price_stitched: 5500, is_active: true, tags: { add: ["new"], remove: [] } }), {});
});

test("prices skip products not sold that way", () => {
  assert.deepEqual(bulkPatch(both, { price_unstitched: 4200 }), { price_unstitched: 4200 });
  assert.deepEqual(bulkPatch(stitchedOnly, { price_unstitched: 4200, was_price_unstitched: 5000 }), {});
});

test("an old price can be removed", () => {
  assert.deepEqual(bulkPatch(both, { was_price_stitched: null, was_price_unstitched: null }), { was_price_stitched: null });
});

test("lists keep their order and what isn't mentioned", () => {
  assert.deepEqual(bulkPatch(both, { tags: { add: ["festive"], remove: [] } }), { tags: ["new", "festive"] });
  assert.deepEqual(bulkPatch(both, { categories: { add: ["lux"], remove: [] } }), { categories: ["lawns", "casual", "lux"] });
});

test("losing a category clears the type unless a new one is chosen", () => {
  assert.deepEqual(bulkPatch(both, { categories: { add: [], remove: ["lawns"] } }), { categories: ["casual"], subcategory: null });
  assert.deepEqual(bulkPatch(both, { categories: { add: [], remove: ["lawns"] }, subcategory: "Cotton" }), { categories: ["casual"], subcategory: "Cotton" });
});

test("problems: no category left, or an old price that isn't higher", () => {
  assert.equal(bulkProblem(both, { categories: { add: [], remove: ["lawns", "casual"] } })?.field, "categories");
  assert.equal(bulkProblem(both, { price_stitched: 6500 })?.field, "was_price_stitched");
  assert.equal(bulkProblem(both, { price_stitched: 6500, was_price_stitched: null }), null);
  assert.equal(bulkProblem(both, { was_price_unstitched: 3000 })?.field, "was_price_unstitched");
  assert.equal(bulkProblem({ ...both, was_price_stitched: 100 }, { fabric: "Silk" }), null);
});
