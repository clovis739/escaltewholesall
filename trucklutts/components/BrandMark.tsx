/**
 * @file Provides the brand mark interface used for brand mark. Parent pages pass in the
 * information to display; this file groups the related presentation and interaction code.
 */

import art from "@/content/brand-art.json";

/** Stepped E with a rising arrow. */
export function BrandMark({
  className = "h-10 w-10",
  inverse = false,
}: {
  className?: string;
  inverse?: boolean;
}) {
  return (
    <svg viewBox={art.viewBox} className={className} fill="none" aria-hidden="true">
      <rect width="80" height="80" rx="20" fill={inverse ? "#ffffff" : "#041f4b"} />
      <path d={art.steps} fill={inverse ? "#004a80" : "#ffffff"} />
      <path d={art.arrow} fill="#0ea5e9" />
    </svg>
  );
}
