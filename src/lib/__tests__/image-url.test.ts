import assert from "node:assert/strict";
import { test } from "node:test";
import { cdnImageForWidth, originalOfVariant, withVariantPaths } from "@/lib/image-url";

const photo = "https://cdn.almera.lk/storage/v1/object/public/product-images/products/abc.webp";
const small = photo.replace(".webp", "-w320.webp");

test("small thumbnails use the 320px copy", () => {
  for (const width of [96, 160, 320]) assert.equal(cdnImageForWidth(photo, width), small);
});

test("anything wider uses the original", () => {
  for (const width of [321, 640, 960, 1200]) assert.equal(cdnImageForWidth(photo, width), photo);
});

test("the query string is kept, and photos without copies are left alone", () => {
  assert.equal(cdnImageForWidth(`${photo}?v=2`, 160), `${small}?v=2`);
  assert.equal(cdnImageForWidth("https://cdn.almera.lk/a.svg", 160), "https://cdn.almera.lk/a.svg");
});

test("a missing or removed copy leads back to the original", () => {
  for (const width of [320, 640, 960]) assert.equal(originalOfVariant(photo.replace(".webp", `-w${width}.webp`)), photo);
});

test("deleting a photo also deletes the 640px and 960px copies older uploads have", () => {
  assert.deepEqual(withVariantPaths(["products/abc.webp", "brand/logo.svg"]), [
    "products/abc.webp",
    "products/abc-w320.webp",
    "products/abc-w640.webp",
    "products/abc-w960.webp",
    "brand/logo.svg",
  ]);
});
