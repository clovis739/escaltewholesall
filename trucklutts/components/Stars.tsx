/**
 * @file Provides the stars interface used for stars. Parent pages pass in the information to
 * display; this file groups the related presentation and interaction code.
 */

import { Star } from "lucide-react";

/**
 * Draws the five-star rating display and provides a spoken rating for screen readers. Filled and
 * empty stars communicate the numeric value without relying on color alone.
 */
export function Stars({
  value,
  className = "",
  size = "h-3.5 w-3.5",
}: {
  value: number;
  className?: string;
  size?: string;
}) {
  const full = Math.round(value);
  return (
    <span
      className={`inline-flex items-center gap-0.5 ${className}`}
      role="img"
      aria-label={`${value.toFixed(1)} out of 5 stars`}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          aria-hidden
          className={`${size} ${i <= full ? "fill-yellow-400 text-yellow-500" : "fill-line text-line"}`}
        />
      ))}
    </span>
  );
}
