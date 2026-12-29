"use server";

/**
 * @file Receives checkout requests and creates saved orders. It validates the buyer's entries,
 * recalculates prices from inventory, reserves stock in one database transaction, then starts
 * notifications after the order is saved.
 */

import { redirect } from "next/navigation";
import { revalidatePath } from "@/lib/public-cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession, ownOrdersWhere } from "@/lib/auth";
import { purchasePrice } from "@/lib/format";
import { estimateShipments, freightTotal } from "@/lib/shipping";
import { evaluatePromo } from "@/lib/promo";
import { PROMO_COOKIE, parseBuyNow } from "@/lib/cart";
import { cookies } from "next/headers";
import { guestCart, guestRows, saveGuestCart } from "@/lib/guest-cart";
import { GUEST_ROLE, guestContactId } from "@/lib/guest";
import { orderAccessPath } from "@/lib/order-access";
import { LIMITS, rateLimit, clientIp } from "@/lib/rateLimit";
import type { FormState } from "./auth";
import { notifyCreatedOrder } from "@/lib/order-email";
import { rememberRequestLocale } from "@/lib/user-locale";
import { notifyOrderEvent } from "@/lib/status-email";
import { withPurchasePolicy, acceptsFinalSales } from "@/content/purchase-policy";
import { getSetting } from "@/lib/settings";
import { referralDiscount } from "@/lib/referrals";
import { getT } from "@/i18n/server";
import { translateMessage } from "@/i18n/config";
import { Prisma } from "@prisma/client";
import { guardOrderPlacement } from "@/lib/order-placement";
import { whatsappNumber, whatsappPaymentMethods } from "@/lib/whatsapp-order";
import { MEXICO_STATES } from "@/lib/market";
import { findCountry, postalCodeOk } from "@/lib/countries";
import { isCheckoutPayment } from "@/lib/payment-methods";

const checkoutSchema = z.object({
  shipName: z.string().trim().min(2, "Enter a receiving name"),
  shipAddress: z.string().trim().min(4, "Enter a street address"),
  shipCity: z.string().trim().min(2, "Enter a city"),
  shipRegion: z.string().trim().min(2, "Enter a state or region"),
  shipPostal: z.string().trim().min(3, "Enter a postal code"),
  shipCountry: z.string().trim().min(2, "Enter a country"),
  phone: z.string().trim().max(30).optional(),
  /**
   * Checked against the enabled methods in Admin → Site settings → Checkout below.
   */
  paymentMethod: z
    .string()
    .trim()
    .regex(/^[A-Z0-9_]{2,24}$/, "Choose a payment method"),
  dockAccess: z.string().optional(),
  deliveryMethod: z.enum(["FREIGHT", "PICKUP"]).default("FREIGHT"),
  residential: z.string().optional(),
  poNumber: z.string().trim().max(40).optional(),
  notes: z.string().trim().max(500).optional(),
  terms: z.literal("on", {
    errorMap: () => ({ message: "Please accept the purchase terms to place your order" }),
  }),
});

/**
 * Creates the readable reference shown to the customer and the store team. A timestamp and short
 * random suffix distinguish it from the internal database ID.
 */
function orderNumber() {
  return `PP-${Date.now().toString(36).toUpperCase()}-${Math.floor(Math.random() * 1296)
    .toString(36)
    .toUpperCase()
    .padStart(2, "0")}`;
}

/**
 * Places the order; error messages come back in the shopper's language.
 */
export async function placeOrder(state: FormState, formData: FormData): Promise<FormState> {
  const result = await placeOrderInner(state, formData);
  if (result?.error) {
    const t = await getT();
    return { ...result, error: translateMessage(result.error, t) };
  }
  return result;
}

/**
 * Validates the account, checkout fields, payment choice and current inventory before saving.
 * Order creation and stock changes share one transaction; follow-up notifications run only after
 * that transaction commits.
 */
