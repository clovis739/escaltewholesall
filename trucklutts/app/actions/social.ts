"use server";

/**
 * @file Handles requests that change saved products and social actions. These functions run on the
 * server, where form entries and access rules can be checked before saved data changes.
 */

import { revalidatePath } from "next/cache";
import { toggleGuestFavorite } from "@/lib/guest-cart";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";

/**
 * Applies the toggle favorite operation for saved products and social actions. Its database work
 * changes saved favorite records.
 */
export async function toggleFavorite(formData: FormData) {
  const lotId = String(formData.get("lotId"));
  const requestedBack = String(formData.get("back") ?? "/");
  // Return only to a local page; submitted fields must never become external redirects.
  const back = /^\/(?!\/|\\)/.test(requestedBack) ? requestedBack : "/lots";
  const session = await getSession();

  if (
    !(await db.lot.findFirst({
      where: { id: lotId, status: { not: "DRAFT" } },
      select: { id: true },
    }))
  )
    return;
  if (!session) {
    await toggleGuestFavorite(lotId);
    revalidatePath(back);
    return;
  }
  const key = { userId_lotId: { userId: session.userId, lotId } };
  const existing = await db.favorite.findUnique({ where: key });
  if (existing) await db.favorite.delete({ where: key });
  else await db.favorite.create({ data: { userId: session.userId, lotId } });
  revalidatePath(back);
  revalidatePath("/account/favorites");
}
