/**
 * @file Creates and verifies the signed cookie that keeps a customer signed in. The signing secret
 * remains on the server; an expired or invalid cookie never grants account access.
 */

import { SignJWT, jwtVerify } from "jose";

export const SESSION_COOKIE = "escalatewholesale_session";
const MAX_AGE = 60 * 60 * 24 * 14; // 14 days

export type SessionPayload = {
  userId: string;
  role: string;
  name: string;
  passwordVersion?: string;
  /**
   * Guest checkout sessions only: when this guest session began (ms since 1970). A guest sees only
   * the orders placed since then, so typing someone's email never reveals their earlier orders.
   */
  guestSince?: number;
};

/**
 * Reads the server's signing secret and converts it to the byte format used by the token library.
 * Refusing to continue without a secret prevents sessions from being signed with an empty key.
 */
function key() {
  const secret = process.env.AUTH_SECRET;
  if (!secret) throw new Error("AUTH_SECRET is not set");
  return new TextEncoder().encode(secret);
}

/**
 * Creates a signed, expiring session token for the browser cookie. The server secret proves the
 * token has not been changed after sign-in.
 */
export async function signSession(payload: SessionPayload) {
  return new SignJWT(payload)
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${MAX_AGE}s`)
    .sign(key());
}

/**
 * Checks the token signature, expiry and required account fields before accepting a session.
 * Invalid tokens return no session rather than throwing an authentication error into the page.
 */
export async function verifySession(token: string | undefined): Promise<SessionPayload | null> {
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, key(), { algorithms: ["HS256"] });
    if (
      typeof payload.userId !== "string" ||
      !payload.userId.trim() ||
      typeof payload.role !== "string" ||
      !payload.role.trim() ||
      typeof payload.name !== "string" ||
      typeof payload.exp !== "number" ||
      (payload.passwordVersion !== undefined && typeof payload.passwordVersion !== "string") ||
      (payload.guestSince !== undefined && typeof payload.guestSince !== "number")
    )
      return null;
    return {
      userId: payload.userId,
      role: payload.role,
      name: payload.name,
      ...(typeof payload.passwordVersion === "string"
        ? { passwordVersion: payload.passwordVersion }
        : {}),
      ...(typeof payload.guestSince === "number" ? { guestSince: payload.guestSince } : {}),
    };
  } catch {
    return null;
  }
}

export const sessionCookieOptions = {
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: "/",
  maxAge: MAX_AGE,
};
