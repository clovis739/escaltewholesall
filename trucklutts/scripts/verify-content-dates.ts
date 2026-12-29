/**
 * @file Checks content dates during local maintenance. Read the setup and cleanup steps before
 * running it; these scripts are not executed when customers browse the site.
 */

import assert from "node:assert/strict";
import { currentReturnCopy } from "../lib/return-policy";
import { currentShippingCopy } from "../lib/shipping-copy";

const older = new Date("2026-11-20T12:00:00Z");
const newer = new Date("2026-11-24T12:00:00Z");
const original = [
  { title: "Older", updatedAt: older, publishedAt: null, blocks: [{ text: "15-day returns" }] },
  {
    title: "Newer",
    updatedAt: newer,
    publishedAt: older,
    blocks: [{ text: "Free freight from $3,000" }],
  },
];
for (const cleanup of [
  currentReturnCopy,
  currentShippingCopy,
  (value: typeof original) => currentReturnCopy(currentShippingCopy(value)),
]) {
  const entries = cleanup(original);
  assert.equal(entries[0].updatedAt, older);
  assert.equal(entries[1].publishedAt, older);
  assert.equal(entries[0].publishedAt, null);
  assert.equal(
    [...entries].sort((a, b) => b.updatedAt.getTime() - a.updatedAt.getTime())[0].title,
    "Newer",
  );
  assert.equal(entries[1].updatedAt.toLocaleDateString("en-US"), newer.toLocaleDateString("en-US"));
}
const updated = currentReturnCopy(currentShippingCopy(original));
assert(updated[0].blocks[0].text.includes("60 days"));
assert.equal(updated[1].blocks[0].text, "$100 shipping per order");
assert.equal(original[0].blocks[0].text, "15-day returns");
console.log(
  "Verified content cleanup preserves nested dates/nulls, date sorting/formatting and approved copy replacements without mutating source entries.",
);
