/**
 * @file Checks inventory cards during local maintenance. Read the setup and cleanup steps before
 * running it; these scripts are not executed when customers browse the site.
 */

import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
import os from "node:os";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const base = process.env.VERIFY_BASE_URL || "http://127.0.0.1:3000";
const catalog = JSON.parse(await readFile("data/truckloads/catalog.json", "utf8"));
const output = path.join(os.tmpdir(), "trucklutts-inventory-qa");
await mkdir(output, { recursive: true });
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH
    ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH }
    : {}),
});
try {
  for (const width of [1440, 390]) {
    const page = await browser.newPage({
      viewport: { width, height: 1000 },
      reducedMotion: "reduce",
    });
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto(`${base}/lots`, { waitUntil: "domcontentloaded" });
    const card = page.locator("article.inventory-card").first();
    await card.waitFor();
    await card.scrollIntoViewIfNeeded();
    assert.equal(await card.locator("dl > div").count(), 5);
    await card.getByRole("link", { name: "View details", exact: true }).waitFor();
    assert(await card.locator("h3").textContent());
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await card.screenshot({ path: path.join(output, `card-${width}.png`) });
    await page.screenshot({ path: path.join(output, `listing-${width}.png`) });
    await card.getByRole("link", { name: "View details", exact: true }).click();
    await page.getByRole("region", { name: "Product image gallery" }).waitFor();
    for (const [slug, expected, isPurchasable] of [
      ["ssw-amazon-lpn-shoes", "$8.56", false],
      ["ssw-target-fc-clothing", "$13,350", true],
      ["ssw-trget-mix-undergarments", "$54,792", true],
      ["ssw-build-a-custom-load-florida", "$304.16", false],
    ]) {
      await page.goto(`${base}/lots/${slug}`, { waitUntil: "domcontentloaded" });
      const purchase = page.locator("aside").first();
      assert((await purchase.innerText()).includes(expected), `Wrong price ${slug}`);
      assert.equal(
        await purchase.getByRole("button", { name: /^Add .+ to cart$/ }).count(),
        isPurchasable ? 1 : 0,
      );
      const gallery = page.getByRole("region", { name: "Product image gallery" });
      const thumbnails = gallery.locator("button[aria-pressed]");
      if ((await thumbnails.count()) > 1) {
        await thumbnails.last().click();
        assert.equal(await thumbnails.last().getAttribute("aria-pressed"), "true");
      }
    }
    assert.deepEqual(errors, []);
    console.log(
      `OK ${width}px: card layout, detail links, galleries, unit prices and cart eligibility`,
    );
    await page.close();
  }
  const page = await browser.newPage();
  await page.goto(base, { waitUntil: "domcontentloaded" });
  const images = catalog.products
    .filter((product) => product.supplier_id === "smartsource")
    .flatMap((product) => product.images.map((image) => image.url));
  const failures = [];
  for (let offset = 0; offset < images.length; offset += 12) {
    failures.push(
      ...(await page.evaluate(
        async (urls) => {
          const results = await Promise.all(
            urls.map(async (url) => {
              const image = new Image();
              image.src = url;
              try {
                await image.decode();
                return image.naturalWidth > 0 ? null : url;
              } catch {
                return url;
              }
            }),
          );
          return results.filter(Boolean);
        },
        images.slice(offset, offset + 12),
      )),
    );
  }
  assert.deepEqual(failures, [], "Source images that the browser cannot decode");
  console.log(
    `OK all ${images.length} new gallery files decode in the browser. Screenshots: ${output}`,
  );
} finally {
  await browser.close();
}
