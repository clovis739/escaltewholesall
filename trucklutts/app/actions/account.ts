"use server";

/**
 * @file Updates customer profiles, verification details and passwords. Each operation checks the
 * signed-in account before changing saved customer information.
 */

import { GUEST_ROLE } from "@/lib/guest";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import type { FormState } from "./auth";
import { LIMITS, clientIp, rateLimit } from "@/lib/rateLimit";
import { emailConfigured, sendEmail } from "@/lib/email";
import { passwordResetEmailHtml } from "@/lib/email-layout";
import { cookies } from "next/headers";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/session";
import {
  createResetToken,
  resetTokenDigest,
  passwordError,
  passwordVersionKey,
  newPasswordVersion,
} from "@/lib/password-security";
import { notifyPasswordChanged } from "@/lib/password-email";

export type OkState = { error?: string; ok?: string } | undefined;

const profileSchema = z.object({
  name: z.string().trim().min(2, "Enter your name"),
  businessName: z.string().trim().min(2, "Enter your business name"),
  businessType: z.string().trim().optional(),
  phone: z.string().trim().optional(),
  shipAddress: z.string().trim().optional(),
  shipCity: z.string().trim().optional(),
  shipRegion: z.string().trim().optional(),
  shipPostal: z.string().trim().optional(),
  shipCountry: z.string().trim().optional(),
});

/**
 * Applies the update profile operation for customer account details and security. Its database
 * work changes saved customer account records.
 */
export async function updateProfile(_: OkState, formData: FormData): Promise<OkState> {
  const session = await getSession();
  if (!session) redirect("/login?next=/account");
  if (session.role === GUEST_ROLE) redirect("/orders");
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  await db.user.update({ where: { id: session.userId }, data: parsed.data });
  revalidatePath("/account");
  return { ok: "Saved" };
}

const certSchema = z.object({
  certNumber: z.string().trim().min(4, "Enter your resale / tax-exempt certificate number"),
  certState: z.string().trim().min(2, "Enter the issuing state"),
});

/**
 * Provides the submit certificate step used by customer account details and security. Its database
 * work changes saved customer account records.
 */
export async function submitCertificate(_: OkState, formData: FormData): Promise<OkState> {
  const session = await getSession();
  if (!session) redirect("/login?next=/account/verification");
  if (session.role === GUEST_ROLE) redirect("/orders");
  const parsed = certSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  // TODO(files): accept a PDF/photo of the certificate and store it in object storage.
  await db.user.update({
    where: { id: session.userId },
    data: { ...parsed.data, certStatus: "PENDING" },
  });
  revalidatePath("/account/verification");
  return { ok: "Submitted — we usually review certificates within one business day." };
}

const pwSchema = z.object({
  current: z.string().min(1, "Enter your current password"),
  password: z.string().min(8, "New password must be at least 8 characters"),
  confirmation: z.string(),
});

/**
 * Provides the change password step used by customer account details and security. Its database
 * work changes saved customer account records.
 */
export async function changePassword(_: OkState, formData: FormData): Promise<OkState> {
  const session = await getSession();
  if (!session) redirect("/login?next=/account/security");
  if (session.role === GUEST_ROLE) redirect("/orders");
  const rl = rateLimit(
    `change-password:${session.userId}`,
    LIMITS.login.max,
    LIMITS.login.windowMs,
  );
  if (!rl.ok) return { error: rl.message };
  const parsed = pwSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const invalid = passwordError(parsed.data.password, parsed.data.confirmation);
  if (invalid) return { error: invalid };
  const user = await db.user.findUnique({ where: { id: session.userId } });
  if (!user || !(await bcrypt.compare(parsed.data.current, user.passwordHash)))
    return { error: "Current password is incorrect" };
  const hash = await bcrypt.hash(parsed.data.password, 10);
  const version = newPasswordVersion();
  const changed = await db.$transaction(async (tx) => {
    const updated = await tx.user.updateMany({
      where: { id: user.id, passwordHash: user.passwordHash },
      data: { passwordHash: hash },
    });
    if (!updated.count) return false;
    await tx.passwordReset.updateMany({
      where: { userId: user.id, usedAt: null },
      data: { usedAt: new Date() },
    });
    await tx.siteSetting.upsert({
      where: { key: passwordVersionKey(user.id) },
      create: { key: passwordVersionKey(user.id), value: version },
      update: { value: version },
    });
    return true;
  });
  if (!changed) return { error: "Your password changed in another session. Please sign in again." };
  // Keep this browser signed in with the new version, while revoking all older sessions.
  (await cookies()).set(
    SESSION_COOKIE,
    await signSession({
      userId: user.id,
      role: user.role,
      name: user.name,
      passwordVersion: version,
    }),
    sessionCookieOptions,
  );
  await notifyPasswordChanged(user, version);
  return { ok: "Password updated" };
}

