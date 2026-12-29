/**
 * @file Chooses the review content shown below the homepage questions. Genuine reviews take
 * priority; fictional preview content stays separate from purchase records and retains its
 * disclosure.
 */

import Link from "next/link";
import { db } from "@/lib/db";
import { getGoogleReviews } from "@/lib/google-business";
import { getI18n } from "@/i18n/server";
import type { BusinessSettings } from "@/lib/settings-schema";
import { ReviewCarousel, type CarouselReview } from "./ReviewCarousel";
import { DEMO_REVIEWS } from "@/content/demo-reviews";

/**
 * Loads qualifying customer reviews and chooses the homepage review cards. When no genuine reviews
 * are available, the separate fictional preview content is shown with its explanatory disclosure.
 */
export async function HomeReviews({ business }: { business: BusinessSettings }) {
  const { t, lh, locale } = await getI18n();

  // Ask both genuine review sources at the same time. Purchase reviews qualify only
  // after delivery, so an unfulfilled order cannot appear as a completed experience.
  const [google, purchases] = await Promise.all([
    getGoogleReviews(business.googlePlaceId),
    db.review.findMany({
      where: { rating: { gte: 4 }, order: { status: "DELIVERED" } },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      take: 15,
    }),
  ]);
  // Convert both source formats into the card format understood by the carousel.
  // A first name is enough for the purchase-review attribution on this public page.
  const reviews: CarouselReview[] = [
    ...purchases.map((review) => ({
      author: review.user.name.split(" ")[0],
      rating: review.rating,
      text: review.body,
      source: t("Verified purchase"),
    })),
    ...(google?.reviews ?? [])
      .filter((review) => review.rating >= 4)
      .map((review) => ({
        author: review.author,
        rating: review.rating,
        text: review.text,
        source: "Google",
        url: review.authorUrl ?? google?.mapsUrl,
      })),
  ];
  // Preview records never enter the purchase-review table or contribute to a rating.
  // Genuine feedback replaces the preview as soon as an eligible review is available.
  const demo = reviews.length === 0;
  const displayed = demo
    ? DEMO_REVIEWS.map((review, index) => ({
        avatarIndex: index,
        author: review.author,
        rating: review.rating,
        text: locale === "es" ? review.es : review.text,
        source: "",
      }))
    : reviews;
  // Keep the explanation beside the heading, visible above the moving cards.
  return (
    <section className="container-pp py-12 sm:py-16" aria-labelledby="home-reviews-title">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label">{t(demo ? "Get your Reviews" : "Customer experiences")}</p>
          <h2
            id="home-reviews-title"
            className="text-balance font-display text-2xl font-bold sm:text-3xl"
          >
            {t(demo ? "Customer review" : "What our customers say")}
          </h2>
          <p className="mt-2 text-sm text-muted">
            {t(
              demo
                ? "These  reviews  explains what our customers say."
                : "Selected customer reviews rated 4 stars and above.",
            )}
          </p>
        </div>
        <Link href={lh("/orders")} className="btn-ghost min-h-11">
          {t("Review your purchase")}
        </Link>
      </div>
      <ReviewCarousel reviews={displayed} />
    </section>
  );
}
