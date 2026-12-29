/**
 * @file Checks gallery checkout during local maintenance. Read the setup and cleanup steps before
 * running it; these scripts are not executed when customers browse the site.
 */

import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";
import { signSession, SESSION_COOKIE } from "../lib/session";
import { emailConfigured } from "../lib/email-client";

/**
 * Runs this file's verify gallery checkout maintenance workflow. Setup, processing and cleanup
 * belong here so the operation can be followed from one entry point. Its database work changes
 * saved customer account, cart item, inventory lot, order, site setting records.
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
  let orderId: string | undefined;
  try {
    const lots = await db.lot.findMany({ where: { status: "ACTIVE" }, select: { slug: true } });
    const page = await browser.newPage();
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 950 });
      await page.goto(`${base}/lots/ssw-manifested-amazon-lpn`);
      await page.waitForLoadState("networkidle");
      const gallery = page.getByRole("region", { name: "Product image gallery", exact: true });
      const zoom = gallery.locator("[data-product-zoom]").first();
      const bounds = await zoom.boundingBox();
      const container = await zoom.evaluate((element: HTMLElement) => {
        const box = element.closest(".container-pp")?.getBoundingClientRect();
        return box ? { width: box.width } : null;
      });
      assert(
        bounds && container && bounds.width >= container.width - 100,
        "Gallery should fill the page content width",
      );
      const image = zoom.locator("img");
      await image.evaluate((element: HTMLImageElement) => element.decode());
      await zoom.hover({ position: { x: bounds.width * 0.25, y: bounds.height * 0.4 } });
      assert((await zoom.locator(":scope > div").getAttribute("style"))?.includes("scale(2.5)"));
      const firstOrigin = await zoom
        .locator(":scope > div")
        .evaluate((element: HTMLElement) => element.style.transformOrigin);
      await zoom.hover({ position: { x: bounds.width * 0.75, y: bounds.height * 0.6 } });
      assert.notEqual(
        await zoom
          .locator(":scope > div")
          .evaluate((element: HTMLElement) => element.style.transformOrigin),
        firstOrigin,
      );
      await page.getByRole("heading", { level: 1 }).hover();
      assert((await zoom.locator(":scope > div").getAttribute("style"))?.includes("scale(1)"));
      await zoom.focus();
      await zoom.press("Enter");
      await zoom.press("ArrowRight");
      assert((await zoom.locator(":scope > div").getAttribute("style"))?.includes("60%"));
      await zoom.press("Escape");
      await gallery.getByRole("button", { name: "View full-size image", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Full-size product image" });
      await dialog.waitFor();
      const expanded = await dialog.boundingBox();
      assert(expanded && expanded.width > width * 0.85);
      await dialog.press("Escape");
      assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    }
    for (const route of [
      "/",
      "/lots",
      "/about",
      "/how-to-buy",
      "/blog",
      ...lots.map((lot) => `/lots/${lot.slug}`),
    ]) {
      await page.goto(base + route);
      await page.waitForLoadState("domcontentloaded");
      const presentation = await page.evaluate(() =>
        [
          document.body.innerText,
          ...Array.from(document.images).map((image) => `${image.alt} ${image.title}`),
          ...Array.from(document.querySelectorAll("meta[content]")).map((meta) =>
            meta.getAttribute("content"),
          ),
        ].join("\n"),
      );
      assert(!/\bsamples?\b/i.test(presentation), `Unwanted image wording at ${route}`);
    }
    assert(
      !emailConfigured(),
      "This local checkout verification must not send real email; run the intercepted email test separately.",
    );
    const lot = await db.lot.findFirstOrThrow({
      where: { status: "ACTIVE", priceCents: { gt: 0 }, available: { gt: 0 } },
      orderBy: { priceCents: "desc" },
    });
    const user = await db.user.create({
      data: {
        name: "Checkout flow check",
        email: `order-flow-${Date.now()}@example.invalid`,
        phone: "+525551234567",
        passwordHash: "disabled-test-account",
      },
    });
    userId = user.id;
    await db.cartItem.create({ data: { userId, lotId: lot.id, quantity: 1 } });
    const context = await browser.newContext();
    await context.addCookies([
      {
        name: SESSION_COOKIE,
        value: await signSession({ userId, name: user.name, role: "BUYER" }),
        url: base,
        httpOnly: true,
      },
    ]);
    const checkout = await context.newPage();
    await checkout.goto(base + "/checkout");
    await checkout.waitForLoadState("networkidle");
    for (const [name, value] of Object.entries({
      shipName: "Receiving Warehouse",
      shipAddress: "123 Test Street",
      shipCity: "Monterrey",
      shipPostal: "64000",
      phone: "+525551234567",
      notes: "Order flow verification",
    }))
      await checkout.locator(`[name="${name}"]`).fill(value);
    await checkout.locator("#shipRegion").click();
    await checkout.getByRole("option", { name: "Nuevo León", exact: true }).click();
    await checkout.locator('[name="terms"]').check();
    await checkout
      .locator('button[type="submit"]')
      .filter({ hasText: "Save request" })
      .last()
      .click();
    await checkout.waitForURL(/\/orders\//, { timeout: 45000 });
    const order = await db.order.findFirstOrThrow({ where: { userId }, include: { items: true } });
    orderId = order.id;
    assert.equal(order.status, "PENDING");
    assert.equal(order.shipAddress, "123 Test Street");
    assert.equal(order.items[0].quantity, 1);
    assert.equal(
      (await db.lot.findUniqueOrThrow({ where: { id: lot.id } })).available,
      lot.available - 1,
    );
    assert.equal(await db.cartItem.count({ where: { userId } }), 0);
    console.log(
      `Verified full-width cursor/keyboard zoom, full-size viewer, ${lots.length} product pages without unwanted wording and a real pending checkout transaction. No live email or WhatsApp message sent.`,
    );
  } finally {
    await browser.close();
    if (userId) {
      const order = orderId
        ? await db.order.findUnique({ where: { id: orderId }, include: { items: true } })
        : await db.order.findFirst({ where: { userId }, include: { items: true } });
      if (order) {
        for (const item of order.items)
          await db.lot.update({
            where: { id: item.lotId },
            data: { available: { increment: item.quantity }, status: "ACTIVE" },
          });
        await db.order.delete({ where: { id: order.id } });
      }
      await db.siteSetting.deleteMany({ where: { key: `pref.locale.${userId}` } });
      await db.user.delete({ where: { id: userId } });
    }
    await db.$disconnect();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
