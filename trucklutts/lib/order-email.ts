import { receiptAddress } from "./guest";
/**
 * @file Prepares the customer acknowledgement and the store's new-order email. It reads an
 * already-saved order, includes its submitted details, and keeps email failures from undoing
 * checkout.
 */

import { orderAccessPath } from "@/lib/order-access";
import { resolvePaymentMethod } from "@/lib/payment-methods";
import { pendingTransportCosts } from "@/lib/countries";
import "server-only";
import { money as formatMoney } from "@/lib/format";
import { emailConfigured, sendEmail, validEmail } from "@/lib/email";
import { db } from "@/lib/db";
import { cleanProductPhotos } from "@/lib/product-photos";
import { ORDER_STATUS_LABEL, paymentLabel } from "@/lib/commerce";
import {
  BRAND,
  callout,
  emailBase,
  emailLayout,
  emailLinkBase,
  esc,
  factTable,
  paragraph,
  sectionTitle,
} from "@/lib/email-layout";
import { getUserLocale } from "@/lib/user-locale";
import { getTFor } from "@/i18n/server";
import type { TFunction } from "@/i18n/config";

type Lang = "en" | "es";
/**
 * Checks same for order email. The result lets the caller decide whether to continue or show an
 * alternative state.
 */
const same: TFunction = (text, vars) =>
  vars ? text.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m)) : text;
import { getSetting } from "@/lib/settings";
import { paymentEmailHtml } from "@/lib/payment-email";
import { getOrderNotifications } from "./order-notifications";
import { PURCHASE_POLICY, customerPurchaseNotes } from "@/content/purchase-policy";

export type OrderNotice = {
  id: string;
  number: string;
  status: string;
  paymentMethod: string;
  subtotalCents: number;
  shippingCents: number;
  discountCents: number;
  totalCents: number;
  dockAccess: boolean;
  residential: boolean;
  deliveryMethod: string;
  shipName: string;
  shipAddress: string;
  shipCity: string;
  shipRegion: string;
  shipPostal: string;
  shipCountry: string;
  phone?: string | null;
  poNumber?: string | null;
  notes?: string | null;
  user: { name: string; email: string };
  items: { title: string; quantity: number; priceCents: number; imageUrl?: string }[];
};

/**
 * Provides the order facts step used by order email.
 */
function orderFacts(order: OrderNotice, t: TFunction = same) {
  const shipTo = [
    order.shipAddress,
    order.shipCity,
    order.shipRegion,
    order.shipPostal,
    order.shipCountry,
  ]
    .filter(Boolean)
    .join(", ");
  const savedNotes = order.notes ?? "";
  const submittedPhone =
    savedNotes.match(/^\[Delivery phone: ([^\]]+)\](?:\n|$)/)?.[1] ??
    savedNotes.match(/^Phone: ([^\r\n]+)/)?.[1] ??
    order.phone ??
    "";
  const customerNotes = customerPurchaseNotes(savedNotes)
    .replace(/^\[Delivery phone: [^\]]+\](?:\n|$)/, "")
    .replace(/^Phone: [^\r\n]+(?:\n|$)/, "")
    .trim();
  return [
    ["Order number", order.number],
    [t("Order status"), t(ORDER_STATUS_LABEL[order.status] ?? order.status)],
    [t("Payment method"), t(paymentLabel(order.paymentMethod))],
    [t("Receiving name"), order.shipName],
    [t("Delivery"), t(order.deliveryMethod === "PICKUP" ? "Warehouse pickup" : "Freight delivery")],
    [t("Ship to"), shipTo],
    ...(submittedPhone ? [[t("Phone"), submittedPhone]] : []),
    ...(order.deliveryMethod !== "PICKUP"
      ? [
          [t("Loading dock"), t(order.dockAccess ? "Available" : "Not available")],
          [t("Residential delivery"), t(order.residential ? "Yes" : "No")],
        ]
      : []),
    ...(order.poNumber ? [[t("PO number"), order.poNumber]] : []),
    ...(customerNotes ? [[t("Your notes"), customerNotes]] : []),
  ];
}

