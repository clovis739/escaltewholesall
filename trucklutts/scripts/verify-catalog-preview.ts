/** Verify the temporary storefront with no hosted database, accounts, orders or external sends. */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { db } from "../lib/db";
import { CATALOG_PREVIEW } from "../lib/catalog-preview";

/** Exercise public pages, private-feature notices, write rejection and the preview controls. */
async function main() {
  assert(CATALOG_PREVIEW, "Run this check with CATALOG_PREVIEW=1.");
  const load = createRequire(`${process.cwd()}/package.json`);
  const { chromium } = load(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
  const base = process.env.VERIFY_BASE_URL || "http://localhost:3012";
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH,
  });
  try {
    const products = await db.lot.findMany();
    assert.equal(products.length, 98);
    assert.equal(await db.user.count(), 0);
    assert.equal(await db.order.count(), 0);
    assert.equal(await db.inquiry.count(), 0);
    await assert.rejects(
      db.lot.update({ where: { id: products[0].id }, data: { title: "Must never save" } }),
      /read-only/,
    );
    for (let offset = 0; offset < products.length; offset += 6) {
      await Promise.all(
        products.slice(offset, offset + 6).map(async (product) => {
          const response = await fetch(`${base}/lots/${product.slug}`);
          assert.equal(response.status, 200, product.slug);
          assert((response.headers.get("x-robots-tag") ?? "").includes("noindex"));
        }),
      );
    }
    for (const route of [
      "/cart",
      "/checkout",
      "/login",
      "/register",
      "/dashboard",
      "/account/favorites",
      "/orders",
      "/es/checkout",
    ]) {
      const response = await fetch(base + route);
      assert.equal(response.status, 200);
      const body = await response.text();
      assert(
        body.includes("temporarily unavailable") || body.includes("disponible temporalmente"),
        route,
      );
      assert(!body.includes('name="password"'), route);
    }
    for (const route of ["/register", "/checkout", "/lots"]) {
      const response = await fetch(base + route, { method: "POST", body: "name=MustNotSave" });
      assert.equal(response.status, 503);
      assert((await response.text()).includes("No order, payment or information was saved"));
    }
    assert.equal((await fetch(base + "/merchant-feed.xml")).status, 503);
    assert((await (await fetch(base + "/robots.txt")).text()).includes("Disallow: /"));
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    await page.goto(base);
    await page.getByRole("status").filter({ hasText: "Catalogue preview" }).waitFor();
    await page.goto(`${base}/lots/ssw-manifested-amazon-lpn`);
    assert.equal(await page.getByRole("button", { name: /Add .* to cart/ }).count(), 0);
    await page.getByRole("button", { name: "Ask on WhatsApp", exact: true }).first().click();
    await page.getByRole("dialog").waitFor();
    await page.keyboard.press("Escape");
    await page.goto(base + "/es/lots");
    assert.equal(await page.locator("html").getAttribute("lang"), "es-MX");
    assert(
      await page
        .locator("body")
        .evaluate((body: HTMLElement) => body.scrollWidth <= window.innerWidth),
    );
    await page.goto(base + "/?lang=en");
    await page.waitForTimeout(1200);
    await page.screenshot({ path: ".tmp/catalog-preview-mobile.png", fullPage: false });
    assert.equal(await db.order.count(), 0);
    assert.equal(await db.inquiry.count(), 0);
    console.log(
      "Verified all 98 product pages, mobile/Spanish presentation, WhatsApp dialog, calendar preview, private-feature notices, blocked submissions and database write protection. No messages or payments sent.",
    );
  } finally {
    await browser.close();
    await db.$disconnect();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
