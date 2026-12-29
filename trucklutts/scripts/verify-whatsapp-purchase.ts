/**
 * @file Checks whatsapp purchase during local maintenance. Read the setup and cleanup steps before
 * running it; these scripts are not executed when customers browse the site.
 */

import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";
import { signSession, SESSION_COOKIE } from "../lib/session";

/**
 * Runs this file's verify whatsapp purchase maintenance workflow. Setup, processing and cleanup
 * belong here so the operation can be followed from one entry point. Its database work changes
 * saved customer account, cart item records.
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
  let buyerId: string | undefined;
  try {
    const lot = await db.lot.findFirstOrThrow({
      where: { status: "ACTIVE", priceCents: { gt: 0 }, available: { gt: 0 } },
    });
    const buyer = await db.user.create({
      data: {
        name: "WhatsApp Buyer",
        email: `whatsapp-test-${Date.now()}@example.invalid`,
        phone: "+525551234567",
        businessName: "Test Warehouse",
        shipAddress: "Old saved address",
        passwordHash: "NEVER-SHARE-PASSWORD",
      },
    });
    buyerId = buyer.id;
    await db.cartItem.create({ data: { userId: buyer.id, lotId: lot.id, quantity: 2 } });
    for (const signedIn of [false, true]) {
      const context = await browser.newContext();
      await context.route("https://wa.me/**", (route: { abort: () => Promise<void> }) =>
        route.abort(),
      );
      await context.addInitScript(() => {
        window.open = ((url: string | URL | undefined) => {
          (window as unknown as { capturedWhatsApp: string }).capturedWhatsApp = String(url);
          return null;
        }) as typeof window.open;
      });
      if (signedIn)
        await context.addCookies([
          {
            name: SESSION_COOKIE,
            value: await signSession({ userId: buyer.id, name: buyer.name, role: buyer.role }),
            url: base,
            httpOnly: true,
          },
        ]);
      const page = await context.newPage();
      await page.goto(base + "/lots");
      await page.waitForLoadState("networkidle");
      const trigger = page.locator('[data-whatsapp-order="available"] button').first();
      await trigger.click();
      const dialog = page.getByRole("dialog");
      await dialog.waitFor();
      assert.equal(await dialog.locator('[name="name"]').inputValue(), signedIn ? buyer.name : "");
      for (const width of [320, 390, 1440]) {
        await page.setViewportSize({ width, height: 950 });
        const box = await dialog.boundingBox();
        assert(box && box.x >= 0 && box.x + box.width <= width + 1 && box.height <= 920);
      }
      await dialog.locator('[name="name"]').fill("Request Buyer");
      await dialog.locator('[name="phone"]').fill("+237600000000");
      await dialog.locator('[name="email"]').fill("request@example.invalid");
      await dialog.locator('[name="address"]').fill("Reviewed delivery address");
      await dialog.getByRole("button", { name: "Continue to WhatsApp", exact: true }).click();
      const captured = await page.evaluate(
        () => (window as unknown as { capturedWhatsApp: string }).capturedWhatsApp,
      );
      const url = new URL(captured);
      assert.equal(url.pathname, "/18182746389");
      const message = url.searchParams.get("text")!;
      for (const expected of [
        "Request Buyer",
        "+237600000000",
        "request@example.invalid",
        "Reviewed delivery address",
        "/lots/",
      ])
        assert(message.includes(expected), expected);
      assert(!message.includes("NEVER-SHARE") && !message.includes(buyer.id));
      await dialog.press("Escape");
      await dialog.waitFor({ state: "hidden" });
      assert(await trigger.evaluate((element: HTMLElement) => element === document.activeElement));
      if (signedIn) {
        for (const prefix of ["", "/es"]) {
          await page.goto(base + prefix + "/checkout");
          await page.waitForLoadState("networkidle");
          await page.locator('[name="shipName"]').fill("Current receiver");
          await page.locator('[name="phone"]').fill("+525559999999");
          await page.locator('[name="shipAddress"]').fill("Current unsaved address");
          await page.locator('[name="notes"]').fill("Delivery test notes");
          await page.locator('[name="poNumber"]').fill("PO-CURRENT");
          await page.locator('[data-whatsapp-order="available"] button').first().click();
          await dialog.waitFor();
          assert(
            (await dialog.locator('[name="address"]').inputValue()).includes(
              "Current unsaved address",
            ),
          );
          assert.equal(await dialog.locator('[name="phone"]').inputValue(), "+525559999999");
          await dialog.locator('button[type="submit"]').click();
          const checkoutUrl = new URL(
            await page.evaluate(
              () => (window as unknown as { capturedWhatsApp: string }).capturedWhatsApp,
            ),
          );
          const checkoutMessage = checkoutUrl.searchParams.get("text")!;
          for (const expected of [
            "WhatsApp Buyer",
            "Current receiver",
            "Current unsaved address",
            "PO-CURRENT",
            "Delivery test notes",
            `2 x`,
            lot.slug,
          ])
            assert(checkoutMessage.includes(expected), expected);
          assert(
            !checkoutMessage.includes("Old saved address") &&
              !checkoutMessage.includes("NEVER-SHARE"),
          );
          assert(checkoutMessage.includes(prefix ? "MXN" : "$"));
          await dialog.press("Escape");
        }
      }
      await context.close();
    }
    console.log(
      "Verified guest/card purchase, saved buyer details, current checkout data, English/Spanish currency, mobile dialog and admin number. WhatsApp opening intercepted; no messages sent.",
    );
  } finally {
    await browser.close();
    if (buyerId) await db.user.delete({ where: { id: buyerId } });
    await db.$disconnect();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