/**
 * Payment instructions for manual methods (Zelle, Wire, …) from Admin → Site settings → Checkout.
 */
type PayNote = { name: string; instructions: string; logo?: string } | null;

/**
 * Provides the email html step used by order email.
 */
export function orderReceiptEmailHtml(
  order: OrderNotice,
  audience: "customer" | "team",
  pay: PayNote = null,
  t: TFunction = same,
  lang: Lang = "en",
  acknowledgement = "",
) {
  /**
   * Provides the money step used by order email.
   */
  const money = (cents: number) =>
    formatMoney(cents, { locale: audience === "team" ? "en" : lang });
  const mexico = pendingTransportCosts(order.shipCountry);
  if (audience === "team") {
    t = same;
    lang = "en";
  }
  const base = emailBase();
  const orderUrl = `${emailLinkBase(lang)}${orderAccessPath(order.id)}`;

  const kind = "order";
  const heading =
    audience === "customer" ? t("We have received your order") : `New order ${order.number}`;
  const intro =
    audience === "customer"
      ? t("Thanks, {name}. Your order is with our team. Here is a copy of what you submitted.", {
          name: esc(order.user.name),
        })
      : `A new ${kind} was placed by <strong>${esc(order.user.name)}</strong>. Reply directly to this email to contact the customer.`;
  const items = order.items
    .map(
      (item) =>
        `<tr>${item.imageUrl ? `<td width="72" style="width:72px;padding:13px 14px 13px 0;border-bottom:1px solid ${BRAND.line};vertical-align:top"><img src="${esc(item.imageUrl)}" alt="" width="72" height="72" style="display:block;width:72px;height:72px;object-fit:cover;border:0;border-radius:10px"></td>` : ""}<td${item.imageUrl ? "" : ' colspan="2"'} style="padding:13px 12px 13px 0;border-bottom:1px solid ${BRAND.line};color:${BRAND.ink};font-family:Inter,Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;line-height:1.5;word-break:break-word;vertical-align:top">${esc(item.title)}<br><span style="color:${BRAND.muted};font-size:13px;font-weight:400">${esc(t("Qty {n}", { n: item.quantity }))} &times; ${money(item.priceCents)}</span></td><td style="padding:13px 0;border-bottom:1px solid ${BRAND.line};color:${BRAND.ink};font-family:Inter,Helvetica,Arial,sans-serif;font-size:14px;font-weight:600;text-align:right;white-space:nowrap;vertical-align:top">${money(item.priceCents * item.quantity)}</td></tr>`,
    )
    .join("");
  const totals: [string, string][] = [
    [t("Subtotal"), money(order.subtotalCents)],
    ...(order.discountCents
      ? ([[t("Discount"), `-${money(order.discountCents)}`]] as [string, string][])
      : []),
    [
      t("Shipping"),
      mexico && !order.shippingCents
        ? lang === "es"
          ? "Por confirmar"
          : "To be confirmed"
        : order.deliveryMethod === "PICKUP"
          ? t("Pickup (free)")
          : money(order.shippingCents),
    ],
  ];
  const grand = `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse"><tr><td style="padding:14px 0 0;border-top:2px solid ${BRAND.ink};color:${BRAND.ink};font-family:'Space Grotesk',Inter,Helvetica,Arial,sans-serif;font-size:15px;font-weight:700">${esc(t("Order total"))}</td><td style="padding:14px 0 0;border-top:2px solid ${BRAND.ink};color:${BRAND.ink};font-family:'Space Grotesk',Inter,Helvetica,Arial,sans-serif;font-size:20px;font-weight:700;text-align:right;white-space:nowrap">${money(order.totalCents)}</td></tr></table>`;
  const body =
    (acknowledgement ? paragraph(esc(acknowledgement)) : "") +
    callout(t("Order number"), order.number) +
    (mexico
      ? paragraph(
          lang === "es"
            ? "Solicitud pendiente. Los importes en MXN son estimados. Transporte e importación por confirmar; espera el total final antes de pagar."
            : "Request pending. Freight and import arrangements require confirmation; wait for the final total before paying.",
        )
      : paymentEmailHtml(
          order.paymentMethod,
          t(pay?.name || paymentLabel(order.paymentMethod)),
          pay?.logo,
        )) +
    (!mexico && audience === "customer" && pay?.instructions
      ? sectionTitle(t("How to pay with {name}", { name: t(pay.name) })) +
        paragraph(esc(pay.instructions).replace(/\n/g, "<br>"))
      : "") +
    sectionTitle(t("Items ordered")) +
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse">${items}</table>` +
    factTable(totals, false) +
    grand +
    sectionTitle(audience === "customer" ? t("Your details") : "Order details") +
    factTable((orderFacts(order, t) as [string, string][]).filter(([k]) => k !== "Order number")) +
    (audience === "team"
      ? sectionTitle("Customer") +
        factTable([
          ["Name", order.user.name],
          ["Email", order.user.email],
        ])
      : "");
  return emailLayout({
    lang,
    title: heading,
    preheader:
      audience === "customer"
        ? `${t("Order")} ${order.number} · ${money(order.totalCents)} · ${t("we'll be in touch about the next steps.")}`
        : `${order.user.name} · ${money(order.totalCents)} · ${order.items.length} lot${order.items.length === 1 ? "" : "s"}`,
    eyebrow: audience === "customer" ? t("Order confirmation") : "New order",
    heading,
    introHtml: intro,
    bodyHtml: body,
    cta: {
      label: t("View order details"),
      href:
        audience === "customer"
          ? orderUrl
          : `${base}/dashboard/orders/${encodeURIComponent(order.id)}`,
    },
    noteHtml:
      audience === "customer"
        ? esc(t("Questions? Just reply to this email and our team will help."))
        : undefined,
    reason:
      audience === "customer"
        ? t(
            "You are receiving this because an order was placed with this email address on our site.",
          )
        : "Store notification for an order placed on the site.",
  });
}

