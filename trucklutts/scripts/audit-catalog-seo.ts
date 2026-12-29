import { getProductById } from "../data/truckloads";
import { lotGuide, lotDetails } from "../lib/lot-copy";
import { productSections } from "../lib/product-sections";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { cleanProductPhotos, storefrontPhotos } from "../lib/product-photos";
import { PrismaClient } from "@prisma/client";
import { listingSeo, catalogProductJsonLd } from "../lib/catalog-seo";
import { PAGE_SEO, SEO_ORIGIN } from "../content/page-seo";

const db = new PrismaClient();
async function audit() {
  const lots = await db.lot.findMany({ where: { status: "ACTIVE" }, include: { category: true } });
  const titles = new Set<string>();
  const descriptions = new Set<string>();
  let photos = 0;
  const photoNotes = new Set<string>();
  let countsToConfirm = 0;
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
    const product = lot.catalogProductId ? getProductById(lot.catalogProductId) : null;
    const guide = lotGuide(product, lot.description);
    if (product && product.description === lot.description) {
      assert(guide?.intro && guide.use && guide.photo, lot.slug);
      assert(!photoNotes.has(guide.photo), lot.slug);
      photoNotes.add(guide.photo);
      assert.equal(lotGuide(product, "An edited product description"), null);
      const original = product.detail_blocks ?? [];
      const sections = productSections(original, !!guide.order);
      assert(
        guide.order || sections.some((b) => b.type === "paragraph" && b.text.length > 40),
        lot.slug,
      );
      assert.equal(
        sections.filter((b) => b.type === "table").length,
        original.filter((b) => b.type === "table").length,
      );
      assert(
        sections.filter((b) => b.type === "list").length >=
          original.filter((b) => b.type === "list").length,
      );
      if (lotDetails(product, lot.title, lot.units).conflict) countsToConfirm++;
    }
    const data = catalogProductJsonLd(lot, guide?.description);
    if (guide) assert(data.description.includes(guide.photo), lot.slug);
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
    const saved = cleanProductPhotos(lot.images);
    const cover = saved[Math.min(2, saved.length - 1)];
    const gallery = storefrontPhotos(lot.images);
    assert.equal(gallery[0], cover, lot.slug);
    assert.deepEqual(gallery.slice(3), saved.slice(3));
    assert.deepEqual([...gallery].sort(), [...saved].sort());
    assert.equal(images[0], new URL(cover, SEO_ORIGIN).href);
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
    photoNotes: photoNotes.size,
    countsToConfirm,
    uniqueTitles: titles.size,
    uniqueDescriptions: descriptions.size,
    photos,
  });
}
audit().finally(() => db.$disconnect());
