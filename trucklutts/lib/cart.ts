/**
 * @file Shared helpers for cart. Pages and server operations reuse this module to keep the
 * corresponding behavior in one place.
 */

import "server-only";
import { guestCart, guestRows } from "./guest-cart";
import { cookies } from "next/headers";
import { db } from "./db";
import { purchasePrice } from "./format";
import { estimateShipments, freightTotal, type FreightOptions, type ShipLine } from "./shipping";
import { evaluatePromo, type PromoResult } from "./promo";
import { referralDiscount } from "./referrals";

export const PROMO_COOKIE = "pp_promo";

/** A "Buy now" checkout: one lot and quantity, kept apart from the saved cart. */
export type BuyNow = { lotId: string; quantity: number };

/** Reads `?buy=<lot>&qty=<n>` from the checkout address (quantity defaults to 1). */
export function parseBuyNow(buy?: string, qty?: string): BuyNow | undefined {
  const lotId = (buy ?? "").trim().slice(0, 200);
  if (!lotId) return undefined;
  const quantity = Math.floor(Number(qty ?? 1));
  return {
    lotId,
    quantity: Number.isFinite(quantity) && quantity >= 1 ? Math.min(quantity, 999) : 1,
  };
}

/**
 * The single row of a "Buy now" checkout, shaped like a saved cart row. Nothing is written: an
 * unknown or unsellable lot gives no rows, and the quantity is capped at the stock left.
 */
async function buyNowRows(userId: string, buy: BuyNow) {
  const lot = await db.lot.findUnique({
    where: { id: buy.lotId },
    include: { seller: true, category: true },
  });
  if (!lot || lot.available < 1) return [];
  return [
    {
      id: `buy-${lot.id}`,
      userId,
      lotId: lot.id,
      quantity: Math.min(buy.quantity, lot.available),
      lot,
    },
  ];
}

/**
 * Retrieves cart for the shopping cart. Callers use the returned information to prepare the next
 * screen or operation. Its database work reads saved cart item, customer account records.
 */
export async function getCart(
  userId: string | undefined,
  freight?: Partial<FreightOptions>,
  /**
   * "Buy now": price just this lot and quantity instead of the saved cart. The saved cart is not
   * read or changed.
   */
  buyNow?: BuyNow,
) {
  const rows = buyNow
    ? await buyNowRows(userId ?? "", buyNow)
    : !userId
      ? await guestRows(db, await guestCart())
      : await db.cartItem.findMany({
          where: { userId },
          include: { lot: { include: { seller: true, category: true } } },
          orderBy: { id: "asc" },
        });
  // unitCents = the lot's fixed price.
  const items = rows.map((r) => {
    const unit = purchasePrice(r.lot);
    return { ...r, unitCents: unit ?? r.lot.priceCents, purchasable: unit !== null };
  });
  const subtotalCents = items.reduce((a, i) => a + i.unitCents * i.quantity, 0);
  const pallets = items.reduce((a, i) => a + i.lot.palletCount * i.quantity, 0);
  const user = userId
    ? await db.user.findUnique({ where: { id: userId }, select: { shipPostal: true } })
    : null;
  const shipLines: ShipLine[] = items.map((i) => ({
    sellerId: i.lot.sellerId,
    sellerName: i.lot.seller.name,
    shipsFrom: i.lot.shipsFrom,
    lotSize: i.lot.lotSize,
    palletCount: i.lot.palletCount,
    weightLbs: i.lot.weightLbs,
    quantity: i.quantity,
    priceCents: i.unitCents,
  }));
  const freightOpts: FreightOptions = {
    toZip: freight?.toZip ?? user?.shipPostal ?? null,
    method: freight?.method ?? "FREIGHT",
    liftgate: freight?.liftgate ?? true,
    residential: freight?.residential ?? false,
  };
  const shipments = estimateShipments(shipLines, freightOpts, subtotalCents);
  const shippingCents = freightTotal(shipments);

  const code = (await cookies()).get(PROMO_COOKIE)?.value ?? "";
  let promo: PromoResult | null = null;
  if (code && items.length) {
    promo = await evaluatePromo(
      code,
      userId ?? "",
      items.map((i) => ({
        sellerId: i.lot.sellerId,
        priceCents: i.unitCents,
        quantity: i.quantity,
      })),
    );
  }
  // One discount per order: a valid promo code wins; otherwise any referral reward applies automatically.
  const referral =
    userId && items.length && !promo?.ok
      ? await referralDiscount(userId, subtotalCents)
      : { discount: null, hint: "" };
  const discountCents = promo?.ok ? promo.discountCents : (referral.discount?.cents ?? 0);
  const discountLabel = promo?.ok ? `Promo ${code}` : (referral.discount?.label ?? "");

  // Seller minimums: each seller may require a minimum spend.
  const bySeller = new Map<string, { name: string; min: number; total: number }>();
  for (const i of items) {
    const e = bySeller.get(i.lot.sellerId) ?? {
      name: i.lot.seller.name,
      min: i.lot.seller.minOrderCents,
      total: 0,
    };
    e.total += i.unitCents * i.quantity;
    bySeller.set(i.lot.sellerId, e);
  }
  const minimumsUnmet = [...bySeller.values()].filter((s) => s.total < s.min);

  return {
    items,
    shipLines,
    shipments,
    freightOpts,
    unavailable: items.filter((i) => !i.purchasable),
    subtotalCents,
    pallets,
    shippingCents,
    promoCode: code,
    promo,
    discountCents,
    discountLabel,
    /**
     * Referral discount applied to this cart (null when a promo code is used or there's no
     * reward).
     */
    referralApplied: promo?.ok ? null : referral.discount,
    /**
     * e.g. "Add $120 more to get your $100 referral welcome discount".
     */
    referralHint: referral.hint,
    minimumsUnmet,
    totalCents: subtotalCents - discountCents + shippingCents,
  };
}

/**
 * Retrieves cart count for the shopping cart. Callers use the returned information to prepare the
 * next screen or operation. Its database work reads saved cart item records.
 */
export async function getCartCount(userId: string) {
  const agg = await db.cartItem.aggregate({ where: { userId }, _sum: { quantity: true } });
  return agg._sum.quantity ?? 0;
}
