/**
 * @file Checks storefront during local maintenance. Read the setup and cleanup steps before
 * running it; these scripts are not executed when customers browse the site.
 */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();
const catalog = JSON.parse(await readFile("data/truckloads/catalog.json", "utf8"));
const base = process.env.VERIFY_BASE_URL || "http://127.0.0.1:3000";
try {
  const lots = await db.lot.findMany();
  assert.equal(lots.length, catalog.products.length);
  for (const product of catalog.products) {
    const lot = lots.find((lot) => lot.catalogProductId === product.id);
    assert(lot, `Missing imported lot ${product.id}`);
    assert.equal(lot.description, product.description);
    assert.equal(lot.quoteOnly, false);
    const ownImages = new Map(product.images.map((image) => [image.url, image]));
    const gallery = lot.images.split("\n").filter(Boolean);
    assert.equal(
      gallery.length,
      new Set(product.images.map((image) => image.sha256)).size,
      `Incomplete gallery ${lot.id}`,
    );
    if (product.images.some((image) => image.usage_status === "approved_sample"))
      assert.equal(
        ownImages.get(gallery[0])?.usage_status,
        "approved_sample",
        `Reference used as cover ${lot.id}`,
      );
    for (const src of gallery) assert(ownImages.has(src), `Wrong product image: ${lot.id} ${src}`);
    if (!product.primary_offer_id)
      assert.equal(lot.priceCents, 0, `Unpublished price invented for ${lot.id}`);
  }
  for (const category of catalog.categories) {
    const imported = lots.filter((lot) => category.product_ids.includes(lot.catalogProductId));
    let html = "";
    for (let page = 1; page <= Math.max(1, Math.ceil(imported.length / 9)); page++)
      html += await (await fetch(`${base}/lots?category=${category.id}&page=${page}`)).text();
    for (const lot of imported)
      assert(html.includes(`/lots/${lot.slug}`), `Category ${category.id} lost ${lot.slug}`);
  }
  const home = await fetch(base);
  assert.equal(home.status, 200);
  const homeHtml = await home.text();
  assert(homeHtml.includes("Your next truckload starts here."));
  assert(homeHtml.includes("Escalate"));
  assert(!homeHtml.includes("images.unsplash.com"));
  for (const route of [
    "/lots",
    "/truckloads",
    "/pallets",
    "/categories",
    "/search?q=Amazon",
    "/lots?category=clothing",
    "/about",
    "/shipping",
    "/how-to-buy",
    "/contact",
    "/quote?lot=amazon-clothing-truckload",
    "/login",
    "/register",
    "/es/lots",
    "/help/placing-an-order",
    "/legal/terms",
    "/legal/privacy",
  ]) {
    const response = await fetch(base + route);
    assert.equal(response.status, 200, `Failed route ${route}`);
    console.log(`OK ${route}`);
  }
  for (const product of catalog.products) {
    const response = await fetch(`${base}/lots/${product.slug}`);
    assert.equal(response.status, 200, `Failed product ${product.id}`);
    const html = await response.text();
    const lot = lots.find((lot) => lot.catalogProductId === product.id);
    const gallery = lot.images.split("\n").filter(Boolean);
    assert.equal(
      [...html.matchAll(/aria-label="Show photo /g)].length,
      gallery.length > 1 ? gallery.length : 0,
      `Missing gallery controls ${product.id}`,
    );
    for (const src of gallery)
      assert(html.includes(src), `Missing source image ${product.id}: ${src}`);
    assert(html.includes("View full-size image"), `Missing full-size link ${product.id}`);
    assert(!html.includes(">$0.00<"), `Unpriced product shown as free ${product.id}`);
    const published =
      catalog.offers.find((offer) => offer.id === product.primary_offer_id) ??
      catalog.offers.find(
        (offer) => offer.product_id === product.id && offer.kind === "starting_at",
      );
    if (lot.priceCents === 0 && !published)
      assert(html.includes("No current price published."), `Missing unpriced state ${product.id}`);
    assert(
      html.includes(
        lot.priceCents > 0
          ? "Add to cart"
          : published
            ? "Final load total varies"
            : "Price unavailable",
      ),
      `Missing purchase state ${product.id}`,
    );
    assert(!html.includes("Request this lot"), `Unexpected quote action ${product.id}`);
    assert(
      html.includes(
        product.description
          .replaceAll("&", "&amp;")
          .replaceAll("'", "&#x27;")
          .replaceAll('"', "&quot;"),
      ) || html.includes(product.description),
      `Missing description ${product.id}`,
    );
  }
  const sample = catalog.products[0].images.find(
    (image) => image.usage_status === "approved_sample",
  );
  const imageResponse = await fetch(base + sample.url);
  assert.equal(imageResponse.status, 200);
  assert(imageResponse.headers.get("content-type").startsWith("image/"));
  const absent = await fetch(base + "/lots/no-such-lot");
  assert.equal(absent.status, 404);
  const admin = await fetch(base + "/dashboard");
  assert.equal(admin.status, 404);
  const quoteHtml = await (await fetch(base + "/quote?lot=amazon-clothing-truckload")).text();
  const hidden = [...quoteHtml.matchAll(/<input[^>]*type="hidden"[^>]*>/g)].map((match) => {
    const name = match[0].match(/name="([^"]+)"/)?.[1];
    const value = match[0].match(/value="([^"]*)"/)?.[1] ?? "";
    return { name, value: value.replaceAll("&quot;", '"').replaceAll("&amp;", "&") };
  });
  assert(
    hidden.some((field) => field.name?.startsWith("$ACTION_")),
    "Quote form must expose its server action",
  );
  const probe = `migration-check-${Date.now()}@example.invalid`;
  const form = new FormData();
  for (const field of hidden) if (field.name) form.set(field.name, field.value);
  form.set("topic", "CONTACT");
  form.set("name", "Local migration verification");
  form.set("email", probe);
  form.set("company", "Local test");
  form.set(
    "body",
    "Local verification of the Amazon Clothing lot quote form. Not a customer request.",
  );
  try {
    const response = await fetch(base + "/quote?lot=amazon-clothing-truckload", {
      method: "POST",
      body: form,
      headers: { Origin: base },
    });
    assert.equal(response.status, 200);
    const inquiry = await db.inquiry.findFirst({ where: { email: probe } });
    assert(inquiry && inquiry.body.includes("Amazon Clothing"), "Quote request was not saved");
    console.log("OK quote form persisted its local inquiry");
  } finally {
    await db.inquiry.deleteMany({ where: { email: probe } });
  }
  console.log(
    `Verified ${lots.length} JSON imports, product galleries, all product pages, public routes, image serving and staff guard.`,
  );
} finally {
  await db.$disconnect();
}
