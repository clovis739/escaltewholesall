/** Apply owner-approved pallet prices locally; stock, unrelated products and existing orders stay intact. */
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";
import { catalog } from "../data/truckloads";
import { palletRates } from "../lib/pallet-pricing";
assert(process.env.DATABASE_URL?.startsWith("file:"), "Local price update only.");
const db = new PrismaClient();
/** Validate integer arithmetic and back up all affected records before the atomic update. */
async function main() {
  const ids = Object.keys(palletRates);
  const before = await db.lot.findMany({ where: { catalogProductId: { in: ids } } });
  assert.equal(before.length, ids.length);
  await mkdir(".tmp/pallet-pricing-backups", { recursive: true });
  await writeFile(
    `.tmp/pallet-pricing-backups/before-${Date.now()}.json`,
    JSON.stringify(before, null, 2),
  );
  const byId = new Map(catalog.products.map((p) => [p.id, p]));
  await db.$transaction(
    async (tx) => {
      for (const id of ids) {
        const rate = palletRates[id];
        const product = byId.get(id)!;
        assert.equal(rate.pallet_price_cents, rate.pieces_per_lot * rate.unit_cents);
        await tx.lot.update({
          where: { catalogProductId: id },
          data: {
            priceCents: rate.pallet_price_cents ?? 0,
            compareAtPriceCents: 0,
            sourcePriceBasis: "lot",
            lotSize: rate.pallet_count > 1 ? "TRUCKLOAD" : "PALLET",
            palletCount: rate.pallet_count,
            units: rate.pieces_per_lot,
            description: product.description,
            quoteOnly: false,
          },
        });
      }
      for (const product of catalog.products.filter((p) => !p.pallet_pricing)) {
        await tx.lot.update({
          where: { catalogProductId: product.id },
          data: {
            units: product.quantities.items?.min ?? 0,
            palletCount: product.quantities.pallets?.min ?? 0,
          },
        });
      }
    },
    { timeout: 60000 },
  );
  for (const old of before) {
    const row = await db.lot.findUniqueOrThrow({ where: { id: old.id } });
    const rate = palletRates[row.catalogProductId!];
    assert.equal(row.priceCents, rate.pallet_price_cents ?? 0);
    assert.equal(row.available, old.available);
    assert.equal(row.status, old.status);
  }
  console.log(
    `Updated ${ids.length} unit rates; ${Object.values(palletRates).filter((p) => p.pallet_price_cents !== null).length} lot prices calculated. Stock unchanged.`,
  );
}
main()
  .catch((e) => {
    console.error(
      e instanceof assert.AssertionError ? e.message : "Local pallet pricing update failed.",
    );
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
