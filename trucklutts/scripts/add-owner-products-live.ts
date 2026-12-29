/**
 * Add owner-supplied products that are missing from the LIVE database. Create-only: a product that
 * already exists (same id, slug or catalogue id) is left exactly as it is, so prices, stock and
 * edits made in the live admin are never overwritten. No orders, customers or other lots change.
 *
 * Dry run (prints what would be added, writes nothing):
 *   node --env-file=.env --import tsx scripts/add-owner-products-live.ts
 * Write:
 *   ADD_OWNER_PRODUCTS_LIVE=1 node --env-file=.env --import tsx scripts/add-owner-products-live.ts
 * DATABASE_URL must point at the production Postgres database. Every Tencent deploy runs this
 * automatically with the write switch on (see scripts/netlify-build.mjs).
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { ownerProducts } from "../data/owner-products";
import { catalog } from "../data/truckloads";

assert(
  process.env.DATABASE_URL?.startsWith("postgres"),
  "Point DATABASE_URL at the live Postgres database.",
);
const write = process.env.ADD_OWNER_PRODUCTS_LIVE === "1";
const db = new PrismaClient();

/** Check every gallery file and price, then create only the missing listings in one transaction. */
async function main() {
  for (const product of ownerProducts) {
    assert.equal(
      product.units * product.unit_price_cents,
      product.price_cents,
      `Price mismatch: ${product.slug}`,
    );
    assert(product.photos.length > 0, `No photos: ${product.slug}`);
    assert.equal(
      new Set(product.photos.map((photo) => photo.sha256)).size,
      product.photos.length,
      `Duplicate gallery image: ${product.slug}`,
    );
    for (const photo of product.photos) {
      const file = `public${decodeURIComponent(photo.url)}`;
      assert.equal(
        createHash("sha256")
          .update(await readFile(file))
          .digest("hex"),
        photo.sha256,
        `Photo mismatch: ${photo.url}`,
      );
    }
  }

  const existing = await db.lot.findMany({
    where: {
      OR: [
        { id: { in: ownerProducts.map((p) => p.id) } },
        { slug: { in: ownerProducts.map((p) => p.slug) } },
        { catalogProductId: { in: ownerProducts.map((p) => p.id) } },
      ],
    },
    select: { id: true, slug: true, catalogProductId: true },
  });
  const taken = new Set(existing.flatMap((l) => [l.id, l.slug, l.catalogProductId ?? ""]));
  const missing = ownerProducts.filter((p) => !taken.has(p.id) && !taken.has(p.slug));
  console.log(`${existing.length} owner listings already live; ${missing.length} missing:`);
  for (const product of missing) console.log(`  + ${product.slug}`);
  if (!write || !missing.length) {
    console.log(
      write
        ? "Nothing to add."
        : "Dry run: nothing written. Set ADD_OWNER_PRODUCTS_LIVE=1 to add them.",
    );
    return;
  }

  const seller = await db.seller.findUniqueOrThrow({ where: { slug: "escalatewholesale" } });
  await db.$transaction(
    async (tx) => {
      for (const product of missing) {
        const current = catalog.products.find((p) => p.id === product.id)!;
        const palletRate = current.pallet_pricing;
        const category = await tx.category.findUniqueOrThrow({
          where: { slug: product.category_slug },
        });
        const data = {
          slug: product.slug,
          catalogProductId: product.id,
          title: product.title,
          description: current.description,
          condition: product.condition,
          sourceCondition: product.condition_detail,
          priceCents: palletRate ? (palletRate.pallet_price_cents ?? 0) : product.price_cents,
          units: palletRate ? palletRate.pieces_per_lot : product.units,
          palletCount: palletRate ? palletRate.pallet_count : (product.pallet_count ?? 0),
          brand: product.brand,
          source: "Store owner supplied inventory",
          sourcePriceBasis: "lot",
          shipsFrom: "Location to be confirmed",
          status: product.status,
          lotSize: palletRate
            ? palletRate.pallet_count > 1
              ? "TRUCKLOAD"
              : "PALLET"
            : (product.lot_size ?? "CASE"),
          images: product.photos.map((photo) => photo.url).join("\n"),
          categoryId: category.id,
        };
        await tx.lot.create({
          data: {
            ...data,
            id: product.id,
            sku: `NS-${product.id.toUpperCase()}`,
            available: product.available_lots ?? 1,
            msrpCents: 0,
            weightLbs: 0,
            sellerId: seller.id,
          },
        });
      }
      await tx.auditLog.create({
        data: {
          action: "OWNER_CATALOGUE_SYNCED",
          target: "Owner supplied catalogue",
          detail: JSON.stringify({ added: missing.map((p) => p.slug), scope: "live, create-only" }),
        },
      });
    },
    { timeout: 60000 },
  );
  const added = await db.lot.count({
    where: { id: { in: missing.map((p) => p.id) }, status: "ACTIVE" },
  });
  console.log(`Added ${added} of ${missing.length} listings to the live database.`);
}

main()
  .catch((error) => {
    console.error(
      error instanceof assert.AssertionError
        ? error.message
        : "Adding owner products failed; nothing was partly written and private data was not printed.",
    );
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
