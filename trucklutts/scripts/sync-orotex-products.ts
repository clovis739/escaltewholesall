/** Import only the new supplier lots locally. Existing prices, orders and admin edits stay intact. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { orotexProducts as sourceProducts } from "../lib/orotex-catalog";
import { applyPalletPricing } from "../lib/pallet-pricing";

const orotexProducts = sourceProducts.map(applyPalletPricing);

assert(process.env.DATABASE_URL?.startsWith("file:"), "This import is local only.");
const db = new PrismaClient();
const restock = process.argv.includes("--restock");
const updateDetails = process.argv.includes("--update-details");

/** Validate product ownership and files before an atomic, repeatable inventory import. */
async function main() {
  assert.equal(orotexProducts.length, 64);
  assert.equal(new Set(orotexProducts.map((p) => p.slug)).size, 64);
  for (const product of orotexProducts) {
    assert(product.images.length > 0);
    for (const image of product.images) {
      assert.equal(
        createHash("sha256")
          .update(await readFile(`public${image.url}`))
          .digest("hex"),
        image.sha256,
      );
    }
    for (const manifest of product.manifests ?? []) await readFile(`public${manifest.url}`);
  }
  const seller = await db.seller.findUniqueOrThrow({ where: { slug: "escalatewholesale" } });
  await db.$transaction(
    async (tx) => {
      for (const product of orotexProducts) {
        const category = await tx.category.findUniqueOrThrow({
          where: { slug: product.category_ids[0] },
        });
        // Restocking is explicit; ordinary reruns preserve administrator inventory changes.
        await tx.lot.upsert({
          where: { catalogProductId: product.id },
          update: {
            ...(restock ? { status: "ACTIVE", available: 1 } : {}),
            ...(updateDetails
              ? {
                  description: product.description,
                  sourceCondition: product.condition.source_text,
                  units: product.quantities.items?.min ?? 0,
                  condition:
                    product.condition.codes.includes("new") ||
                    product.condition.codes.includes("overstock")
                      ? "NEW"
                      : product.condition.codes.includes("customer_returns")
                        ? "CUSTOMER_RETURN"
                        : "MIXED",
                }
              : {}),
          },
          create: {
            id: product.id,
            catalogProductId: product.id,
            slug: product.slug,
            sku: `NS-${product.id.toUpperCase()}`,
            externalSku: product.id,
            externalUrl: product.canonical_url,
            title: product.name,
            description: product.description,
            condition:
              product.condition.codes.includes("new") ||
              product.condition.codes.includes("overstock")
                ? "NEW"
                : product.condition.codes.includes("customer_returns")
                  ? "CUSTOMER_RETURN"
                  : "MIXED",
            sourceCondition: product.condition.source_text,
            source: "Orotex Liquidation public inventory",
            sourcePriceBasis: "lot",
            quoteOnly: false,
            priceCents: product.pallet_pricing?.pallet_price_cents ?? 0,
            msrpCents: 0,
            units: product.quantities.items?.min ?? 0,
            palletCount: product.pallet_pricing ? product.pallet_pricing.pallet_count : 0,
            weightLbs: 0,
            shipsFrom: "Location to be confirmed",
            brand: "Mixed brands",
            status: "ACTIVE",
            available: product.availability.status === "sold_out" ? 0 : 1,
            lotSize:
              product.lot_type === "truckload"
                ? "TRUCKLOAD"
                : product.lot_type === "pallet_lot"
                  ? "PALLET"
                  : "CASE",
            images: product.images.map((image) => image.url).join("\n"),
            categoryId: category.id,
            sellerId: seller.id,
          },
        });
      }
    },
    { timeout: 60000 },
  );
  const rows = await db.lot.findMany({
    where: { catalogProductId: { in: orotexProducts.map((p) => p.id) } },
  });
  assert.equal(rows.length, 64);
  if (restock) assert(rows.every((p) => p.status === "ACTIVE" && p.available > 0));
  console.log(
    `Verified ${rows.length} local Orotex listings; ${rows.filter((p) => p.status === "ACTIVE" && p.available > 0).length} available. No prices changed.`,
  );
}

main()
  .catch((error) => {
    console.error(
      error instanceof assert.AssertionError ? error.message : "Local Orotex import failed.",
    );
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
