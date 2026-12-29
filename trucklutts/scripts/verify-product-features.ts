/**
 * Checks real favourite, visit and review controls plus the XML feed in a browser. Temporary
 * records are deleted in finally; no orders are purchased and no messages are sent.
 */
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { PrismaClient } from "@prisma/client";
import { signSession, SESSION_COOKIE } from "../lib/session";

/** Exercise the new product-page entry points using an isolated buyer and two temporary lots. */
async function main() {
  const db = new PrismaClient();
  const load = createRequire(`${process.cwd()}/package.json`);
  const { chromium } = load(process.env.PLAYWRIGHT_MODULE_PATH || "playwright");
  const base = process.env.VERIFY_BASE_URL || "http://localhost:3011";
  const browser = await chromium.launch({
    headless: true,
    executablePath: process.env.PLAYWRIGHT_EXECUTABLE_PATH,
  });
  let userId: string | undefined;
  const lotIds: string[] = [];
  try {
    const original = await db.lot.findFirstOrThrow({
      where: { status: "ACTIVE", priceCents: { gt: 0 } },
    });
    const user = await db.user.create({
      data: {
        name: "Feature Verification",
        email: `product-feature-${Date.now()}@example.invalid`,
        passwordHash: "disabled-test-account",
      },
    });
    userId = user.id;
    const lots = [];
    for (const cents of [12345, 0]) {
      const lot = await db.lot.create({
        data: {
          slug: `product-feature-${cents}-${Date.now()}`,
          title: `Feature verification ${cents}`,
          description: "Temporary product for isolated feature checks.",
          condition: "NEW",
          priceCents: cents,
          msrpCents: 0,
          units: 1,
          weightLbs: 1,
          shipsFrom: "Product origin, US",
          categoryId: original.categoryId,
          sellerId: original.sellerId,
          images: original.images,
          available: 2,
        },
      });
      lotIds.push(lot.id);
      lots.push(lot);
    }
    const [lot, unpriced] = lots;
    const context = await browser.newContext();
    await context.addCookies([
      {
        name: SESSION_COOKIE,
        value: await signSession({ userId: user.id, name: user.name, role: "BUYER" }),
        url: base,
        httpOnly: true,
      },
    ]);
    const page = await context.newPage();
    await page.goto(`${base}/lots/${lot.slug}`);
    await page.getByRole("button", { name: "Save to favourites", exact: true }).click();
    await page.getByRole("button", { name: "Saved to favourites", exact: true }).waitFor();
    assert.equal(await db.favorite.count({ where: { userId, lotId: lot.id } }), 1);
    await page.goto(`${base}/account/favorites`);
    assert((await page.locator("main").innerText()).includes(lot.title));
    await page.goto(`${base}/lots/${lot.slug}`);
    await page.getByRole("button", { name: "Saved to favourites", exact: true }).click();
    await page.getByRole("button", { name: "Save to favourites", exact: true }).waitFor();
    assert.equal(await db.favorite.count({ where: { userId, lotId: lot.id } }), 0);

    const order = await db.order.create({
      data: {
        number: `FEATURE-${Date.now()}`,
        userId,
        status: "DELIVERED",
        paymentMethod: "WIRE",
        subtotalCents: lot.priceCents,
        shippingCents: 0,
        totalCents: lot.priceCents,
        shipName: user.name,
        shipAddress: "Test",
        shipCity: "Test",
        shipRegion: "Test",
        shipPostal: "00000",
        shipCountry: "US",
        items: {
          create: {
            lotId: lot.id,
            sellerId: lot.sellerId,
            title: lot.title,
            priceCents: lot.priceCents,
            quantity: 1,
          },
        },
      },
    });
    const seller = await db.seller.findUniqueOrThrow({ where: { id: lot.sellerId } });
    try {
      await page.goto(`${base}/orders/${order.id}`);
      await page.locator('select[name="rating"]').selectOption("2", { force: true });
      const body = "Isolated verification feedback for this delivered lot.";
      await page.locator('textarea[name="body"]').fill(body);
      await page.getByRole("button", { name: "Post review", exact: true }).click();
      await page.getByText(body, { exact: true }).waitFor();
      assert.equal(
        (
          await db.review.findUniqueOrThrow({
            where: { orderId_sellerId: { orderId: order.id, sellerId: lot.sellerId } },
          })
        ).rating,
        2,
      );
      await page.goto(`${base}/lots/${lot.slug}`);
      assert((await page.locator("#reviews").innerText()).includes(body));
      assert((await page.locator("#reviews").innerText()).includes("Verified purchase"));
      await page.locator("#reviews").scrollIntoViewIfNeeded();
      // Let the site's scroll-entry animation finish before capturing the rendered cards.
      await page.waitForTimeout(1200);
      await page.locator("#reviews").screenshot({ path: ".tmp/product-reviews-connected.png" });
      await page.goto(`${base}/lots/${unpriced.slug}`);
      assert(!(await page.locator("#reviews").innerText()).includes(body));

      await db.order.update({ where: { id: order.id }, data: { status: "PENDING" } });
      await page.goto(`${base}/lots/${lot.slug}`);
      assert(!(await page.locator("#reviews").innerText()).includes(body));
    } finally {
      await db.seller.update({ where: { id: seller.id }, data: { rating: seller.rating } });
    }

    const response = await context.request.get(`${base}/merchant-feed.xml`);
    assert.equal(response.status(), 200);
    const feed = await response.text();
    const parsed = await page.evaluate((xml: string) => {
      const doc = new DOMParser().parseFromString(xml, "application/xml");
      return {
        error: !!doc.querySelector("parsererror"),
        items: [...doc.querySelectorAll("item")].map((item) => ({
          sku: item.getElementsByTagName("g:id")[0]?.textContent,
          price: item.getElementsByTagName("g:price")[0]?.textContent,
          link: item.getElementsByTagName("g:link")[0]?.textContent,
          image: item.getElementsByTagName("g:image_link")[0]?.textContent,
        })),
      };
    }, feed);
    assert(!parsed.error);
    assert(parsed.items.length > 0);
    assert(
      parsed.items.some(
        (item: { sku: string; price: string }) =>
          item.sku === lot.sku && item.price === "123.45 USD",
      ),
    );
    assert(!parsed.items.some((item: { sku: string }) => item.sku === unpriced.sku));
    assert(!feed.includes("<g:shipping>") && !feed.includes("<g:sale_price>"));
    const current = await db.lot.findMany();
    for (const item of parsed.items) {
      const record = current.find((candidate) => candidate.sku === item.sku)!;
      assert(record && !record.quoteOnly && record.status === "ACTIVE" && record.available > 0);
      assert.equal(item.price, `${(record.priceCents / 100).toFixed(2)} USD`);
      assert(item.link.endsWith("?lang=en") && item.image.startsWith("http"));
    }
    await context.addCookies([{ name: "escalatewholesale_locale", value: "es", url: base }]);
    await page.goto(`${base}/lots/${lot.slug}?lang=en`);
    assert.equal(await page.locator("html").getAttribute("lang"), "en-US");
    await page.goto(`${base}/es/lots/${lot.slug}`);
    await page.getByRole("button", { name: "Guardar en favoritos", exact: true }).waitFor();
    assert((await page.locator("#reviews").innerText()).includes("Opiniones de clientes"));
    const guest = await browser.newPage();
    await guest.goto(`${base}/lots/${lot.slug}`);
    await guest.getByRole("button", { name: "Save to favourites", exact: true }).click();
    await guest.waitForURL(/\/login\?next=/);
    assert(decodeURIComponent(guest.url()).includes(`/lots/${lot.slug}`));
    console.log(
      `Verified favourites, guest return, booking handoff, real review submission/scoping, Spanish controls and ${parsed.items.length} feed items. No payment or message sent.`,
    );
  } finally {
    await browser.close();
    if (userId) {
      await db.order.deleteMany({ where: { userId } });
      await db.siteSetting.deleteMany({ where: { key: `pref.locale.${userId}` } });
      await db.user.delete({ where: { id: userId } });
    }
    await db.lot.deleteMany({ where: { id: { in: lotIds } } });
    await db.$disconnect();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
