"use server";

/**
 * @file Handles requests that change the shopping cart. These functions run on the server, where
 * form entries and access rules can be checked before saved data changes.
 */

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { guestCart, saveGuestCart } from "@/lib/guest-cart";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { purchasePrice } from "@/lib/format";

/**
 * Applies the add to cart operation for the shopping cart. Its database work changes saved cart
 * item records.
 */
export async function addToCart(formData: FormData) {
  const lotId = String(formData.get("lotId"));
  const qty = Math.max(1, Number(formData.get("quantity") ?? 1));
  const session = await getSession();
  const lot = await db.lot.findUnique({ where: { id: lotId } });
  if (!lot) return;
  if (purchasePrice(lot) === null || !lot.available || !Number.isSafeInteger(qty)) return;
  if (formData.get("intent") === "buy")
    redirect(`/checkout?buy=${encodeURIComponent(lot.id)}&qty=${qty}`);
  if (!session) {
    const lines = await guestCart();
    lines.set(lotId, Math.min(lot.available, 999, (lines.get(lotId) ?? 0) + qty));
    await saveGuestCart(lines);
    redirect("/cart");
  }

  const existing = await db.cartItem.findUnique({
    where: { userId_lotId: { userId: session.userId, lotId } },
  });
  const quantity = Math.min(lot.available, (existing?.quantity ?? 0) + qty);
  await db.cartItem.upsert({
    where: { userId_lotId: { userId: session.userId, lotId } },
    create: { userId: session.userId, lotId, quantity },
    update: { quantity },
  });
  revalidatePath("/", "layout");
  redirect("/cart");
}

/**
 * Applies the update cart item operation for the shopping cart. Its database work changes saved
 * cart item records.
 */
export async function updateCartItem(formData: FormData) {
  const session = await getSession();

  const id = String(formData.get("id"));
  const quantity = Number(formData.get("quantity"));
  if (!Number.isSafeInteger(quantity)) return;
  if (!session) {
    const lines = await guestCart();
    if (!lines.has(id)) return;
    const lot = await db.lot.findUnique({ where: { id } });
    if (quantity <= 0 || !lot?.available) lines.delete(id);
    else lines.set(id, Math.min(quantity, lot.available, 999));
    await saveGuestCart(lines);
    return;
  }
  const item = await db.cartItem.findFirst({
    where: { id, userId: session.userId },
    include: { lot: true },
  });
  if (!item) return;
  if (quantity <= 0) {
    await db.cartItem.delete({ where: { id } });
  } else {
    await db.cartItem.update({
      where: { id },
      data: { quantity: Math.min(quantity, item.lot.available) },
    });
  }
  revalidatePath("/", "layout");
}

export type QuickAddState = { ok?: boolean; error?: string; at?: number } | undefined;

/**
 * "Add to cart" from a product card: adds one lot and stays on the page (the header cart count
 * refreshes).
 */
export async function quickAddToCart(_: QuickAddState, formData: FormData): Promise<QuickAddState> {
  const lotId = String(formData.get("lotId") ?? "");
  const session = await getSession();
  const lot = await db.lot.findUnique({ where: { id: lotId } });
  if (!lot || !lot.available || purchasePrice(lot) === null)
    return { error: "This lot has sold out" };
  if (!session) {
    const lines = await guestCart();
    const count = lines.get(lotId) ?? 0;
    if (count >= Math.min(lot.available, 999)) return { error: "Maximum quantity reached" };
    lines.set(lotId, count + 1);
    await saveGuestCart(lines);
    return { ok: true, at: Date.now() };
  }
  const existing = await db.cartItem.findUnique({
    where: { userId_lotId: { userId: session.userId, lotId } },
  });
  if (existing && existing.quantity >= lot.available)
    return { error: `All ${lot.available} in stock are in your cart` };
  const quantity = Math.min(lot.available, (existing?.quantity ?? 0) + 1);
  await db.cartItem.upsert({
    where: { userId_lotId: { userId: session.userId, lotId } },
    create: { userId: session.userId, lotId, quantity },
    update: { quantity },
  });
  revalidatePath("/", "layout");
  return { ok: true, at: Date.now() };
}