/**
 * Provides the order text step used by order email.
 */
function orderText(
  order: OrderNotice,
  audience: "customer" | "team",
  t: TFunction = same,
  lang: Lang = "en",
) {
  /**
   * Provides the money step used by order email.
   */
  const money = (cents: number) =>
    formatMoney(cents, { locale: audience === "team" ? "en" : lang });
  const mexico = pendingTransportCosts(order.shipCountry);
  if (audience === "team") {
    t = same;
    lang = "en";
  }
  const base = emailLinkBase(lang);
  return [
    audience === "customer"
      ? t("Thanks, {name}. We have received your order.", { name: order.user.name })
      : `New ${"order"} from ${order.user.name}.`,
    `${t("Order")}: ${order.number}`,
    `${t("Email")}: ${order.user.email}`,
    ...orderFacts(order, t).map(
      ([key, value]) => `${key === "Order number" ? t("Order number") : key}: ${value}`,
    ),
    "",
    `${t("Items")}:`,
    ...order.items.map((item) =>
      t("{qty} x {title} at {price} each", {
        qty: item.quantity,
        title: item.title,
        price: money(item.priceCents),
      }),
    ),
    "",
    `${t("Subtotal")}: ${money(order.subtotalCents)}`,
    ...(order.discountCents ? [`${t("Discount")}: -${money(order.discountCents)}`] : []),
    `${t("Shipping")}: ${mexico && !order.shippingCents ? (lang === "es" ? "Por confirmar" : "To be confirmed") : money(order.shippingCents)}`,
    `${mexico ? (lang === "es" ? "Mercancía estimada" : "Estimated merchandise") : t("Total")}: ${money(order.totalCents)}`,
    ...(mexico
      ? [
          lang === "es"
            ? "Solicitud pendiente. Transporte e importación por confirmar. Espera el total final antes de pagar."
            : "Request pending. Freight and import arrangements require confirmation. Wait for the final total before paying.",
        ]
      : []),
    `${t("View order")}: ${audience === "team" ? `${emailBase()}/dashboard/orders/${order.id}` : base + orderAccessPath(order.id)}`,
  ].join("\n");
}

/**
 * Send confirmation and store notification after the order commits; email failures never undo
 * checkout.
 */
