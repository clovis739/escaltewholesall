/**
 * @file Checks mexico during local maintenance. Read the setup and cleanup steps before running
 * it; these scripts are not executed when customers browse the site.
 */

import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";
import { toMxnCents, fromMxnCents, MEXICO_STATES } from "../lib/market";
import { money } from "../lib/format";
import { signSession, SESSION_COOKIE } from "../lib/session";

const loadModule = createRequire(`${process.cwd()}/package.json`);
/**
 * Runs this file's verify mexico maintenance workflow. Setup, processing and cleanup belong here
 * so the operation can be followed from one entry point. Its database work changes saved customer
 * account, cart item records.
 */
async function main() {
  const { chromium } = loadModule(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
  const base = process.env.VERIFY_BASE_URL || "http://localhost:3000";
  const db = new PrismaClient();
  assert.equal(toMxnCents(10000), 190228);
  assert.equal(fromMxnCents(toMxnCents(123456)), 123456);
  assert.equal(MEXICO_STATES.length, 32);
  assert(money(10000, { locale: "es" }).includes("MXN aprox."));
  assert.equal(money(10000), "$100");
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH,
  });
  let userId: string | undefined;
  try {
    const redirect = await fetch(base + "/lots", { redirect: "manual" });
    assert.equal(redirect.status, 200);
    assert.equal(redirect.headers.get("location"), null);
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto(base);
    assert((await page.locator("h1").innerText()).includes("Your next truckload"));
    await page.goto(base + "/lots");
    assert.equal(await page.locator("html").getAttribute("lang"), "en-US");
    assert(
      (await page.locator("article.inventory-card").allTextContents()).some((text: string) =>
        /\$[\d,]+/.test(text),
      ),
    );
    assert(
      !(await page.locator("article.inventory-card").allTextContents()).some((text: string) =>
        /\$[\d,.]+ USD/.test(text),
      ),
    );
    assert(
      !(await page.locator("article.inventory-card").allTextContents()).some((text: string) =>
        text.includes("MXN aprox."),
      ),
    );
    await page.getByRole("link", { name: "Español (México) · MXN", exact: true }).first().click();
    await page.waitForURL("**/es/lots");
    await page.waitForLoadState("networkidle");
    assert.equal(await page.locator("html").getAttribute("lang"), "es-MX");
    assert.equal(await page.locator("article.inventory-card").count(), 9);
    assert((await page.locator("body").innerText()).includes("MXN aprox."));
    assert.equal(await page.locator('meta[property="og:locale"]').getAttribute("content"), "es_MX");
    const lot = await db.lot.findFirstOrThrow({
      where: { status: "ACTIVE", priceCents: { gt: 0 }, available: { gt: 0 } },
      orderBy: { priceCents: "desc" },
    });
    const mxn = toMxnCents(lot.priceCents) / 100;
    await page.goto(`${base}/es/lots?min=${mxn}&max=${mxn}`);
    await page.waitForLoadState("networkidle");
    const matching = await db.lot.findMany({
      where: { status: "ACTIVE", priceCents: lot.priceCents },
    });
    const validSlugs = new Set(matching.map((item) => item.slug));
    const cards = page.locator("article.inventory-card");
    assert((await cards.count()) > 0, "MXN filter lost its matching lot");
    for (const card of await cards.all())
      assert(
        validSlugs.has((await card.locator("a").first().getAttribute("href"))!.split("/").at(-1)!),
      );
    await page.goto(`${base}/es/lots/${lot.slug}`);
    const text = await page.locator("body").innerText();
    assert(text.includes("USD") && text.includes(money(lot.priceCents, { locale: "es" })));
    for (const script of await page
      .locator('script[type="application/ld+json"]')
      .allTextContents()) {
      const data = JSON.parse(script);
      for (const item of Array.isArray(data) ? data : [data])
        if (item["@type"] === "Product") assert(!item.offers);
    }
    await page.goto(base + "/lots?lang=en");
    assert.equal(await page.locator("html").getAttribute("lang"), "en-US");
    assert.equal(new URL(page.url()).pathname, "/lots");
    await page.goto(`${base}/lots/${lot.slug}`);
    await page.waitForLoadState("networkidle");
    assert(
      (await page.locator("body").innerText()).includes(money(lot.priceCents)),
      `English product currency mismatch at ${page.url()}: expected ${money(lot.priceCents)}; locale ${await page.locator("html").getAttribute("lang")}`,
    );
    const user = await db.user.create({
      data: {
        email: `market-check-${Date.now()}@example.invalid`,
        name: "Market check",
        passwordHash: "disabled-verification-account",
        shipCountry: "Mexico",
      },
    });
    userId = user.id;
    await db.cartItem.create({ data: { userId, lotId: lot.id, quantity: 1 } });
    await context.addCookies([
      {
        name: SESSION_COOKIE,
        value: await signSession({ userId, role: "BUYER", name: user.name }),
        url: base,
        httpOnly: true,
      },
    ]);
    await page.goto(base + "/es/checkout");
    await page.waitForLoadState("networkidle");
    await page.locator("#shipCountry").waitFor();
    assert.equal(await page.locator("#shipCountry-native").inputValue(), "Mexico");
    assert.equal(await page.locator("#shipRegion-native option").count(), 33);
    assert.equal(await page.locator('[name="paymentMethod"][value="CARD"]').count(), 0);
    await page.locator("#shipPostal").fill("64000-1234");
    await page.getByText("Ingresa un código postal de 5 dígitos.", { exact: true }).waitFor();
    assert((await page.locator("body").innerText()).includes("5 dígitos"));
    await page.locator("#shipPostal").fill("64000");
    assert((await page.locator("body").innerText()).includes("Por confirmar"));
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 950 });
      assert(
        await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
        `Checkout overflows at ${width}`,
      );
    }
    await page.goto(base + "/es/shipping");
    assert((await page.locator("h1").innerText()).includes("México"));
    await page.goto(base + "/es/how-to-buy");
    assert((await page.locator("body").innerText()).includes("Guarda tu solicitud"));
    const sitemap = await (await fetch(base + "/sitemap.xml")).text();
    assert(sitemap.includes("es-MX"));
    const feed = await (await fetch(base + "/merchant-feed.xml")).text();
    assert(feed.includes("<item>") && feed.includes(" USD</g:price>"));
    await page.goto(base + "/checkout?lang=en");
    await page.waitForLoadState("networkidle");
    assert((await page.locator("body").innerText()).includes(money(lot.priceCents)));
    assert((await page.locator("body").innerText()).includes("Save request"));
    console.log(
      "Verified English/USD default, Mexican Spanish/MXN switch, localized filters, product prices, checkout and responsive widths. No order submitted.",
    );
  } finally {
    await browser.close();
    if (userId) await db.user.delete({ where: { id: userId } });
    await db.$disconnect();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
