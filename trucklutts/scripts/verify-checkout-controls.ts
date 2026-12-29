/**
 * @file Checks checkout controls during local maintenance. Read the setup and cleanup steps before
 * running it; these scripts are not executed when customers browse the site.
 */

import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";
import { signSession, SESSION_COOKIE } from "../lib/session";

/**
 * Runs this file's verify checkout controls maintenance workflow. Setup, processing and cleanup
 * belong here so the operation can be followed from one entry point. Its database work changes
 * saved customer account, cart item records.
 */
async function main() {
  const loadModule = createRequire(`${process.cwd()}/package.json`);
  const { chromium } = loadModule(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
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
      orderBy: { priceCents: "desc" },
    });
    const buyer = await db.user.create({
      data: {
        name: "Checkout controls check",
        email: `checkout-controls-${Date.now()}@example.invalid`,
        passwordHash: "disabled-test-account",
      },
    });
    buyerId = buyer.id;
    await db.cartItem.create({ data: { userId: buyer.id, lotId: lot.id, quantity: 1 } });
    const context = await browser.newContext();
    await context.addCookies([
      {
        name: SESSION_COOKIE,
        value: await signSession({ userId: buyer.id, name: buyer.name, role: buyer.role }),
        url: base,
        httpOnly: true,
      },
    ]);
    const page = await context.newPage();
    for (const route of ["/checkout", "/es/checkout"]) {
      await page.setViewportSize({ width: 1440, height: 1000 });
      await page.goto(base + route);
      await page.waitForLoadState("networkidle");
      const form = page.locator("form").filter({ has: page.locator("#shipCountry") });
      const whatsappLabel = route.startsWith("/es")
        ? "Pedir por WhatsApp"
        : "Order through WhatsApp";
      const topWhatsApp = page.getByRole("region", { name: whatsappLabel }).first();
      assert.equal(await topWhatsApp.count(), 1);
      assert(
        !(await topWhatsApp.evaluate((element: HTMLElement) => Boolean(element.closest("form")))),
      );
      const topBox = await topWhatsApp.boundingBox();
      assert(
        topBox && topBox.y < 500,
        "WhatsApp option is not prominent near the checkout heading",
      );
      assert.equal(await form.getByRole("combobox").count(), 3);
      const state = page.locator("#shipRegion");
      await state.focus();
      await state.press("ArrowDown");
      await page.getByRole("listbox").waitFor();
      assert.equal(await page.getByRole("option").count(), 33);
      await state.press("End");
      await state.press("Enter");
      await page.locator("#shipRegion-listbox").waitFor({ state: "hidden" });
      assert.equal(await page.locator('select[name="shipRegion"]').inputValue(), "Zacatecas");
      assert(await state.evaluate((element: HTMLElement) => element === document.activeElement));
      await state.click();
      await state.press("Escape");
      await page.locator("#shipRegion-listbox").waitFor({ state: "hidden" });
      assert.equal(await state.getAttribute("aria-expanded"), "false");
      await page.locator("#shipCountry").click();
      await page.getByRole("listbox").waitFor();
      assert.equal(await page.getByRole("option").count(), 1);
      await page.locator("#shipCountry").press("Escape");
      await page.locator("#shipCountry-listbox").waitFor({ state: "hidden" });
      const payment = form.getByRole("combobox").last();
      await payment.click();
      await page.getByRole("listbox").waitFor();
      await payment.press("End");
      await payment.press("Enter");
      await page.getByRole("listbox").waitFor({ state: "hidden" });
      const submitted = await form.evaluate((element: HTMLFormElement) =>
        Object.fromEntries(new FormData(element)),
      );
      assert.equal(submitted.shipRegion, "Zacatecas");
      assert.equal(submitted.shipCountry, "Mexico");
      assert(["WIRE", "WHATSAPP"].includes(submitted.paymentMethod));
      const whatsapp = form.getByRole("region", {
        name: route.startsWith("/es") ? "Pedir por WhatsApp" : "Order through WhatsApp",
      });
      assert.equal(await whatsapp.count(), 1);
      const link = whatsapp.locator('a[href^="https://wa.me/"]');
      if (await link.count())
        assert(
          new URL((await link.getAttribute("href"))!).searchParams.get("text")?.includes(lot.slug),
        );
      else {
        const button = whatsapp.getByRole("button");
        if (await whatsapp.locator('[data-whatsapp-order="available"]').count())
          assert(await button.isEnabled());
        else assert(await button.isDisabled());
      }
      for (const width of [320, 390, 1440]) {
        await page.setViewportSize({ width, height: 950 });
        await state.click();
        await page.getByRole("listbox").waitFor();
        const box = await page.getByRole("listbox").boundingBox();
        assert(
          box &&
            box.x >= 0 &&
            box.x + box.width <= width + 1 &&
            box.y >= 0 &&
            box.y + box.height <= 951,
          `State menu outside ${width}px viewport`,
        );
        await state.press("Escape");
        await page.locator("#shipRegion-listbox").waitFor({ state: "hidden" });
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) {
          await page.screenshot({ path: ".tmp/checkout-overflow.png" });
          console.log(
            await page.evaluate(() =>
              [...document.querySelectorAll("body *")]
                .filter((element) => {
                  const box = element.getBoundingClientRect();
                  return box.width > 0 && box.right > innerWidth + 1;
                })
                .slice(0, 18)
                .map((element) => ({
                  tag: element.tagName,
                  class: element.className,
                  text: element.textContent?.slice(0, 80),
                })),
            ),
          );
          assert.fail(`Checkout overflow at ${width}`);
        }
      }
    }
    console.log(
      "Verified all checkout dropdowns, keyboard selection/Escape/focus, native form values, visible WhatsApp availability, English/Spanish copy and 320/390/1440px layouts. No order or message submitted.",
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
