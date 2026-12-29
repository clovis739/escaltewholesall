/**
 * @file Checks filters browser during local maintenance. Read the setup and cleanup steps before
 * running it; these scripts are not executed when customers browse the site.
 */

import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const base = process.env.VERIFY_BASE_URL || "http://127.0.0.1:3000";
const directory = path.join(os.tmpdir(), "trucklutts-filters-qa");
await mkdir(directory, { recursive: true });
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
    await page.goto(base + "/lots", { waitUntil: "domcontentloaded" });
    const sidebar = page.getByRole("complementary", { name: "Inventory filters" });
    /**
     * Provides the open mobile step used by verify filters browser.
     */
    const openMobile = async () => {
      if (width < 1024) await sidebar.getByRole("button", { name: /^Filters/ }).click();
    };
    await openMobile();
    const category = sidebar.getByRole("region", { name: "Category", exact: true });
    await category.getByRole("searchbox", { name: "Find a category" }).fill("bedding");
    assert.equal(await category.locator("details").count(), 1);
    await category.getByRole("link", { name: /^Bedding and textiles/ }).click();
    await page.waitForURL(/category=bedding/);
    await openMobile();
    await sidebar
      .getByRole("region", { name: "Category", exact: true })
      .getByRole("link", { name: /^Bedding and textiles/ })
      .waitFor();
    assert.equal(
      await sidebar
        .getByRole("link", { name: /^Bedding and textiles/ })
        .getAttribute("aria-current"),
      "true",
    );
    await page.goto(base + "/lots", { waitUntil: "domcontentloaded" });
    await openMobile();
    const brands = sidebar.getByRole("region", { name: "Brand", exact: true });
    await brands.getByRole("searchbox", { name: "Find a brand" }).fill("amazon");
    assert((await brands.getByRole("link", { name: /^Amazon/ }).count()) >= 1);
    await brands.getByRole("searchbox", { name: "Find a brand" }).fill("zzzzzz");
    await brands.getByRole("status").waitFor();
    await brands.getByRole("button", { name: "Clear brand search" }).click();
    await brands.getByRole("searchbox", { name: "Find a brand" }).fill("Amazon");
    await brands.locator('a[href="/lots?brand=Amazon"]').click();
    await page.waitForURL(/brand=Amazon(?:&|$)/);
    await openMobile();
    const conditions = sidebar.getByRole("region", { name: "Condition", exact: true });
    await conditions.getByRole("link", { name: /^New \/ Overstock/ }).click();
    await page.waitForURL(/condition=NEW/);
    assert.equal(new URL(page.url()).searchParams.get("brand"), "Amazon");
    await openMobile();
    await sidebar
      .getByRole("region", { name: "Condition", exact: true })
      .getByRole("link", { name: /^New \/ Overstock/ })
      .waitFor();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await sidebar.screenshot({ path: path.join(directory, `filters-${width}.png`) });
    if (width < 1024) {
      await sidebar.getByRole("button", { name: "Show results", exact: true }).click();
      assert.equal(
        await sidebar.getByRole("button", { name: /^Filters/ }).getAttribute("aria-expanded"),
        "false",
      );
    }
    assert.deepEqual(errors, []);
    console.log(
      `OK ${width}px: category search, selection, brand search/empty state, combined filters and mobile disclosure`,
    );
    await page.close();
  }
  console.log(`Screenshots: ${directory}`);
} finally {
  await browser.close();
}
