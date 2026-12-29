/**
 * @file Maintenance tool for enable catalog purchases. It runs outside the customer interface;
 * review its inputs and file or database writes before using it on production data.
 */

import { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";
import type { Catalog } from "../data/truckloads/types";
import { catalogPurchasePrice } from "../lib/catalog-purchase";
import { SETTINGS_SCHEMAS } from "../lib/settings-schema";
const catalog = JSON.parse(readFileSync("data/truckloads/catalog.json", "utf8")) as Catalog;
const db = new PrismaClient();
/**
 * Runs this file's enable catalog purchases maintenance workflow. Setup, processing and cleanup
 * belong here so the operation can be followed from one entry point. Its database work changes
 * saved inventory lot, site setting records.
 */
async function main() {
  try {
    let priced = 0;
    for (const product of catalog.products) {
      const amount = catalogPurchasePrice(product, catalog.offers);
      await db.lot.update({
        where: { id: product.id },
        data: { quoteOnly: false, priceCents: amount ?? 0, sourcePriceBasis: "lot" },
      });
      if (amount) priced++;
    }
    const navigationRow = await db.siteSetting.findUnique({ where: { key: "navigation" } });
    if (navigationRow) {
      const navigation = SETTINGS_SCHEMAS.navigation.parse(JSON.parse(navigationRow.value));
      for (const link of [
        ...navigation.header,
        ...navigation.footerColumns.flatMap((column) => column.links),
      ]) {
        if (link.href === "/quote") {
          link.href = "/cart";
          link.label = "View cart";
        }
      }
      navigation.footerBlurb =
        "Wholesale inventory for resellers. Browse truckloads, pallet lots and bulk goods, add your lots to cart and check out.";
      await db.siteSetting.update({
        where: { key: "navigation" },
        data: { value: JSON.stringify(navigation) },
      });
    }
    const homeRow = await db.siteSetting.findUnique({ where: { key: "home" } });
    if (homeRow) {
      const home = SETTINGS_SCHEMAS.home.parse(JSON.parse(homeRow.value));
      home.heroSubtitle =
        "Explore overstock, returns and bulk inventory from major retail supply chains. Find the right load for your business and add it to your cart.";
      home.howItWorksSteps = [
        {
          title: "Find your inventory",
          text: "Browse by category, retailer or lot size and review the published specifications.",
        },
        {
          title: "Add to cart",
          text: "Choose your priced lots and review the full lot totals in your cart.",
        },
        {
          title: "Check out",
          text: "Sign in and enter your delivery details to place your order.",
        },
      ];
      home.howItWorksCta = { label: "Shop all lots", href: "/lots" };
      await db.siteSetting.update({
        where: { key: "home" },
        data: { value: JSON.stringify(home) },
      });
    }
    console.log(
      `Enabled purchases for ${priced} priced lots. ${catalog.products.length - priced} lots have no current price and remain unavailable to purchase.`,
    );
  } finally {
    await db.$disconnect();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
