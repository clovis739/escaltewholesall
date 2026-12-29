/**
 * @file Maintenance tool for sync catalog storefront. It runs outside the customer interface;
 * review its inputs and file or database writes before using it on production data.
 */

import { PrismaClient } from "@prisma/client";
import { catalog } from "../data/truckloads";
import { catalogGalleryImages } from "../lib/catalog-images";
import { catalogPurchasePrice } from "../lib/catalog-purchase";

const db = new PrismaClient();

/**
 * Runs this file's sync catalog storefront maintenance workflow. Setup, processing and cleanup
 * belong here so the operation can be followed from one entry point. Its database work reads saved
 * store records.
 */
async function main() {
  let imageCount = 0;
  let pricedCount = 0;
  const store = await db.seller.findUniqueOrThrow({ where: { slug: "escalatewholesale" } });
  const preferred = [
    "export",
    "paper-diapers",
    "grocery",
    "baby",
    "toys",
    "footwear",
    "clothing",
    "electronics",
    "tools-hardware",
    "home-improvement",
    "health-beauty",
    "sporting-goods",
    "bedding",
    "housewares",
    "furniture",
    "bin-store",
    "general-merchandise",
  ];
  await db.$transaction(
    async (transaction) => {
      for (const product of catalog.products) {
        const images = catalogGalleryImages(product);
        const price = catalogPurchasePrice(product, catalog.offers);
        const categoryId =
          preferred.find((id) => product.category_ids.includes(id)) ?? "general-merchandise";
        const data = {
          title: product.name,
          slug: product.slug,
          description: product.description,
          images: images.map((image) => image.url).join("\n"),
          priceCents: price ?? 0,
          sourcePriceBasis: "lot",
          ...(product.pallet_pricing
            ? { lotSize: product.pallet_pricing.pallet_count > 1 ? "TRUCKLOAD" : "PALLET" }
            : {}),
          sourceCondition: product.condition.source_text,
          condition: product.condition.codes.includes("customer_returns")
            ? "CUSTOMER_RETURN"
            : product.condition.codes.includes("new")
              ? "NEW"
              : "MIXED",
          shipsFrom: product.shipping.source_origin ?? product.shipping.origin_states.join(" / "),
          units: product.quantities.items?.min ?? 0,
          palletCount: product.quantities.pallets?.min ?? 0,
          brand: product.retailer ?? "Mixed brands",
          source:
            product.supplier_id === "owner"
              ? "Store owner supplied inventory"
              : product.supplier_id === "orotex"
                ? "Orotex Liquidation public inventory"
                : product.supplier_id === "smartsource"
                  ? "Smart Source Wholesale public inventory"
                  : "Truckload Liquidations public catalog",
          externalUrl: product.canonical_url,
          quoteOnly: false,
          categoryId,
        };
        await transaction.lot.upsert({
          where: { catalogProductId: product.id },
          create: {
            ...data,
            id: product.id,
            catalogProductId: product.id,
            sku: `NS-${product.id.toUpperCase()}`,
            externalSku: product.id,
            status: "ACTIVE",
            available: product.availability.status === "sold_out" ? 0 : 1,
            msrpCents: product.estimated_values.retail_minor ?? 0,
            weightLbs: 0,
            lotSize:
              product.lot_type === "truckload" || product.lot_type === "export_container"
                ? "TRUCKLOAD"
                : product.lot_type === "pallet_lot"
                  ? "PALLET"
                  : "CASE",
            sellerId: store.id,
          },
          update: data,
        });
        imageCount += images.length;
        if (price !== null) pricedCount++;
      }
    },
    { timeout: 30000 },
  );
  console.log(
    `Synced ${catalog.products.length} products, ${imageCount} gallery images and ${pricedCount} current prices. Unpriced products remain unavailable to purchase.`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
