/** Verify current unit prices, pallet arithmetic, safe unknowns and WhatsApp order quantities. */
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { catalog } from "../data/truckloads";
import { palletRates } from "../lib/pallet-pricing";
import { catalogPurchasePrice } from "../lib/catalog-purchase";
import { purchasePrice } from "../lib/format";
import { whatsappOrderMessage } from "../lib/whatsapp-order";
const db = new PrismaClient();
async function main() {
  const products = catalog.products.filter((p) => p.pallet_pricing);
  assert.equal(products.length, 127);
  for (const p of products) {
    const r = p.pallet_pricing!;
    const row = await db.lot.findUniqueOrThrow({ where: { catalogProductId: p.id } });
    assert.equal(row.priceCents, r.pallet_price_cents ?? 0);
    assert.equal(row.lotSize, r.pallet_count > 1 ? "TRUCKLOAD" : "PALLET");
    assert.equal(row.units, r.pieces_per_lot);
    assert.equal(row.palletCount, r.pallet_count);
    assert.equal(row.sourcePriceBasis, "lot");
    assert.equal(p.quantities.minimum_order?.unit, "lot");
    assert.equal(p.quantities.minimum_order?.min, 1);
    assert.equal(catalogPurchasePrice(p, catalog.offers), r.pallet_price_cents);
    if (r.pieces_per_lot) {
      assert.equal(r.pallet_price_cents, r.pieces_per_lot * r.unit_cents);
    } else {
      assert.equal(purchasePrice(row), null);
    }
    assert(!/Price:\s*\$/.test(row.description));
  }
  const r = palletRates["orotex-2989"];
  assert.equal(r.unit_cents, 20);
  assert.equal(r.items_per_pallet, 1200);
  assert.equal(r.pallet_price_cents, 24000);
  const p = products.find((p) => p.id === "orotex-2989")!;
  const message = whatsappOrderMessage({
    business: "Escalate",
    base: "https://example.com",
    items: [
      {
        title: p.name,
        slug: p.slug,
        quantity: 2,
        unitCents: r.pallet_price_cents,
        orderUnit: "lot",
        itemsPerLot: r.pieces_per_lot,
        palletsPerLot: r.pallet_count,
        itemCents: r.unit_cents,
        itemUnit: r.unit,
        itemsPerPallet: r.items_per_pallet,
      },
    ],
  });
  assert(message.includes("2 x"));
  assert(message.includes("$480"));
  assert(message.includes("$0.20"));
  assert(message.includes("1200 / lot"));
  const all = await db.lot.findMany({
    where: { catalogProductId: { in: catalog.products.map((p) => p.id) } },
  });
  assert.equal(all.length, 187);
  assert(all.every((p) => p.priceCents > 0 && p.units > 0 && p.palletCount > 0));
  const boots = palletRates["orotex-7429"];
  assert.equal(boots.pieces_per_lot, 5040);
  assert.equal(boots.lot_price_cents, 1260000);
  console.log(
    "Verified 187 positive lot prices/counts, 127 unit-rate calculations, whole-lot quantities, estimates, and a 2-lot WhatsApp total of $480.",
  );
}
main()
  .catch((e) => {
    console.error(e.message);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