/**
 * Provides the request password reset step used by customer account details and security. Its
 * database work changes saved password reset records.
 */
export async function requestPasswordReset(_: OkState, formData: FormData): Promise<OkState> {
  const email = String(formData.get("email") ?? "")
    .trim()
    .toLowerCase();
  if (!z.string().email().safeParse(email).success) return { error: "Enter a valid email" };
  const rl = rateLimit(
    `reset:${await clientIp()}`,
    LIMITS.passwordReset.max,
    LIMITS.passwordReset.windowMs,
  );
  if (!rl.ok) return { error: rl.message };
  if (!emailConfigured() || !process.env.APP_URL)
    return { error: "Password reset email is temporarily unavailable. Please contact support." };
  const user = await db.user.findUnique({ where: { email } });
  const ok = "If an account exists for that email, a reset link is on its way.";
  if (!user) return { ok };
  const secret = createResetToken();
  const reset = await db.passwordReset.create({
    data: {
      token: secret.digest,
      userId: user.id,
      expiresAt: new Date(Date.now() + 60 * 60 * 1000),
    },
  });
  try {
    const { getI18n } = await import("@/i18n/server");
    const { t, locale } = await getI18n();
    const url = new URL(
      `${locale === "es" ? "/es" : ""}/reset-password/${secret.token}`,
      process.env.APP_URL,
    );
    await sendEmail({
      to: user.email,
      subject: t("Reset your Escalate Wholesale password"),
      text: `${t("You requested a password reset for your Escalate Wholesale account.")}\n\n${t("Reset your password")}: ${url.toString()}\n\n${t("This link expires in one hour. If you did not request this, you can ignore this email.")}`,
      html: passwordResetEmailHtml(url.toString(), t, locale),
      idempotencyKey: `password-reset/${reset.token}`,
    });
  } catch {
    console.warn("Password reset email could not be sent.");
    // Preserve the same response for existing and unknown accounts.
  }
  return { ok };
}

/**
 * Applies the reset password operation for customer account details and security. Its database
 * work changes saved customer account, password reset records.
 */
export async function resetPassword(_: FormState, formData: FormData): Promise<FormState> {
  const rl = rateLimit(`reset-submit:${await clientIp()}`, LIMITS.login.max, LIMITS.login.windowMs);
  if (!rl.ok) return { error: rl.message };
  const rawToken = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  const invalid = passwordError(password, String(formData.get("confirmation") ?? ""));
  if (invalid) return { error: invalid };
  if (!/^[a-f0-9]{64}$/.test(rawToken))
    return { error: "This reset link has expired. Request a new one." };
  const token = resetTokenDigest(rawToken);
  const reset = await db.passwordReset.findUnique({
    where: { token },
    include: { user: { select: { passwordHash: true } } },
  });
  if (!reset || reset.usedAt || reset.expiresAt < new Date())
    return { error: "This reset link has expired. Request a new one." };
  const hash = await bcrypt.hash(password, 10);
  const version = newPasswordVersion();
  const changed = await db
    .$transaction(async (tx) => {
      // Lock the account first, so two different reset links cannot lock each other's token rows.
      const updated = await tx.user.updateMany({
        where: { id: reset.userId, passwordHash: reset.user.passwordHash },
        data: { passwordHash: hash },
      });
      if (!updated.count) return false;
      // Conditional claim inside the transaction ensures simultaneous requests cannot reuse a link.
      const claimed = await tx.passwordReset.updateMany({
        where: { token, usedAt: null, expiresAt: { gt: new Date() } },
        data: { usedAt: new Date() },
      });
      if (!claimed.count) throw new Error("RESET_LINK_ALREADY_USED");
      await tx.passwordReset.updateMany({
        where: { userId: reset.userId, usedAt: null },
        data: { usedAt: new Date() },
      });
      await tx.siteSetting.upsert({
        where: { key: passwordVersionKey(reset.userId) },
        create: { key: passwordVersionKey(reset.userId), value: version },
        update: { value: version },
      });
      // A guest checkout account that sets a password becomes a normal buyer account.
      await tx.user.updateMany({
        where: { id: reset.userId, role: GUEST_ROLE },
        data: { role: "BUYER" },
      });
      return true;
    })
    .catch((error: unknown) => {
      // Throwing rolls the password write back when a link expires or is consumed during hashing.
      if (error instanceof Error && error.message === "RESET_LINK_ALREADY_USED") return false;
      throw error;
    });
  if (!changed) return { error: "This reset link has expired. Request a new one." };
  const user = await db.user.findUnique({ where: { id: reset.userId } });
  if (user) await notifyPasswordChanged(user, version);
  const { getI18n } = await import("@/i18n/server");
  redirect((await getI18n()).lh("/login?reset=1"));
}
