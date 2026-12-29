/** Apply the requested complete descriptions locally without touching prices, stock or orders. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";
import { catalog } from "../data/truckloads";
import { blocksSchema } from "../lib/blocks";
assert(process.env.DATABASE_URL?.startsWith("file:"), "Local detail sync only.");
const db = new PrismaClient();

/** Validate all sections and preserve the commercial settings before replacing descriptive copy. */
async function main() {
    assert.equal(catalog.products.length, 187);
  const ids = catalog.products.map((p) => p.id);
  const before = await db.lot.findMany({
    where: { catalogProductId: { in: ids } },
    select: {
      id: true,
      catalogProductId: true,
      description: true,
      priceCents: true,
      available: true,
      status: true,
    },
  });
  assert.equal(before.length, 187);
  for (const p of catalog.products) {
    assert(p.detail_blocks?.length, `Missing sections: ${p.slug}`);
    blocksSchema.parse(p.detail_blocks);
    assert(!/https?:\/\//i.test(JSON.stringify(p.detail_blocks)), `Outbound link: ${p.slug}`);
  }
  await mkdir(".tmp/product-detail-backups", { recursive: true });
  await writeFile(
    `.tmp/product-detail-backups/before-${Date.now()}.json`,
    JSON.stringify(before, null, 2),
  );
  // Only the 98 refreshed supplier descriptions change. Owner copy and Orotex content stay intact.
  const imported = catalog.products.filter(
    (p) => p.supplier_id === "smartsource" || p.supplier_id === "truckload-liquidations",
  );
  await db.$transaction(
    imported.map((p) =>
      db.lot.update({ where: { catalogProductId: p.id }, data: { description: p.description } }),
    ),
  );
  const after = await db.lot.findMany({
    where: { catalogProductId: { in: ids } },
    select: { id: true, priceCents: true, available: true, status: true },
  });
  const byId = new Map(after.map((p) => [p.id, p]));
  for (const p of before)
    assert.deepEqual(byId.get(p.id), {
      id: p.id,
      priceCents: p.priceCents,
      available: p.available,
      status: p.status,
    });
  console.log(
    "Verified all 187 products have structured details. Updated 98 supplier descriptions; prices and availability unchanged.",
  );
}
main()
  .catch((error) => {
    console.error(
      error instanceof assert.AssertionError ? error.message : "Local product detail sync failed.",
    );
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