async function placeOrderInner(_: FormState, formData: FormData): Promise<FormState> {
  const session = await getSession();
  const guest = !session || session.role === GUEST_ROLE;
  const contact = guest
    ? z.string().trim().toLowerCase().max(254).email().safeParse(formData.get("email"))
    : null;
  if (contact && !contact.success) return { error: "Enter a valid email" };
  const guestEmail = contact?.data;
  const limiter = guest ? "guest:" + (await clientIp()) : session.userId;

  const rl = rateLimit(`checkout:${limiter}`, LIMITS.checkout.max, LIMITS.checkout.windowMs);
  if (!rl.ok) return { error: rl.message };
  const parsed = checkoutSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const {
    dockAccess,
    residential,
    deliveryMethod,
    poNumber,
    notes,
    phone,
    shipName,
    shipAddress,
    shipCity,
    shipRegion,
    shipPostal,
    shipCountry,
    paymentMethod,
  } = parsed.data;
  const ship = {
    shipName,
    shipAddress,
    shipCity,
    shipRegion,
    shipPostal,
    shipCountry,
    paymentMethod,
  };

  // Payment method and checkout fields as configured by the owner.
  const cfg = await getSetting("checkout");
  const business = await getSetting("business");
  if (
    !whatsappPaymentMethods(cfg.paymentMethods, business.whatsapp).some(
      (m) => m.enabled && m.id === ship.paymentMethod,
    )
  )
    return { error: "That payment method isn't available. Please choose another." };
  const country = findCountry(ship.shipCountry);
  if (!country) return { error: "Choose a country from the list." };
  // Saved as the English name, as Mexico orders always were, so order pages and exports agree.
  ship.shipCountry = country.en;
  const mexicoOrder = country.code === "MX";
  // Outside the United States, transport and import costs are confirmed by our team (as for Mexico).
  const internationalOrder = country.code !== "US";
  if (mexicoOrder && !MEXICO_STATES.includes(ship.shipRegion))
    return { error: "Choose a valid state in Mexico." };
  if (mexicoOrder && deliveryMethod !== "FREIGHT")
    return { error: "Confirm shipping to Mexico with our team." };
  if (mexicoOrder && !isCheckoutPayment(ship.paymentMethod))
    return { error: "Confirm the final total with our team before paying." };
  if (mexicoOrder && !/^\d{5}$/.test(ship.shipPostal))
    return { error: "Enter a five-digit Mexican postal code." };
  if (!mexicoOrder && !postalCodeOk(country.code, ship.shipPostal))
    return { error: "Enter a valid postal code." };
  if (internationalOrder && !isCheckoutPayment(ship.paymentMethod))
    return {
      error: whatsappNumber(business.whatsapp)
        ? "Choose bank transfer, Zelle or WhatsApp so our team can confirm the total."
        : "Choose bank transfer or Zelle so our team can confirm the total.",
    };
  /**
   * Provides the req step used by customer orders.
   */
  const req = (on: { show: boolean; required: boolean; label: string }, v?: string) =>
    on.show && on.required && !v;
  if (req(cfg.fields.phone, phone)) return { error: `Enter: ${cfg.fields.phone.label}` };
  if (req(cfg.fields.poNumber, poNumber)) return { error: `Enter: ${cfg.fields.poNumber.label}` };
  if (req(cfg.fields.notes, notes)) return { error: `Enter: ${cfg.fields.notes.label}` };
  const extras: string[] = [];
  for (const cf of cfg.customFields) {
    const v = String(formData.get(`cf_${cf.id}`) ?? "")
      .trim()
      .slice(0, cf.type === "textarea" ? 500 : 200);
    if (cf.required && !v) return { error: `Enter: ${cf.label}` };
    if (v) extras.push(`[${cf.label}: ${v}]`);
  }

  if (ship.paymentMethod === "NET30") {
    if (guest) return { error: "Choose another payment method." };
    const u = await db.user.findUnique({
      where: { id: session.userId },
      select: { certStatus: true },
    });
    if (u?.certStatus !== "APPROVED")
      return {
        error:
          "Net 30 terms need an approved resale certificate. Add one under Account → Business verification.",
      };
  }
  const store = await cookies();
  const promoCode = store.get(PROMO_COOKIE)?.value ?? "";
  // "Buy now" orders only that lot and quantity; the saved cart is neither read nor changed.
  const buyNow = parseBuyNow(
    String(formData.get("buyLotId") ?? ""),
    String(formData.get("buyQty") ?? "1"),
  );

  const lines = !session && !buyNow ? await guestCart() : null;
  let orderId: string;
  let buyerId: string;
  try {
    ({ orderId, buyerId } = await db.$transaction(
      async (tx) => {
        // Never grant a session or reuse a registered account based on typed email.
        const userId = guestEmail
          ? (
              await tx.user.upsert({
                where: { email: guestContactId(guestEmail) },
                update: {},
                create: {
                  email: guestContactId(guestEmail),
                  name: ship.shipName,
                  role: GUEST_ROLE,
                  passwordHash: "!",
                },
                select: { id: true },
              })
            ).id
          : session!.userId;
        await guardOrderPlacement(tx, userId);
        const rows = buyNow
          ? await tx.lot
              .findUnique({ where: { id: buyNow.lotId } })
              .then((lot) => (lot ? [{ lotId: lot.id, quantity: buyNow.quantity, lot }] : []))
          : lines
            ? await guestRows(tx, lines)
            : await tx.cartItem.findMany({
                where: { userId: session!.userId },
                include: { lot: true },
              });
        if (rows.length === 0) throw new Error("Your cart is empty");

        const items = rows.map((i) => {
          const unit = purchasePrice(i.lot);
          if (unit === null || i.lot.available < i.quantity) {
            throw new Error(`"${i.lot.title}" is no longer available in that quantity`);
          }
          return { ...i, unitCents: unit };
        });

        const subtotalCents = items.reduce((a, i) => a + i.unitCents * i.quantity, 0);
        const sellersById = new Map(
          (
            await tx.seller.findMany({
              where: { id: { in: items.map((i) => i.lot.sellerId) } },
              select: { id: true, name: true },
            })
          ).map((x) => [x.id, x.name] as const),
        );
        const shippingCents = internationalOrder
          ? 0
          : freightTotal(
              estimateShipments(
                items.map((i) => ({
                  sellerId: i.lot.sellerId,
                  sellerName: sellersById.get(i.lot.sellerId) ?? "",
                  shipsFrom: i.lot.shipsFrom,
                  lotSize: i.lot.lotSize,
                  palletCount: i.lot.palletCount,
                  weightLbs: i.lot.weightLbs,
                  quantity: i.quantity,
                  priceCents: i.unitCents,
                })),
                {
                  toZip: ship.shipPostal,
                  method: deliveryMethod,
                  liftgate: dockAccess !== "on",
                  residential: residential === "on",
                },
                subtotalCents,
              ),
            );

        const sellers = await tx.seller.findMany({
          where: { id: { in: [...new Set(items.map((i) => i.lot.sellerId))] } },
        });
        // Collection is available only when the store's pickup setting is on.
        if (deliveryMethod === "PICKUP" && sellers.some((s) => !s.pickup)) {
          throw new Error("Warehouse pickup is unavailable. Please choose delivery.");
        }
        for (const s of sellers) {
          const spent = items
            .filter((i) => i.lot.sellerId === s.id)
            .reduce((a, i) => a + i.unitCents * i.quantity, 0);
          if (spent < s.minOrderCents)
            throw new Error(
              `${s.name} has a $${(s.minOrderCents / 100).toLocaleString()} minimum order`,
            );
        }

        let discountCents = 0;
        let appliedCode: string | null = null;
        if (promoCode) {
          const r = await evaluatePromo(
            promoCode,
            userId,
            items.map((i) => ({
              sellerId: i.lot.sellerId,
              priceCents: i.unitCents,
              quantity: i.quantity,
            })),
          );
          if (!r.ok && guest) throw new Error(r.error);
          if (r.ok) {
            discountCents = r.discountCents;
            appliedCode = r.code;
            await tx.promo.update({ where: { code: r.code }, data: { uses: { increment: 1 } } });
          }
        }
        // "Give $100, get $100": applied automatically when no promo code is used (see src/lib/referrals.ts).
        if (!guest && !appliedCode) {
          const ref = await referralDiscount(userId, subtotalCents, tx);
          if (ref.discount) {
            discountCents = ref.discount.cents;
            appliedCode = ref.discount.code;
          }
        }

        const order = await tx.order.create({
          data: {
            number: orderNumber(),
            userId,
            status: "PENDING",
            subtotalCents,
            discountCents,
            promoCode: appliedCode,
            shippingCents,
            totalCents: subtotalCents - discountCents + shippingCents,
            dockAccess: dockAccess === "on",
            residential: residential === "on",
            deliveryMethod,
            poNumber: poNumber || null,
            notes: withPurchasePolicy(
              [phone ? `[Delivery phone: ${phone}]` : "", ...extras, notes ?? ""]
                .filter(Boolean)
                .join("\n") || null,
            ),
            ...ship,
            items: {
              create: items.map((i) => ({
                lotId: i.lotId,
                sellerId: i.lot.sellerId,
                title:
                  i.lot.sourcePriceBasis === "pallet"
                    ? `${i.lot.title} (per pallet)`
                    : `${i.lot.title} (per lot)`,
                priceCents: i.unitCents,
                quantity: i.quantity,
              })),
            },
          },
        });

        for (const i of items) {
          const remaining = i.lot.available - i.quantity;
          await tx.lot.update({
            where: { id: i.lotId },
            data: { available: remaining, status: remaining <= 0 ? "SOLD_OUT" : i.lot.status },
          });
        }
        if (!buyNow && session) await tx.cartItem.deleteMany({ where: { userId: session.userId } });
        return { orderId: order.id, buyerId: userId };
      },
      { isolationLevel: Prisma.TransactionIsolationLevel.Serializable },
    ));
  } catch (e) {
    return { error: e instanceof Error ? e.message : "Could not place order" };
  }

  if (lines) await saveGuestCart(new Map());
  await rememberRequestLocale(buyerId);
  await notifyCreatedOrder(orderId);

  store.delete(PROMO_COOKIE);
  revalidatePath("/", "layout");
  if (guest) redirect(orderAccessPath(orderId) + "&placed=1");
  redirect(`/orders/${orderId}?placed=1`);
}

