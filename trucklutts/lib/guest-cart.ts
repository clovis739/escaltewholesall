import "server-only";
import { cookies } from "next/headers";
import type { db } from "./db";
import { sessionCookieOptions } from "./session";

const CART = "escalate_cart";

// The browser stores only stock IDs and quantities. Prices and eligibility always
// come from inventory, including a fresh read inside the placement transaction.
export async function guestCart() {
  const lines = new Map<string, number>();
  const raw = (await cookies()).get(CART)?.value ?? "";
  for (const line of raw.split(",")) {
    const match = /^([a-zA-Z0-9_-]{1,200}):([1-9]\d{0,2})$/.exec(line);
    if (match) lines.set(match[1], Number(match[2]));
  }
  return lines;
}

export async function saveGuestCart(lines: Map<string, number>) {
  const store = await cookies();
  if (!lines.size) {
    store.delete(CART);
    return;
  }
  const value = Array.from(lines, ([id, quantity]) => id + ":" + quantity).join(",");
  if (encodeURIComponent(value).length > 3800) throw new Error("Your cart is full");
  store.set(CART, value, sessionCookieOptions);
}

export async function guestRows(client: Pick<typeof db, "lot">, lines: Map<string, number>) {
  const lots = await client.lot.findMany({
    where: { id: { in: [...lines.keys()] }, status: { not: "DRAFT" } },
    include: { seller: true, category: true },
    orderBy: { id: "asc" },
  });
  return lots.map((lot) => ({ id: lot.id, lotId: lot.id, lot, quantity: lines.get(lot.id)! }));
}

export async function mergeGuestCart(
  tx: Pick<typeof db, "lot" | "cartItem">,
  userId: string,
  lines: Map<string, number>,
) {
  for (const { lot, quantity } of await guestRows(tx, lines)) {
    if (lot.status !== "ACTIVE" || lot.available < 1) continue;
    const where = { userId_lotId: { userId, lotId: lot.id } };
    const old = await tx.cartItem.findUnique({ where });
    const count = Math.min((old?.quantity ?? 0) + quantity, lot.available);
    await tx.cartItem.upsert({
      where,
      create: { userId, lotId: lot.id, quantity: count },
      update: { quantity: count },
    });
  }
}

const SAVED = "escalate_saved";

export async function guestFavorites() {
  return new Set(((await cookies()).get(SAVED)?.value ?? "").split(",").filter(Boolean));
}

export async function toggleGuestFavorite(lotId: string) {
  const saved = await guestFavorites();
  if (!saved.delete(lotId)) saved.add(lotId);
  const ids = [...saved];
  while (encodeURIComponent(ids.join(",")).length > 3800) ids.shift();
  (await cookies()).set(SAVED, ids.join(","), sessionCookieOptions);
}
