/**
 * @file Website page for /reset-password/[token]. It brings together the data and screen sections
 * used at this address; shared components handle the individual controls.
 */

import Link from "next/link";
import { NewPasswordFields } from "@/components/forms/NewPasswordFields";
import { db } from "@/lib/db";
import { resetTokenDigest } from "@/lib/password-security";
import { resetPassword } from "@/app/actions/account";
import { ActionForm } from "@/components/forms/ActionForm";
import { privateMetadataT } from "@/lib/seo";
import { getI18n } from "@/i18n/server";

/**
 * Builds the page title and information used by search results and shared links. It returns
 * metadata to the framework rather than adding visible page content.
 */
export const generateMetadata = () => privateMetadataT("Choose a new password");

/**
 * Builds the reset password page from its current inputs and shared components. The returned
 * screen is displayed at this file's route.
 */
export default async function ResetPasswordPage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const { t, lh } = await getI18n();
  const reset = /^[a-f0-9]{64}$/.test(token)
    ? await db.passwordReset.findUnique({
        where: { token: resetTokenDigest(token) },
        select: { usedAt: true, expiresAt: true },
      })
    : null;
  if (!reset || reset.usedAt || reset.expiresAt <= new Date())
    return (
      <div className="container-pp max-w-md space-y-5 py-10 sm:py-16">
        <h1 className="font-display text-3xl font-bold">{t("Request a new reset link")}</h1>
        <p>{t("This reset link has expired. Request a new one.")}</p>
        <Link className="btn-primary" href={lh("/forgot-password")}>
          {t("Send reset link")}
        </Link>
      </div>
    );
  return (
    <div className="container-pp max-w-md py-10 sm:py-16">
      <h1 className="mb-6 font-display text-3xl font-bold">{t("Choose a new password")}</h1>
      <div className="card p-5 sm:p-6">
        <ActionForm
          action={resetPassword}
          submitLabel="Save password"
          submitClass="btn-primary w-full py-3"
        >
          <input type="hidden" name="token" value={token} />
          <NewPasswordFields />
        </ActionForm>
      </div>
    </div>
  );
}
