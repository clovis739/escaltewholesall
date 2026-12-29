/** Verify stable promotion before pagination, including nested saved-product records. */
import assert from "node:assert/strict";
import { ownerProducts } from "../data/owner-products";
import { prioritizeProducts } from "../lib/product-priority";

const promoted = [...ownerProducts]
  .sort((a, b) => b.provided_on.localeCompare(a.provided_on))
  .map((product) => ({ id: product.id }));
const older = Array.from({ length: 12 }, (_, index) => ({ id: `older-${index}` }));
const mixed = [older[0], promoted[0], ...older.slice(1), ...promoted.slice(1)];
const before = mixed.map((row) => row.id);
const ordered = prioritizeProducts(mixed);
assert.deepEqual(ordered, [...promoted, ...older]);
assert.deepEqual(
  mixed.map((row) => row.id),
  before,
  "Do not mutate cached input arrays.",
);
const pages = Array.from({ length: Math.ceil(ordered.length / 9) }, (_, page) =>
  ordered.slice(page * 9, (page + 1) * 9),
);
assert.deepEqual(pages.flat(), ordered);
assert.equal(new Set(pages.flat().map((row) => row.id)).size, ordered.length);
const saved = [
  { id: "saved-old", lot: older[0] },
  { id: "saved-new", lot: promoted[0] },
];
assert.deepEqual(
  prioritizeProducts(saved, (favorite) => favorite.lot.id),
  [saved[1], saved[0]],
);
assert.deepEqual(prioritizeProducts([]), []);
console.log("Promotion is stable, preserves IDs, and keeps pagination free of duplicates.");
