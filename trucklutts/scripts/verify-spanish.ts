/**
 * @file Checks spanish during local maintenance. Read the setup and cleanup steps before running
 * it; these scripts are not executed when customers browse the site.
 */

import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";
import catalog from "../data/truckloads/catalog.json";
import posts from "../content/novastock-blog.json";
import { ES } from "../i18n/es";
import { ES_MX } from "../i18n/es-mx";
import COMPLETE from "../i18n/es-complete.json";
import { makeT } from "../i18n/config";
import { signSession, SESSION_COOKIE } from "../lib/session";

/**
 * Runs this file's verify spanish maintenance workflow. Setup, processing and cleanup belong here
 * so the operation can be followed from one entry point. Its database work changes saved customer
 * account, cart item records.
 */
async function main() {
  const db = new PrismaClient();
  const loadModule = createRequire(`${process.cwd()}/package.json`);
  const { chromium } = loadModule(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
  const base = process.env.VERIFY_BASE_URL || "http://localhost:3011";
  const saved = await db.siteSetting.findUnique({ where: { key: "i18n.es" } });
  const dictionary = { ...ES, ...ES_MX, ...COMPLETE, ...(saved ? JSON.parse(saved.value) : {}) };
  const t = makeT(dictionary);
  for (const category of catalog.categories)
    assert.notEqual(t(category.name), category.name, `Untranslated category: ${category.id}`);
  let imageCount = 0;
  for (const product of catalog.products) {
    assert.notEqual(
      t(product.description),
      product.description,
      `Untranslated description: ${product.id}`,
    );
    for (const image of product.images) {
      assert.notEqual(t(image.alt), image.alt, `Untranslated alt: ${image.id}`);
      assert.notEqual(t(image.description), image.description, `Untranslated caption: ${image.id}`);
      imageCount++;
    }
  }
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH,
  });
  let buyerId: string | undefined;
  const leaks: { path: string; text: string }[] = [];
  try {
    const context = await browser.newContext();
    const page = await context.newPage();
    const allowed = new Set([
      "Wholesale",
      "Escalate Wholesale",
      "Escalate",
      "Nova",
      "Stock",
      "English",
      "Google",
      "Facebook",
      "LinkedIn",
      "X",
      "WhatsApp",
      "Mexico",
      "USD",
      "MXN",
    ]);
    /**
     * Provides the check page step used by verify spanish.
     */
    const checkPage = async (path: string) => {
      const response = await page.goto(base + path);
      assert.equal(response?.status(), 200, path);
      await page.waitForLoadState("networkidle");
      assert.equal(await page.locator("html").getAttribute("lang"), "es-MX", path);
      const texts: string[] = await page.evaluate(() => {
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        const list: string[] = [];
        while (walker.nextNode()) {
          const node = walker.currentNode;
          const parent = node.parentElement;
          if (
            parent &&
            !parent.closest("script,style,noscript,code,pre") &&
            parent.getClientRects().length
          ) {
            const text = node.textContent?.replace(/\s+/g, " ").trim();
            if (text) list.push(text);
          }
        }
        return [...new Set(list)];
      });
      for (const text of texts)
        if (!allowed.has(text) && t(text) !== text) leaks.push({ path, text });
      assert(!(await page.locator("body").innerText()).includes("English only"), path);
    };
    for (const path of [
      "/es",
      "/es/lots",
      "/es/truckloads",
      "/es/pallets",
      "/es/categories",
      "/es/collections",
      "/es/about",
      "/es/shipping",
      "/es/how-to-buy",
      "/es/how-it-works",
      "/es/contact",
      "/es/quote",
      "/es/help",
      "/es/help/placing-an-order",
      "/es/help/freight",
      "/es/legal/terms",
      "/es/legal/privacy",
      "/es/login",
      "/es/register",
      "/es/forgot-password",
      "/es/blog",
      "/es/guides",
      "/es/pro",
      "/es/volume-buyers",
      "/es/affiliates",
      "/es/events",
      "/es/integrations",
      "/es/site-map",
      "/es/offline",
    ])
      await checkPage(path);
    for (const post of posts) {
      await checkPage(`/es/blog/${post.slug}`);
      assert.equal(await page.locator("h1").innerText(), t(post.title));
      const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
      const article = blocks
        .flatMap((text: string) => {
          const value = JSON.parse(text);
          return Array.isArray(value) ? value : [value];
        })
        .find((item: Record<string, unknown>) => item["@type"] === "BlogPosting");
      assert.equal(article.inLanguage, "es-MX");
      assert(
        (await page.locator('link[rel="canonical"]').getAttribute("href"))?.includes(
          `/es/blog/${post.slug}`,
        ),
      );
    }
    for (const product of catalog.products) {
      const html = await (await fetch(`${base}/es/lots/${product.slug}`)).text();
      const overview = html.match(/<section id="overview"[\s\S]*?<\/section>/)?.[0];
      assert(overview, product.id);
      assert(
        overview.includes(
          t(product.description)
            .replaceAll("&", "&amp;")
            .replaceAll('"', "&quot;")
            .replaceAll("'", "&#x27;"),
        ),
        `Full Spanish description missing: ${product.id}`,
      );
    }
    await checkPage(`/es/lots/${catalog.products[0].slug}`);
    const lot = await db.lot.findFirstOrThrow({
      where: { priceCents: { gt: 0 }, available: { gt: 0 }, status: "ACTIVE" },
      orderBy: { priceCents: "desc" },
    });
    const buyer = await db.user.create({
      data: {
        name: "Translation check",
        email: `translation-${Date.now()}@example.invalid`,
        passwordHash: "disabled-test-account",
      },
    });
    buyerId = buyer.id;
    await db.cartItem.create({ data: { userId: buyer.id, lotId: lot.id, quantity: 1 } });
    await context.addCookies([
      {
        name: SESSION_COOKIE,
        value: await signSession({ userId: buyer.id, role: "BUYER", name: buyer.name }),
        url: base,
        httpOnly: true,
      },
    ]);
    for (const path of [
      "/es/account",
      "/es/account/security",
      "/es/account/verification",
      "/es/account/favorites",
      "/es/account/referrals",
      "/es/orders",
      "/es/cart",
      "/es/checkout",
    ])
      await checkPage(path);
    await page.setViewportSize({ width: 390, height: 950 });
    assert(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
      "Mobile checkout overflow",
    );
    console.log(
      JSON.stringify(
        {
          products: catalog.products.length,
          translatedImageRecords: imageCount,
          translatedArticles: posts.length,
          untranslatedVisibleText: leaks,
        },
        null,
        2,
      ),
    );
    assert.equal(leaks.length, 0, "Untranslated public copy remains");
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
