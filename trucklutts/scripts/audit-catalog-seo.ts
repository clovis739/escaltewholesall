import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { PrismaClient } from "@prisma/client";
import { listingSeo, catalogProductJsonLd } from "../lib/catalog-seo";
import { PAGE_SEO, SEO_ORIGIN } from "../content/page-seo";

const db = new PrismaClient();
async function audit() {
  const lots = await db.lot.findMany({ where: { status: "ACTIVE" }, include: { category: true } });
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  let photos = 0;
  function check(title: string, description: string) {
    assert(title.trim() && !titles.has(title), title);
    assert(
      description.length >= 50 && description.length <= 155 && !descriptions.has(description),
      description,
    );
    titles.add(title);
    descriptions.add(description);
  }
  for (const page of Object.values(PAGE_SEO))
    if (!page.noIndex) check(page.title, page.description);
  for (const lot of lots) {
    const { title, description, images } = listingSeo(lot);
    check(title, description);
    const data = catalogProductJsonLd(lot);
    assert.equal(data.url, SEO_ORIGIN + "/lots/" + lot.slug);
    assert.equal(
      data.offers?.price,
      lot.quoteOnly || lot.priceCents <= 0 ? undefined : (lot.priceCents / 100).toFixed(2),
    );
    assert.equal(catalogProductJsonLd({ ...lot, quoteOnly: true }).offers, undefined);
    if (data.offers)
      assert.equal(
        catalogProductJsonLd({ ...lot, available: 0 }).offers?.availability,
        "https://schema.org/OutOfStock",
      );
    assert(images.length, lot.slug);
    assert.deepEqual(images, data.image);
    for (const image of images) {
      const url = new URL(image);
      if (url.origin === SEO_ORIGIN && url.pathname.startsWith("/images/")) {
        assert(existsSync("public" + decodeURIComponent(url.pathname)), image);
        photos++;
      }
    }
  }
  console.log({
    lots: lots.length,
    uniqueTitles: titles.size,
    uniqueDescriptions: descriptions.size,
    photos,
  });
}
audit().finally(() => db.$disconnect());
