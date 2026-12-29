/**
 * @file Provides the favorite button interface used for favorite button. Parent pages pass in the
 * information to display; this file groups the related presentation and interaction code.
 */

import { toggleFavorite } from "@/app/actions/social";
import { Heart } from "lucide-react";
import { getSession } from "@/lib/auth";
import { guestFavorites } from "@/lib/guest-cart";
import { getT } from "@/i18n/server";
import { CATALOG_PREVIEW } from "@/lib/catalog-preview";

/**
 * Builds the favorite button part of the favorite button interface. The caller supplies its
 * current data and options; this function returns the content and controls displayed for that
 * section.
 */
export async function FavoriteButton({
  lotId,
  saved,
  back,
  compact = false,
}: {
  lotId: string;
  saved: boolean;
  back: string;
  compact?: boolean;
}) {
  const t = await getT();
  if (!(await getSession())) saved = (await guestFavorites()).has(lotId);
  if (CATALOG_PREVIEW)
    return compact ? null : (
      <button disabled className="btn-ghost">
        {t("Saved lots unavailable in preview")}
      </button>
    );
  return (
    <form action={toggleFavorite}>
      <input type="hidden" name="lotId" value={lotId} />
      <input type="hidden" name="back" value={back} />
      <button
        aria-label={t(saved ? "Saved to favourites" : "Save to favourites")}
        className={
          compact
            ? "grid size-10 place-items-center rounded-full bg-white text-ink shadow-sm hover:text-signal aria-pressed:text-signal"
            : saved
              ? "btn-primary"
              : "btn-ghost"
        }
        aria-pressed={saved}
      >
        <Heart aria-hidden className="size-5" fill={saved ? "currentColor" : "none"} />
        {!compact && t(saved ? "Saved to favourites" : "Save to favourites")}
      </button>
    </form>
  );
}
