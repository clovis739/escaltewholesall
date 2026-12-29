/**
 * Save owner-supplied product records into the local catalogue without reseeding supplier lots.
 * Existing availability is preserved. Never points at production: a remote sync needs a separate,
 * explicitly authorized deployment workflow. No orders, customer records or supplier prices change.
 */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { ownerProducts } from "../data/owner-products";
import { catalog } from "../data/truckloads";

assert(process.env.DATABASE_URL?.startsWith("file:"), "Owner product sync is local only.");
const db = new PrismaClient();

/** Check every gallery file and price before making the atomic catalogue update. */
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

  const seller = await db.seller.findUniqueOrThrow({ where: { slug: "escalatewholesale" } });
  await db.$transaction(
    async (tx) => {
      for (const product of ownerProducts) {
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
        await tx.lot.upsert({
          where: { id: product.id },
          create: {
            ...data,
            id: product.id,
            sku: `NS-${product.id.toUpperCase()}`,
            available: product.available_lots ?? 1,
            msrpCents: 0,
            weightLbs: 0,
            sellerId: seller.id,
          },
          update: data,
        });
      }
      await tx.auditLog.create({
        data: {
          action: "OWNER_CATALOGUE_SYNCED",
          target: "Owner supplied catalogue",
          detail: JSON.stringify({
            products: ownerProducts.length,
            photos: ownerProducts.reduce((sum, product) => sum + product.photos.length, 0),
            scope: "local",
          }),
        },
      });
    },
    { timeout: 60000 },
  );

  for (const product of ownerProducts) {
    const row = await db.lot.findUniqueOrThrow({ where: { id: product.id } });
    const rate = catalog.products.find((p) => p.id === product.id)!.pallet_pricing;
    assert.equal(row.priceCents, rate ? (rate.pallet_price_cents ?? 0) : product.price_cents);
    assert.equal(row.units, rate ? rate.pieces_per_lot : product.units);
    assert.equal(row.status, "ACTIVE");
    assert.equal(row.images.split("\n").length, product.photos.length);
  }
  console.log(
    `Verified ${ownerProducts.length} active owner listings with ${ownerProducts.reduce((sum, product) => sum + product.photos.length, 0)} photos. Local database only.`,
  );
}

main()
  .catch((error) => {
    console.error(
      error instanceof assert.AssertionError
        ? error.message
        : "Owner catalogue sync failed; private data was not printed.",
    );
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
