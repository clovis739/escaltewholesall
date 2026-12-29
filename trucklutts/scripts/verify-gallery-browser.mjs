/**
 * @file Checks gallery browser during local maintenance. Read the setup and cleanup steps before
 * running it; these scripts are not executed when customers browse the site.
 */

import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const browser = await chromium.launch({
  headless: true,
  ...(process.env.PLAYWRIGHT_EXECUTABLE_PATH
    ? { executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH }
    : {}),
});
const base = process.env.VERIFY_BASE_URL || "http://127.0.0.1:3000";
const screenshots = path.join(tmpdir(), "trucklutts-gallery-qa");
await mkdir(screenshots, { recursive: true });
try {
  for (const viewport of [
    { width: 1440, height: 1000 },
    { width: 390, height: 844 },
  ]) {
    const page = await browser.newPage({ viewport });
    page.setDefaultTimeout(15000);
    page.setDefaultNavigationTimeout(30000);
    const errors = [];
    page.on("pageerror", (error) => errors.push(error.message));
    for (const [slug, imageCount] of [
      ["target-mediums-truckload", 7],
      ["new-bedding-truckload", 4],
      ["overstock-housewares-pallets", 23],
      ["paper-products-diapers-truckload", 3],
      ["amazon-shoes-truckloads", 1],
    ]) {
      await page.goto(`${base}/lots/${slug}`, { waitUntil: "domcontentloaded" });
      const gallery = page.getByRole("region", { name: "Product image gallery" });
      await gallery.waitFor();
      const main = gallery.locator("img").first();
      await main.waitFor();
      /**
       * Provides the loaded step used by verify gallery browser.
       */
      const loaded = () => main.evaluate((image) => image.complete && image.naturalWidth > 0);
      await page.waitForFunction(() =>
        [...document.querySelectorAll('section[aria-label="Product image gallery"] img')]
          .slice(0, 1)
          .every((image) => image.complete && image.naturalWidth > 0),
      );
      assert(await loaded(), `Broken initial image ${slug}`);
      await gallery.getByText(`1 of ${imageCount} images`, { exact: true }).waitFor();
      if (imageCount > 1) {
        const initialSrc = await main.getAttribute("src");
        await gallery.getByRole("button", { name: "Next photo", exact: true }).click();
        await gallery.getByText(`2 of ${imageCount} images`, { exact: true }).waitFor();
        assert.notEqual(await main.getAttribute("src"), initialSrc);
        await gallery.getByRole("button", { name: "Next photo", exact: true }).press("ArrowLeft");
        await gallery.getByText(`1 of ${imageCount} images`, { exact: true }).waitFor();
        const thumbnails = gallery.locator('button[aria-label^="Show photo "]');
        assert.equal(await thumbnails.count(), imageCount);
        await thumbnails.last().click();
        await gallery.getByText(`${imageCount} of ${imageCount} images`, { exact: true }).waitFor();
        assert.equal(await thumbnails.last().getAttribute("aria-pressed"), "true");
        await page.waitForFunction(() => {
          const image = document.querySelector('section[aria-label="Product image gallery"] img');
          return image.complete && image.naturalWidth > 0;
        });
        await gallery.getByRole("button", { name: "View full-size image", exact: true }).click();
        const viewer = page.getByRole("dialog", { name: "Full-size product image" });
        await viewer.waitFor();
        assert.equal(
          await viewer.locator("img").getAttribute("src"),
          await main.getAttribute("src"),
        );
        await viewer.press("Escape");
      }
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        `Horizontal overflow ${slug} ${viewport.width}px`,
      );
      console.log(`OK ${viewport.width}px: ${slug}, ${imageCount} images`);
    }
    await page.goto(`${base}/lots/new-bedding-truckload`);
    await page
      .getByRole("region", { name: "Product image gallery" })
      .screenshot({ path: path.join(screenshots, `gallery-${viewport.width}.png`) });
    assert.deepEqual(errors, [], `Browser errors at ${viewport.width}px`);
    await page.close();
  }
  console.log(
    `Gallery navigation, keyboard, thumbnails, full-size viewer and mobile layout passed. Screenshots: ${screenshots}`,
  );
} finally {
  await browser.close();
}
