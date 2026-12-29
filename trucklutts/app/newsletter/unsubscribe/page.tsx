/** Public subscription preferences: opening a link is safe; only the confirmation button opts out. */
import { redirect } from "next/navigation";
import Link from "next/link";
import type { Metadata } from "next";
import { db } from "@/lib/db";
import { readNewsletterToken } from "@/lib/newsletter-token";
import { getI18n } from "@/i18n/server";

export const metadata: Metadata = {
  title: "Newsletter preferences",
  robots: { index: false, follow: false },
};

/** Recheck the signature on POST. Email link scanners must never unsubscribe someone on GET. */
async function unsubscribe(formData: FormData) {
  "use server";
  const token = String(formData.get("token") || "");
  const id = readNewsletterToken(token);
  const { lh } = await getI18n();
  if (!id) redirect(lh("/newsletter/unsubscribe?invalid=1"));
  await db.inquiry.deleteMany({ where: { id, topic: "NEWSLETTER" } });
  redirect(lh("/newsletter/unsubscribe?done=1"));
}

/** A month-old welcome link still works, without requiring a customer account or sign-in. */
export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; done?: string }>;
}) {
  const { token = "", done } = await searchParams;
  const { t, lh } = await getI18n();
  const valid = Boolean(readNewsletterToken(token));
  return (
    <main className="container-pp py-14">
      <section className="card mx-auto max-w-xl space-y-5 p-6 sm:p-10">
        <h1 className="font-display text-2xl font-bold">
          {t(done === "1" ? "You have been unsubscribed" : "Newsletter preferences")}
        </h1>
        <p className="text-ink/75">
          {t(
            done === "1"
              ? "You will no longer receive inventory newsletters. Order and account emails will continue as needed."
              : valid
                ? "Confirm below to stop receiving inventory newsletters."
                : "This unsubscribe link is invalid. Please contact our team for help.",
          )}
        </p>
        {valid && done !== "1" && (
          <form action={unsubscribe}>
            <input type="hidden" name="token" value={token} />
            <button className="btn-dark" type="submit">
              {t("Unsubscribe")}
            </button>
          </form>
        )}
        <Link
          className="block text-sm font-semibold text-signal-dark hover:underline"
          href={lh("/lots")}
        >
          {t("Continue browsing")}
        </Link>
      </section>
    </main>
  );
}