export async function notifyStoreOfOrder(
  order: OrderNotice,
  t: TFunction = same,
  lang: Lang = "en",
) {
  const notifications = await getOrderNotifications();
  const adminTo = notifications.adminEmail || process.env.EMAIL_TO?.trim();
  const acknowledgement =
    lang === "es" ? notifications.customerMessageEs : notifications.customerMessage;
  if (!emailConfigured()) {
    console.warn(`Order ${order.number} was saved, but email sending is not configured.`);
    return;
  }
  const jobs: Promise<unknown>[] = [];
  let pay: PayNote = null;
  try {
    const saved = (await getSetting("checkout")).paymentMethods.find(
      (x) => x.id === order.paymentMethod,
    );
    const m = saved && resolvePaymentMethod(saved);
    if (m)
      pay = {
        name: m.name,
        instructions:
          !pendingTransportCosts(order.shipCountry) && m.instructions && order.status === "PENDING"
            ? t(
                m.id === "ZELLE"
                  ? PURCHASE_POLICY.zelleDescription
                  : PURCHASE_POLICY.bankDescription,
              )
            : "",
        logo: m.logo,
      };
  } catch {
    /* settings unavailable: send without payment instructions */
  }
  jobs.push(
    sendEmail({
      to: order.user.email,
      subject: `${t("Order received")} · ${order.number} | Escalate Wholesale`,
      text:
        acknowledgement +
        "\n\n" +
        orderText(order, "customer", t, lang) +
        (pay?.instructions
          ? `\n\n${t("How to pay with {name}", { name: t(pay.name) })}:\n${pay.instructions}`
          : ""),
      html: orderReceiptEmailHtml(order, "customer", pay, t, lang, acknowledgement),
      ...(validEmail(adminTo) ? { replyTo: adminTo } : {}),
      idempotencyKey: `order-customer/${order.id}`,
    }).catch(() =>
      console.warn(
        `Order ${order.number} was saved, but its customer confirmation could not be sent.`,
      ),
    ),
  );
  if (validEmail(adminTo)) {
    jobs.push(
      sendEmail({
        to: adminTo!,
        replyTo: order.user.email,
        subject: `New ${"order"} · ${order.number} | Escalate Wholesale`,
        text: orderText(order, "team"),
        html: orderReceiptEmailHtml(order, "team", pay),
        idempotencyKey: `order-admin/${order.id}`,
      }).catch(() =>
        console.warn(
          `Order ${order.number} was saved, but its store notification could not be sent.`,
        ),
      ),
    );
  } else {
    console.warn(`Order ${order.number} was saved, but EMAIL_TO is not a valid inbox address.`);
  }
  await Promise.all(jobs);
}

/**
 * Load the saved checkout details only after commit. Never let a mail or follow-up read failure
 * interrupt checkout.
 */
export async function notifyCreatedOrder(orderId: string) {
  try {
    const order = await db.order.findUnique({
      where: { id: orderId },
      include: {
        user: { select: { name: true, email: true } },
        items: {
          select: {
            title: true,
            quantity: true,
            priceCents: true,
            lot: { select: { images: true } },
          },
        },
      },
    });
    if (order) {
      if (order.user.email.startsWith("guest:"))
        order.user = { name: order.shipName, email: receiptAddress(order.user.email) };
      const lang = await getUserLocale();
      // Resolve current product photos to public absolute URLs; order titles/prices stay snapshots.
      const items = order.items.map(({ lot, ...item }) => {
        const photo = cleanProductPhotos(lot.images)[0];
        let imageUrl: string | undefined;
        try {
          if (photo) {
            const url = new URL(photo, emailBase());
            if (["https:", "http:"].includes(url.protocol)) imageUrl = url.href;
          }
        } catch {
          /* Invalid media must never prevent the receipt from being delivered. */
        }
        return { ...item, imageUrl };
      });
      await notifyStoreOfOrder({ ...order, items }, await getTFor(lang), lang);
    }
  } catch {
    console.warn("The order was saved, but email confirmation could not be prepared.");
  }
}
