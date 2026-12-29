/**
 * @file Checks brand blog during local maintenance. Read the setup and cleanup steps before
 * running it; these scripts are not executed when customers browse the site.
 */

import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdir, readFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
const posts = JSON.parse(await readFile("content/escalatewholesale-blog.json", "utf8"));
const base = process.env.VERIFY_BASE_URL || "http://127.0.0.1:3000";
const directory = path.join(os.tmpdir(), "trucklutts-brand-blog-qa");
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
    await page.goto(base + "/blog", { waitUntil: "domcontentloaded" });
    await page.getByRole("heading", { name: "The Escalate Journal", exact: true }).waitFor();
    for (const post of posts)
      assert(
        (await page.locator(`a[href="/blog/${post.slug}"]`).count()) > 0,
        `Missing article ${post.slug}`,
      );
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.screenshot({ path: path.join(directory, `journal-${width}.png`) });
    await page.locator(`a[href="/blog/${posts[1].slug}"]`).first().click();
    await page.getByRole("heading", { name: posts[1].title, exact: true }).waitFor();
    await page.getByRole("heading", { name: "Sources and editorial notes", exact: true }).waitFor();
    const question = page.getByRole("button", {
      name: "Why can I see a unit price without an Add to cart button?",
      exact: true,
    });
    await question.click();
    assert.equal(await question.getAttribute("aria-expanded"), "true");
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const imageFailures = await page
      .locator("main img")
      .evaluateAll((images) =>
        images
          .filter((image) => image.complete && image.naturalWidth === 0)
          .map((image) => image.src),
      );
    assert.deepEqual(imageFailures, []);
    await page.screenshot({ path: path.join(directory, `article-${width}.png`) });
    assert.deepEqual(errors, []);
    console.log(`OK ${width}px: logo, journal, source links, article navigation, FAQ and layout`);
    await page.close();
  }
  console.log(`Screenshots: ${directory}`);
} finally {
  await browser.close();
}
