/**
 * @file Checks pagination during local maintenance. Read the setup and cleanup steps before
 * running it; these scripts are not executed when customers browse the site.
 */

import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";
import { pageCount, pageHref, pageParam, pageWindow } from "../lib/pagination";
import { signSession, SESSION_COOKIE } from "../lib/session";

/**
 * Runs this file's verify pagination maintenance workflow. Setup, processing and cleanup belong
 * here so the operation can be followed from one entry point. Its database work changes saved
 * customer account records.
 */
async function main() {
  assert.equal(pageParam("Infinity"), 1);
  assert.equal(pageParam("-4"), 1);
  assert.equal(pageParam("2.9"), 2);
  assert.equal(pageParam(["4", "2"], 3), 3);
  assert.equal(pageCount(98, 9), 11);
  assert.equal(pageCount(0, 9), 1);
  assert.equal(
    pageHref("/es/lots", { category: "clothing", sort: "price_asc", page: 7 }, 1),
    "/es/lots?category=clothing&sort=price_asc",
  );
  assert.equal(
    pageHref("/es?value=2", { recent: 3 }, 4, "recent", "recently-added"),
    "/es?value=2&recent=4#recently-added",
  );
  for (let pages = 2; pages <= 25; pages++)
    for (let current = 1; current <= pages; current++) {
      const numbers = pageWindow(current, pages).filter(
        (number): number is number => number !== null,
      );
      assert(numbers.includes(1) && numbers.includes(pages) && numbers.includes(current));
      assert.equal(numbers.length, new Set(numbers).size);
      assert(numbers.length <= 5);
    }
  const db = new PrismaClient();
  const loadModule = createRequire(`${process.cwd()}/package.json`);
  const { chromium } = loadModule(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
  const base = process.env.VERIFY_BASE_URL || "http://localhost:3011";
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH,
  });
  let staffId: string | undefined;
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(base + "/lots?brand=Amazon&sort=price_asc");
    await page.waitForLoadState("networkidle");
    const pager = page.locator('[data-pagination="shared"]');
    assert.equal(await pager.count(), 1);
    assert.equal(await page.locator("article.inventory-card").count(), 9);
    const before = await page.locator("article.inventory-card h3").allTextContents();
    await pager.getByRole("link", { name: "Next page", exact: true }).click();
    await page.waitForURL((url: URL) => url.searchParams.get("page") === "2");
    await page.waitForLoadState("networkidle");
    const url = new URL(page.url());
    assert.equal(url.searchParams.get("brand"), "Amazon");
    assert.equal(url.searchParams.get("sort"), "price_asc");
    assert.equal(url.searchParams.get("page"), "2");
    assert.notDeepEqual(await page.locator("article.inventory-card h3").allTextContents(), before);
    assert.equal(await pager.locator('[aria-current="page"]').innerText(), "2");
    assert(!(await pager.innerText()).includes("Showing"));
    for (const route of ["/new", "/trending", "/collections/truckload-deals"]) {
      const response = await page.goto(base + route);
      if (route.includes("collections") && response?.status() === 404) continue;
      assert.equal(response?.status(), 200);
      await page.waitForLoadState("networkidle");
      assert((await page.locator("article.inventory-card").count()) <= 9);
      if ((await page.locator("article.inventory-card").count()) === 9)
        assert.equal(await pager.count(), 1);
    }
    await page.goto(base + "/es/lots?page=2");
    await page.waitForLoadState("networkidle");
    const next = pager.locator('a[rel="next"]');
    assert((await next.getAttribute("href"))?.startsWith("/es/lots?"));
    for (const width of [320, 390, 1440]) {
      await page.setViewportSize({ width, height: 950 });
      assert(
        await pager.evaluate((element: HTMLElement) => element.scrollWidth <= element.clientWidth),
        `Pagination overflows at ${width}`,
      );
    }
    const staff = await db.user.create({
      data: {
        name: "Pagination check",
        email: `pagination-${Date.now()}@example.invalid`,
        passwordHash: "disabled-test-account",
        role: "ADMIN",
      },
    });
    staffId = staff.id;
    await context.addCookies([
      {
        name: SESSION_COOKIE,
        value: await signSession({ userId: staff.id, name: staff.name, role: staff.role }),
        url: base,
        httpOnly: true,
      },
    ]);
    await page.setViewportSize({ width: 1440, height: 950 });
    await page.goto(base + "/dashboard/lots?page=2&sort=created&dir=desc");
    await page.waitForLoadState("networkidle");
    assert.equal(await pager.count(), 1);
    assert.equal(await pager.locator('[aria-current="page"]').innerText(), "2");
    await page.goto(base + "/dashboard/lots?page=999");
    await page.waitForLoadState("networkidle");
    assert.equal(
      await pager.locator('[aria-current="page"]').innerText(),
      String(pageCount(await db.lot.count({ where: { status: { not: "DRAFT" } } }), 25)),
    );
    await page.goto(base + "/dashboard/site/translations");
    await page.waitForLoadState("networkidle");
    assert.equal(await pager.count(), 1);
    assert.equal(await pager.locator('[aria-current="page"]').innerText(), "1");
    const textarea = page.locator('textarea[id^="tr-"]').first();
    const key = await textarea.getAttribute("id");
    const edited = (await textarea.inputValue()) + " pagination-check";
    await textarea.fill(edited);
    await pager.getByRole("button", { name: "Next page", exact: true }).click();
    assert.equal(await pager.locator('[aria-current="page"]').innerText(), "2");
    await pager.getByRole("button", { name: "Previous page", exact: true }).click();
    assert.equal(await page.locator(`[id="${key}"]`).inputValue(), edited);
    console.log(
      "Verified shared storefront/admin/state pagination, nine-card grids, filters, locale URLs, page bounds, mobile layout and preservation of unsaved editor changes. No edits saved.",
    );
  } finally {
    await browser.close();
    if (staffId) await db.user.delete({ where: { id: staffId } });
    await db.$disconnect();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
