"use server";

/**
 * @file Handles requests that change discount codes. These functions run on the server, where form
 * entries and access rules can be checked before saved data changes.
 */

import { cookies } from "next/headers";
import { revalidatePath } from "next/cache";
import { PROMO_COOKIE } from "@/lib/cart";

/**
 * Applies the apply promo operation for discount codes.
 */
export async function applyPromo(formData: FormData) {
  const code = String(formData.get("code") ?? "")
    .trim()
    .toUpperCase();
  const store = await cookies();
  if (code)
    store.set(PROMO_COOKIE, code, {
      httpOnly: true,
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });
  else store.delete(PROMO_COOKIE);
  revalidatePath("/cart");
  revalidatePath("/checkout");
}

/**
 * Applies the remove promo operation for discount codes.
 */
export async function removePromo() {
  (await cookies()).delete(PROMO_COOKIE);
  revalidatePath("/cart");
  revalidatePath("/checkout");
}
