/**
 * Shows feedback from delivered orders containing this product. Order reviews describe the
 * purchase experience, so the label makes that scope clear. Private customer details stay hidden.
 */
import Link from "next/link";
import { db } from "@/lib/db";
import { getI18n } from "@/i18n/server";
import { Stars } from "@/components/Stars";

/** Load all ratings for the summary and the latest twenty written purchase reviews. */
export async function ProductReviews({ lotId, sellerId }: { lotId: string; sellerId: string }) {
  const { t, lh, locale } = await getI18n();
  const where = {
    sellerId,
    order: { status: "DELIVERED", items: { some: { lotId, sellerId } } },
  };
  const [summary, reviews] = await Promise.all([
    db.review.aggregate({ where, _avg: { rating: true }, _count: true }),
    db.review.findMany({
      where,
      select: {
        id: true,
        rating: true,
        body: true,
        createdAt: true,
        user: { select: { name: true } },
      },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 20,
    }),
  ]);
  return (
    <section
      id="reviews"
      aria-labelledby="product-reviews-title"
      className="mt-12 scroll-mt-28 space-y-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="product-reviews-title" className="font-display text-2xl font-bold">
            {t("Customer reviews")}
          </h2>
          <p className="mt-2 text-sm text-muted">
            {t("Purchase feedback from delivered orders containing this lot.")}
          </p>
        </div>
        <Link href={lh("/orders")} className="btn-ghost">
          {t("Review a delivered order")}
        </Link>
      </div>
      {summary._count > 0 ? (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <Stars value={summary._avg.rating ?? 0} />
            <span className="text-sm font-semibold">
              {t("{rating} / 5 · {count} reviews", {
                rating: (summary._avg.rating ?? 0).toLocaleString(locale, {
                  maximumFractionDigits: 1,
                  minimumFractionDigits: 1,
                }),
                count: summary._count,
              })}
            </span>
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            {reviews.map((review) => (
              <article key={review.id} className="card space-y-3 p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-semibold">
                    {review.user.name.trim().split(/\s+/)[0] || t("Customer")}
                  </span>
                  <span className="text-xs font-semibold text-signal-dark">
                    {t("Verified purchase")}
                  </span>
                </div>
                <Stars value={review.rating} />
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">
                  {review.body}
                </p>
                <time
                  dateTime={review.createdAt.toISOString()}
                  className="block text-xs text-muted"
                >
                  {review.createdAt.toLocaleDateString(locale === "es" ? "es-MX" : "en-US", {
                    dateStyle: "medium",
                  })}
                </time>
              </article>
            ))}
          </div>
          {summary._count > reviews.length && (
            <p className="text-sm text-muted">
              {t("Showing the latest {count} reviews.", { count: reviews.length })}
            </p>
          )}
        </>
      ) : (
        <p className="card p-6 text-sm text-muted">{t("No customer reviews for this lot yet.")}</p>
      )}
    </section>
  );
}
