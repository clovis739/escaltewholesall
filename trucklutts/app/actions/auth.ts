"use server";

/**
 * @file Handles registration, sign-in and sign-out. Passwords are checked on the server; the
 * browser receives a signed session cookie instead of a password or database record.
 */

import bcrypt from "bcryptjs";
import { guestCart, mergeGuestCart, saveGuestCart } from "@/lib/guest-cart";
import { GUEST_ROLE } from "@/lib/guest";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/session";
import { LIMITS, clientIp, rateLimit } from "@/lib/rateLimit";
import { sendWelcomeEmail } from "@/lib/status-email";
import { rememberRequestLocale } from "@/lib/user-locale";
import { findReferrer, newReferralCode } from "@/lib/referrals";
import { passwordVersionKey } from "@/lib/password-security";

export type FormState = { error?: string } | undefined;

/**
 * Keeps a post-sign-in destination inside this website. External and protocol-relative addresses
 * fall back to the homepage instead of redirecting the visitor to another site.
 */
function safeNext(next: FormDataEntryValue | null) {
  const n = typeof next === "string" ? next : "/";
  return n.startsWith("/") && !n.startsWith("//") ? n : "/";
}

/**
 * Signs the account's session information and writes it to an HTTP-only cookie. Browser code does
 * not receive access to the cookie contents through this function.
 */
async function startSession(user: {
  id: string;
  role: string;
  name: string;
  passwordHash: string;
}) {
  const version = await db.siteSetting.findUnique({ where: { key: passwordVersionKey(user.id) } });
  // A reset during bcrypt verification must not grant a fresh session using the old password.
  const current = await db.user.findUnique({
    where: { id: user.id },
    select: { passwordHash: true },
  });
  if (!current || current.passwordHash !== user.passwordHash) return false;
  const token = await signSession({
    userId: user.id,
    role: user.role,
    name: user.name,
    ...(version ? { passwordVersion: version.value } : {}),
  });
  const store = await cookies();
  const lines = await guestCart();
  if (lines.size) {
    await db.$transaction((tx) => mergeGuestCart(tx, user.id, lines));
    await saveGuestCart(new Map());
  }
  store.set(SESSION_COOKIE, token, sessionCookieOptions);
  return true;
}

const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your name"),
  businessName: z.string().trim().min(2, "Enter your business name"),
  email: z.string().trim().toLowerCase().email("Enter a valid email"),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .refine(
      (value) => Buffer.byteLength(value, "utf8") <= 72,
      "Password must be no more than 72 bytes",
    ),
  businessType: z.string().trim().optional(),
  ref: z.string().trim().optional(),
});

/**
 * Checks the registration form, creates a buyer account and starts its signed-in session. The
 * password is hashed before storage, and the submitted email is normalized for consistent account
 * lookup.
 */
export async function register(_: FormState, formData: FormData): Promise<FormState> {
  const rl = rateLimit(
    `register:${await clientIp()}`,
    LIMITS.register.max,
    LIMITS.register.windowMs,
  );
  if (!rl.ok) return { error: rl.message };
  const parsed = registerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { name, businessName, email, password, businessType, ref } = parsed.data;

  const exists = await db.user.findUnique({ where: { email } });
  if (exists?.role === GUEST_ROLE)
    return {
      error:
        "You ordered as a guest with this email. Use Forgot password to set a password and keep your orders.",
    };
  if (exists) return { error: "An account with that email already exists" };

  const user = await db.user.create({
    data: {
      name,
      role: "BUYER",
      businessName,
      email,
      businessType: businessType || null,
      referralCode: await newReferralCode(businessName || name),
      // Stored as the referrer's exact code, so links typed in any letter case still count.
      referredBy: (await findReferrer(ref))?.referralCode ?? null,
      passwordHash: await bcrypt.hash(password, 10),
    },
  });
  if (!(await startSession(user))) return { error: "Email or password is incorrect" };
  await rememberRequestLocale(user.id);
  await sendWelcomeEmail(user);
  redirect(safeNext(formData.get("next")));
}

/**
 * Checks the submitted email and password against the saved account. A valid match starts a
 * session and returns the visitor to the permitted destination; a failed match returns a general
 * sign-in error.
 */
export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  const password = String(formData.get("password") ?? "");
  const rl = rateLimit(
    `login:${await clientIp()}:${email}`,
    LIMITS.login.max,
    LIMITS.login.windowMs,
  );
  if (!rl.ok) return { error: rl.message };
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
    return { error: "Email or password is incorrect" };
  }
  if (!(await startSession(user))) return { error: "Email or password is incorrect" };
  await rememberRequestLocale(user.id);
  redirect(safeNext(formData.get("next")));
}

/**
 * Removes the browser's session cookie and returns the visitor to the homepage. It does not delete
 * the customer's account or order history.
 */
export async function logout() {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
  redirect("/");
}
