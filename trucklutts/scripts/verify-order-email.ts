/**
 * @file Checks order email during local maintenance. Read the setup and cleanup steps before
 * running it; these scripts are not executed when customers browse the site.
 */

import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { notifyCreatedOrder } from "../lib/order-email";
import { getOrderNotifications } from "../lib/order-notifications";

/**
 * Runs this file's verify order email maintenance workflow. Setup, processing and cleanup belong
 * here so the operation can be followed from one entry point. Its database work changes saved
 * customer account, order, site setting records.
 */
async function main() {
  const db = new PrismaClient();
  const originalFetch = globalThis.fetch;
  const captured: {
    to: string[];
    subject: string;
    text: string;
    html: string;
    reply_to?: string;
  }[] = [];
  process.env.RESEND_API_KEY = "re_intercepted_test_key";
  process.env.EMAIL_FROM = "Escalate <orders@example.invalid>";
  process.env.EMAIL_TO = "admin@example.invalid";
  process.env.APP_URL = "https://example.invalid";
  globalThis.fetch = async (input, init) => {
    assert.equal(String(input), "https://api.resend.com/emails", "Unexpected external call");
    captured.push(JSON.parse(String(init?.body)));
    return new Response(JSON.stringify({ id: "intercepted-message" }), { status: 200 });
  };
  let userId: string | undefined;
  let orderId: string | undefined;
  try {
    const lot = await db.lot.findFirstOrThrow({ where: { status: "ACTIVE" } });
    const user = await db.user.create({
      data: {
        name: "Notification Buyer",
        email: `mail-check-${Date.now()}@example.invalid`,
        passwordHash: "NEVER-IN-EMAIL",
      },
    });
    userId = user.id;
    const order = await db.order.create({
      data: {
        number: `TEST-MAIL-${Date.now()}`,
        userId,
        status: "PENDING",
        paymentMethod: "WHATSAPP",
        subtotalCents: 20000,
        shippingCents: 0,
        discountCents: 0,
        totalCents: 20000,
        shipName: "Receiving Warehouse",
        shipAddress: "123 Test Street",
        shipCity: "Monterrey",
        shipRegion: "Nuevo Leon",
        shipPostal: "64000",
        shipCountry: "Mexico",
        notes: "[Delivery phone: +525551234567]\nCall before arrival",
        items: {
          create: [
            {
              lotId: lot.id,
              sellerId: lot.sellerId,
              title: lot.title,
              quantity: 2,
              priceCents: 10000,
            },
          ],
        },
      },
    });
    orderId = order.id;
    const settings = await getOrderNotifications();
    for (const lang of ["en", "es"]) {
      if (lang === "es")
        await db.siteSetting.create({ data: { key: `pref.locale.${userId}`, value: '"es"' } });
      captured.length = 0;
      await notifyCreatedOrder(order.id);
      assert.equal(captured.length, 2, "Customer and admin should each receive an email");
      const customer = captured.find((message) => message.to.includes(user.email))!;
      const admin = captured.find((message) =>
        message.to.includes(settings.adminEmail || "admin@example.invalid"),
      )!;
      assert(customer && admin);
      assert.equal(admin.reply_to, user.email);
      for (const message of [customer, admin])
        for (const expected of [
          order.number,
          lot.title,
          "123 Test Street",
          "+525551234567",
          "Call before arrival",
        ])
          assert(message.text.includes(expected), expected);
      assert(
        customer.text.includes(
          lang === "es" ? settings.customerMessageEs : settings.customerMessage,
        ),
      );
      assert(
        customer.html.includes(
          lang === "es" ? settings.customerMessageEs : settings.customerMessage,
        ),
      );
      assert(!JSON.stringify(captured).includes("NEVER-IN-EMAIL"));
    }
    console.log(
      "Verified customer/admin emails, contact and order data, English/Spanish acknowledgement and secret exclusion. Provider intercepted; no email sent.",
    );
  } finally {
    globalThis.fetch = originalFetch;
    if (orderId) await db.order.delete({ where: { id: orderId } });
    if (userId) {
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
