/**
 * @file Private order links for guest checkout. A guest has no password, so their emails link to
 * the order with a key derived from the order ID and the server's secret. The key cannot be
 * guessed or derived from the order number, and it shows that one order read-only.
 */

import { createHmac, timingSafeEqual } from "node:crypto";

/** The private key for one order's link. */
export function orderAccessKey(orderId: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return createHmac("sha256", secret).update(`order-link:${orderId}`).digest("base64url");
}

/** Checks a key from an order link in constant time. */
export function validOrderKey(orderId: string, key: string | undefined) {
  if (!key) return false;
  const expected = Buffer.from(orderAccessKey(orderId));
  const given = Buffer.from(key);
  return expected.length === given.length && timingSafeEqual(expected, given);
}

/** Path of an order page with its private key, for guest emails. */
export function orderAccessPath(orderId: string) {
  return `/orders/${orderId}?key=${orderAccessKey(orderId)}`;
}
