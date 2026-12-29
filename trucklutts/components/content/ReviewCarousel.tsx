"use client";

/**
 * @file Shows review cards in a continuously moving row. Visibility controls pause work off
 * screen; the shared stylesheet handles hover, keyboard-focus and reduced-motion behavior.
 */

import { useEffect, useRef, useState } from "react";
import { Quote } from "lucide-react";
import { Stars } from "@/components/Stars";
import { useT } from "@/i18n/client";

export type CarouselReview = {
  author: string;
  rating: number;
  text: string;
  source: string;
  url?: string;
  avatarIndex?: number;
};
/**
 * Builds the scrolling review row and observes whether it is on screen. The repeated copy creates
 * a seamless loop; it is hidden from assistive technology to avoid reading the same review twice.
 */
export function ReviewCarousel({ reviews }: { reviews: CarouselReview[] }) {
  const t = useT();
  const [visible, setVisible] = useState(false);
  const host = useRef<HTMLDivElement>(null);

  // Pause animation work while the row is off screen. Disconnect the observer when
  // leaving the page so it cannot keep notifying an unused component.
  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting));
    if (host.current) observer.observe(host.current);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={host} className="review-carousel mt-6">
      <div
        className="review-window overflow-x-auto"
        tabIndex={0}
        aria-label={t("Customer review carousel")}
        data-lenis-prevent
      >
        <div
          className="review-track flex w-max"
          style={{ animationPlayState: !visible || reviews.length < 2 ? "paused" : "running" }}
        >
          {/* The second row makes the visual loop seamless. It is hidden from screen
              readers and does not duplicate the original row's external links. */}
          {(reviews.length > 1 ? [0, 1] : [0]).map((copy) => (
            <ul
              key={copy}
              aria-hidden={copy === 1 ? true : undefined}
              className={`flex shrink-0 gap-4 pr-4 ${copy ? "review-copy" : ""}`}
            >
              {reviews.map((review, index) => (
                <li key={index} className="card flex w-72 shrink-0 flex-col p-6 sm:w-80">
                  <div className="mb-4 flex items-center justify-between">
                    {/* The portrait sheet has three columns and two rows. The index
                        selects one face without requiring six separate downloads. */}
                    {review.avatarIndex !== undefined && (
                      <span
                        role="img"
                        aria-label={t("AI-generated fictional portrait")}
                        className="block h-14 w-14 shrink-0 rounded-full border border-line bg-sand"
                        style={{
                          backgroundImage: "url(/images/reviews/fictional-portraits-v2.webp)",
                          backgroundSize: "300% 200%",
                          backgroundPosition: `${(review.avatarIndex % 3) * 50}% ${Math.floor(review.avatarIndex / 3) * 100}%`,
                        }}
                      />
                    )}
                    <Quote aria-hidden className="h-6 w-6 text-signal" />
                  </div>
                  <Stars value={review.rating} />
                  <blockquote className="mt-4 text-sm leading-relaxed">{review.text}</blockquote>
                  <div className="mt-auto pt-5">
                    <p className="font-semibold">{review.author}</p>
                    {review.url && copy === 0 ? (
                      <a
                        href={review.url}
                        target="_blank"
                        rel="noopener nofollow"
                        className="mt-1 inline-block text-xs text-muted underline"
                      >
                        {review.source}
                      </a>
                    ) : review.source ? (
                      <p className="mt-1 text-xs text-muted">{review.source}</p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </div>
  );
}