/**
 * Applies the cancel order operation for customer orders. Its database work changes saved order,
 * inventory lot records.
 */
export async function cancelOrder(formData: FormData) {
  const session = await getSession();
  if (!session) redirect("/login?next=/orders");
  const id = String(formData.get("orderId"));
  const order = await db.order.findFirst({
    where: { id, ...(await ownOrdersWhere(session.userId)) },
    include: { items: { include: { lot: true } } },
  });
  if (!order || order.status !== "PENDING" || acceptsFinalSales(order.notes)) return;
  await db.$transaction([
    db.order.update({ where: { id }, data: { status: "CANCELLED" } }),
    ...order.items.map((i) =>
      db.lot.update({
        where: { id: i.lotId },
        data: { available: { increment: i.quantity }, status: "ACTIVE" },
      }),
    ),
  ]);
  await notifyOrderEvent(id, "buyer-cancelled");
  revalidatePath(`/orders/${id}`);
}

/**
 * Provides the reorder step used by customer orders. Its database work changes saved cart item
 * records.
 */
export async function reorder(formData: FormData) {
  const session = await getSession();
  if (!session) redirect("/login?next=/orders");
  const id = String(formData.get("orderId"));
  const order = await db.order.findFirst({
    where: { id, ...(await ownOrdersWhere(session.userId)) },
    include: { items: { include: { lot: true } } },
  });
  if (!order) return;
  for (const i of order.items) {
    if (purchasePrice(i.lot) === null || i.lot.available < 1) continue;
    await db.cartItem.upsert({
      where: { userId_lotId: { userId: session.userId, lotId: i.lotId } },
      create: {
        userId: session.userId,
        lotId: i.lotId,
        quantity: Math.min(i.quantity, i.lot.available),
      },
      update: {},
    });
  }
  revalidatePath("/", "layout");
  redirect("/cart");
}

