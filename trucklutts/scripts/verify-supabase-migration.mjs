/** Test dependency order and complete-record comparisons before touching a hosted database. */
import assert from "node:assert/strict";
import test from "node:test";
import { modelImportOrder, recordDigest } from "./migrate-supabase.mjs";

test("foreign-key parents precede children regardless of schema declaration order", () => {
  const child = { name: "Child", fields: [{ type: "Parent", relationFromFields: ["parentId"] }] };
  const parent = { name: "Parent", fields: [] };
  assert.deepEqual(
    modelImportOrder([child, parent]).map((model) => model.name),
    ["Parent", "Child"],
  );
  assert.throws(
    () =>
      modelImportOrder([
        { name: "A", fields: [{ type: "B", relationFromFields: ["bId"] }] },
        { name: "B", fields: [{ type: "A", relationFromFields: ["aId"] }] },
      ]),
    /cyclic/,
  );
});

test("comparison ignores ordering but detects changed identifiers, dates or password hashes", () => {
  const records = [
    { id: "a", at: new Date("2026-11-28T12:00:00Z"), passwordHash: "hash-a" },
    { id: "b", value: "settings" },
  ];
  assert.equal(recordDigest(records), recordDigest([...records].reverse()));
  assert.equal(
    recordDigest(records),
    recordDigest(records.map((row) => Object.fromEntries(Object.entries(row).reverse()))),
  );
  assert.notEqual(
    recordDigest(records),
    recordDigest([{ ...records[0], passwordHash: "hash-b" }, records[1]]),
  );
  assert.notEqual(
    recordDigest(records),
    recordDigest([{ ...records[0], at: new Date("2026-11-28T12:00:01Z") }, records[1]]),
  );
});
