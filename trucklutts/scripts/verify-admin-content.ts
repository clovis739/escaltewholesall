/**
 * @file Checks admin content during local maintenance. Read the setup and cleanup steps before
 * running it; these scripts are not executed when customers browse the site.
 */

import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";
import { signSession, SESSION_COOKIE } from "../lib/session";

/**
 * Runs this file's verify admin content maintenance workflow. Setup, processing and cleanup belong
 * here so the operation can be followed from one entry point. Its database work changes saved
 * customer account, site setting records.
 */
async function main() {
  const load = createRequire(`${process.cwd()}/package.json`);
  const { chromium } = load(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
  const base = process.env.VERIFY_BASE_URL || "http://localhost:3011";
  const db = new PrismaClient();
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH,
  });
  let userId: string | undefined;
  const original = await db.siteSetting.findUnique({ where: { key: "i18n.en" } });
  try {
    const visitor = await browser.newPage();
    assert.equal((await visitor.goto(base + "/dashboard/site/copy"))?.status(), 404);
    const user = await db.user.create({
      data: {
        name: "Admin content check",
        email: `cms-check-${Date.now()}@example.invalid`,
        passwordHash: "disabled-test-account",
        role: "ADMIN",
      },
    });
    userId = user.id;
    const context = await browser.newContext();
    await context.addCookies([
      {
        name: SESSION_COOKIE,
        value: await signSession({ userId, role: "ADMIN", name: user.name }),
        url: base,
        httpOnly: true,
      },
    ]);
    const page = await context.newPage();
    await page.goto(base + "/dashboard/site/copy?q=Product%20gallery");
    await page.waitForLoadState("networkidle");
    const input = page.locator('textarea[name="copy:Product gallery"]');
    const previous = await input.inputValue();
    await input.fill("Inventory gallery verification");
    await page.getByRole("button", { name: "Save interface text" }).click();
    await page.getByRole("status").filter({ hasText: "Interface text saved" }).waitFor();
    await visitor.goto(base + "/lots/ssw-manifested-amazon-lpn");
    await visitor
      .getByRole("heading", { name: "Inventory gallery verification", exact: true })
      .waitFor();
    await page.goto(base + "/dashboard/site/copy?q=Product%20gallery");
    await page.waitForLoadState("networkidle");
    await page.locator('textarea[name="copy:Product gallery"]').fill(previous);
    await page.getByRole("button", { name: "Save interface text" }).click();
    await page.getByRole("status").filter({ hasText: "Interface text saved" }).waitFor();
    await page.goto(base + "/dashboard/site/notifications");
    await page.getByRole("heading", { name: "Email delivery status" }).waitFor();
    assert(await page.locator('[name="customerMessage"]').inputValue());
    const store = await db.seller
      .findFirstOrThrow({ where: { user: { role: "ADMIN" } }, orderBy: { createdAt: "asc" } })
      .catch(() => db.seller.findFirstOrThrow({ orderBy: { createdAt: "asc" } }));
    const lot = await db.lot.findFirstOrThrow({ where: { sellerId: store.id, status: "ACTIVE" } });
    await page.goto(base + `/dashboard/lots/${lot.id}/images`);
    await page.getByRole("heading", { name: "Image descriptions", exact: true }).waitFor();
    assert(await page.locator('[name="alt-0"]').inputValue());
    assert(await page.locator('[name="caption-0"]').count());
    console.log(
      "Verified owner-only CMS access, saved interface copy appearing publicly, restoration, notification settings and per-image description editor.",
    );
  } finally {
    await browser.close();
    if (original)
      await db.siteSetting.upsert({
        where: { key: "i18n.en" },
        create: original,
        update: { value: original.value, updatedById: original.updatedById },
      });
    else await db.siteSetting.deleteMany({ where: { key: "i18n.en" } });
    if (userId) await db.user.delete({ where: { id: userId } });
    await db.$disconnect();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
