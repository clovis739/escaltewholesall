/**
 * @file Identifies the signed-in account and protects customer and staff pages. Staff permissions
 * come from the current database record, so changing an account's role takes effect immediately.
 */

import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { forbidden, redirect, notFound } from "next/navigation";
import { db } from "./db";
import { SESSION_COOKIE, verifySession } from "./session";
import { can, isStaff, type Perm } from "./permissions";
import { passwordVersionKey } from "./password-security";
import { GUEST_ROLE } from "./guest";

/**
 * The signed-in user (cached per request, so layouts, pages, guards and actions share one query).
 * A validly signed cookie whose account no longer exists (e.g. after the database was reset or the
 * user was removed) counts as signed out, so nothing is ever written against a missing user.
 */
/** The verified session cookie of this request, or null (cached per request). */
const getSessionToken = cache(async () => {
  const store = await cookies();
  return verifySession(store.get(SESSION_COOKIE)?.value);
});

/**
 * For a guest checkout session, when it began: such a session may only see orders placed since
 * then. Null for signed-in accounts and visitors.
 */
export async function getGuestSince(): Promise<Date | null> {
  const token = await getSessionToken();
  return token?.guestSince ? new Date(token.guestSince) : null;
}

/** Order filter for the current session: guests see only the orders of this guest session. */
export async function ownOrdersWhere(userId: string) {
  const since = await getGuestSince();
  return since ? { userId, createdAt: { gte: since } } : { userId };
}

export const getCurrentUser = cache(async () => {
  const token = await getSessionToken();
  if (!token) return null;
  // Password updates rotate this version. Old browser cookies no longer authorize any action.
  const version = await db.siteSetting.findUnique({
    where: { key: passwordVersionKey(token.userId) },
  });
  if ((token.passwordVersion ?? null) !== (version?.value ?? null)) return null;
  return db.user.findUnique({
    where: { id: token.userId },
  });
});

/**
 * Session details of the signed-in user, taken from the database (current role and name), or null.
 */
export async function getSession() {
  const user = await getCurrentUser();
  return user ? { userId: user.id, role: user.role, name: user.name } : null;
}

/**
 * Provides the require user step used by sign-in and account sessions.
 */
export async function requireUser(next = "/") {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/**
 * Account pages (profile, favorites, referrals, security, verification). A guest checkout session
 * has no account area: it is sent to its orders instead.
 */
export async function requireAccount(next = "/account") {
  const user = await requireUser(next);
  if (user.role === GUEST_ROLE) redirect("/orders");
  return user;
}

/**
 * Owner-only admin pages (business settings, site settings, staff, activity).
 */
export async function requireAdmin(_next = "/dashboard") {
  // Non-staff (and logged-out visitors) get a plain 404 so the admin's existence is never revealed.
  const user = await getCurrentUser();
  if (!user || !isStaff(user.role)) notFound();
  if (user.role !== "ADMIN") forbidden();
  const { getStore } = await import("./store");
  return { user, seller: await getStore() };
}

/**
 * Admin pages and actions for staff (ADMIN, MANAGER, EDITOR — see src/lib/permissions.ts). Signed
 * out or not staff → 404 (the admin stays invisible); staff without the permission → 403
 * (forbidden()). With no `perm`, any staff role passes (used by the admin layout).
 */
export async function requireStaff(perm?: Perm, _next = "/dashboard") {
  // Non-staff (and logged-out visitors) get a plain 404 so the admin's existence is never revealed.
  // Staff without this particular permission see the 403 screen (they already know the admin exists).
  const user = await getCurrentUser();
  if (!user || !isStaff(user.role)) notFound();
  if (perm && !can(user.role, perm)) forbidden();
  const { getStore } = await import("./store");
  return { user, seller: await getStore() };
}

/**
 * The signed-in staff member, or null (never redirects). For optional UI and best-effort audit
 * logging.
 */
export async function getStaffUser() {
  const user = await getCurrentUser();
  return user && isStaff(user.role) ? user : null;
}
