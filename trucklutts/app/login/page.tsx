/**
 * @file Website page for /login. It brings together the data and screen sections used at this
 * address; shared components handle the individual controls.
 */

import Link from "next/link";
import { AuthForm } from "./AuthForm";
import { redirect } from "next/navigation";
import { privateMetadataT } from "@/lib/seo";
import { getBrand } from "@/lib/brand";
import { getI18n } from "@/i18n/server";

/**
 * Builds the page title and information used by search results and shared links. It returns
 * metadata to the framework rather than adding visible page content.
 */
export const generateMetadata = () => privateMetadataT("Sign in");

/**
 * Builds the login page from its current inputs and shared components. The returned screen is
 * displayed at this file's route.
 */
export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; reset?: string; expired?: string; checkout?: string }>;
}) {
  const brand = await getBrand();
  const { t, lh } = await getI18n();
  const { next = "/", reset, expired, checkout } = await searchParams;
  // Old purchase bookmarks skip the former login interstitial.
  if (checkout || /^\/(?:es\/)?(?:cart|checkout|lots)(?:[/?]|$)/.test(next)) {
    redirect(
      /^\/(?:es\/)?(?:cart|checkout|lots)(?:[/?]|$)/.test(next) && !next.includes("\\")
        ? next
        : lh("/cart"),
    );
  }
  const notices = (
    <>
      {expired && (
        <p className="mb-4 rounded-lg bg-amber-100 p-3 text-sm font-medium text-amber-900">
          {t("Your session expired. Sign in again to continue — nothing you saved was lost.")}
        </p>
      )}
      {reset && (
        <p className="mb-4 rounded-lg bg-moss/10 p-3 text-sm font-medium text-moss">
          {t("Password updated. Sign in with your new password.")}
        </p>
      )}
    </>
  );
  const signIn = (
    <>
      <AuthForm mode="login" next={next} />
      <p className="mt-6 text-center text-sm">
        {t("New to {brand}?", { brand })}{" "}
        <Link
          href={`${lh("/register")}?next=${encodeURIComponent(next)}`}
          className="font-semibold text-signal-dark hover:underline"
        >
          {t("Create an account")}
        </Link>
      </p>
    </>
  );
  return (
    <div className="container-pp grid max-w-md py-10 sm:py-16">
      <h1 className="font-display text-3xl font-bold">{t("Welcome back")}</h1>
      <p className="mb-6 mt-1 text-sm text-muted">{t("Sign in to your account.")}</p>
      {notices}
      {signIn}
    </div>
  );
}