const reviewSchema = z.object({
  orderId: z.string(),
  sellerId: z.string(),
  rating: z.coerce.number().int().min(1).max(5),
  body: z.string().trim().min(10, "Write at least a sentence"),
});

/**
 * Provides the submit review step used by customer orders. Its database work changes saved
 * customer-review, store records.
 */
export async function submitReview(_: FormState, formData: FormData): Promise<FormState> {
  const session = await getSession();
  if (!session) redirect("/login");
  const parsed = reviewSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { orderId, sellerId, rating, body } = parsed.data;
  const order = await db.order.findFirst({
    where: {
      id: orderId,
      ...(await ownOrdersWhere(session.userId)),
      status: "DELIVERED",
      items: { some: { sellerId } },
    },
  });
  if (!order) return { error: "You can review a seller once the order is delivered" };
  const exists = await db.review.findUnique({ where: { orderId_sellerId: { orderId, sellerId } } });
  if (exists) return { error: "You already reviewed this seller for this order" };
  await db.review.create({ data: { orderId, sellerId, userId: session.userId, rating, body } });
  const agg = await db.review.aggregate({ where: { sellerId }, _avg: { rating: true } });
  await db.seller.update({
    where: { id: sellerId },
    data: { rating: Math.round((agg._avg.rating ?? rating) * 10) / 10 },
  });
  revalidatePath(`/orders/${orderId}`);
  return { error: undefined };
}
