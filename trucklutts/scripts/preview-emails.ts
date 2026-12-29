/** Generate private HTML previews with invented test data. Never sends mail or creates orders. */
import { mkdir, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import {
  inquiryAcknowledgementEmail,
  newsletterWelcomeEmail,
} from "../lib/inquiry-email-templates";
import { inquiryEmailHtml, passwordResetEmailHtml } from "../lib/email-layout";
import { orderReceiptEmailHtml, type OrderNotice } from "../lib/order-email";
import {
  orderApprovedEmail,
  orderShippedEmail,
  orderDeliveredEmail,
  orderCancelledEmail,
} from "../lib/email-templates";
import { cleanProductPhotos } from "../lib/product-photos";
import { db } from "../lib/db";

async function main() {
  const out = resolve(".tmp/email-previews");
  await mkdir(out, { recursive: true });
  const lot = await db.lot.findFirst({
    where: { status: "ACTIVE" },
    select: { title: true, images: true, priceCents: true },
  });
  const image = cleanProductPhotos(lot?.images)[0];
  const price = lot?.priceCents || 50000;
  const order: OrderNotice = {
    id: "preview-order",
    number: "PP-PREVIEW-1001",
    status: "PENDING",
    paymentMethod: "WIRE",
    subtotalCents: price * 2,
    shippingCents: 15000,
    discountCents: 5000,
    totalCents: price * 2 + 10000,
    dockAccess: true,
    residential: false,
    deliveryMethod: "DELIVERY",
    shipName: "Alex Morgan",
    shipAddress: "100 Preview Street",
    shipCity: "Columbus",
    shipRegion: "OH",
    shipPostal: "43004",
    shipCountry: "United States",
    phone: "+1 555 010 0100",
    user: { name: "Alex Morgan", email: "preview@example.invalid" },
    items: [
      {
        title: lot?.title || "Wholesale apparel lot",
        quantity: 2,
        priceCents: price,
        imageUrl: image ? new URL(image, "https://escalatewholesale.com").href : undefined,
      },
    ],
  };
  const inquiry = {
    id: "previewinquiry",
    topic: "CONTACT",
    name: "Alex Morgan",
    email: "preview@example.invalid",
    company: "Morgan Resale",
    body: "Hello, could you help me arrange delivery for an apparel lot?\nThank you!",
  };
  const previews: Record<string, string> = {
    "order-customer": orderReceiptEmailHtml(order, "customer"),
    "order-admin": orderReceiptEmailHtml(order, "team"),
    "contact-customer": inquiryAcknowledgementEmail(inquiry).html,
    "contact-admin": inquiryEmailHtml(inquiry),
    "newsletter-welcome": newsletterWelcomeEmail(
      "https://escalatewholesale.com/newsletter/unsubscribe?token=preview",
    ).html,
    "contact-spanish": inquiryAcknowledgementEmail(inquiry, "es").html,
    "newsletter-spanish": newsletterWelcomeEmail(
      "https://escalatewholesale.com/es/newsletter/unsubscribe?token=preview",
      "es",
    ).html,
    "order-approved": orderApprovedEmail(
      order,
      "Our team will provide your approved ACH payment details.",
    ).html,
    "order-shipped": orderShippedEmail({
      ...order,
      trackingNo: "PREVIEW-TRACKING",
      carrier: "Freight carrier",
    }).html,
    "order-delivered": orderDeliveredEmail(order).html,
    "order-cancelled": orderCancelledEmail(order, {}).html,
    "password-reset": passwordResetEmailHtml(
      "https://escalatewholesale.com/reset-password?token=preview",
    ),
  };
  for (const [name, html] of Object.entries(previews))
    await writeFile(resolve(out, `${name}.html`), html);
  await writeFile(
    resolve(out, "index.html"),
    `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Escalate email previews</title><body style="font-family:Arial,sans-serif;max-width:680px;margin:40px auto;padding:20px;background:#f8fafc;color:#0f172a"><h1>Escalate email previews</h1><p>Private preview data. No messages were sent.</p><ul>${Object.keys(
      previews,
    )
      .map(
        (name) =>
          `<li style="margin:14px 0"><a href="${name}.html">${name.replaceAll("-", " ")}</a></li>`,
      )
      .join("")}</ul></body></html>`,
  );
  console.log(`Generated ${Object.keys(previews).length} previews in ${out}`);
}
main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
