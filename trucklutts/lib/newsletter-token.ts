/** Signed subscription links allow recipients to unsubscribe without an account or email exposure. */
import { createHmac, timingSafeEqual } from "node:crypto";

/** Use a purpose-specific signature; newsletter tokens can never act as account session tokens. */
function signature(payload: string) {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is required for newsletter links");
  return createHmac("sha256", secret)
    .update(`newsletter-unsubscribe:${payload}`)
    .digest("base64url");
}

/** Bind the link to this subscription ID so an old email cannot cancel a later subscription. */
export function newsletterToken(id: string) {
  const payload = Buffer.from(id).toString("base64url");
  return `${payload}.${signature(payload)}`;
}

/** Invalid or modified links return null and must never change any stored subscriber. */
export function readNewsletterToken(token: unknown): string | null {
  if (typeof token !== "string" || !token || token.length > 500 || !process.env.AUTH_SECRET)
    return null;
  const [payload, digest, extra] = token.split(".");
  if (!payload || !digest || extra !== undefined) return null;
  const expected = Buffer.from(signature(payload));
  const received = Buffer.from(digest);
  if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
  const id = Buffer.from(payload, "base64url").toString();
  return /^[a-zA-Z0-9_-]{1,150}$/.test(id) ? id : null;
}
