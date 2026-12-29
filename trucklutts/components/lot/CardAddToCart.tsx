"use client";

/**
 * @file The two buying buttons on product cards: "Add to cart" adds the lot and stays on the page;
 * "Buy now" goes straight to checkout for that lot alone, leaving the rest of the cart untouched.
 */

import { useActionState, useEffect, useState } from "react";
import Link from "next/link";
import { Check, Loader2, ShoppingCart, Zap } from "lucide-react";
import { useFormStatus } from "react-dom";
import { quickAddToCart, type QuickAddState } from "@/app/actions/cart";
import { useI18n } from "@/i18n/client";
import { CATALOG_PREVIEW } from "@/lib/catalog-preview";

/**
 * Builds the button part of the card add to cart interface. The caller supplies its current data
 * and options; this function returns the content and controls displayed for that section.
 */
function Button({ added, title }: { added: boolean; title: string }) {
  const { pending } = useFormStatus();
  const { t } = useI18n();
  return (
    <button
      type="submit"
      disabled={pending}
      aria-label={
        added ? t("Added {title} to cart", { title }) : t("Add {title} to cart", { title })
      }
      className={`inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border px-2 text-[13px] font-semibold transition-colors disabled:cursor-wait ${
        added
          ? "border-moss bg-moss text-white"
          : "border-ink/15 bg-white text-ink hover:border-ink/30 hover:bg-sand"
      }`}
    >
      {pending ? (
        <>
          <Loader2 aria-hidden className="h-4 w-4 animate-spin" /> {t("Adding…")}
        </>
      ) : added ? (
        <>
          <Check aria-hidden className="h-4 w-4" /> {t("Added")}
        </>
      ) : (
        <>
          <ShoppingCart aria-hidden className="h-4 w-4" /> {t("Add to cart")}
        </>
      )}
    </button>
  );
}

/**
 * Product card buttons side by side (stacked on very narrow cards): Add to cart adds one lot
 * without leaving the page and then offers a link to the cart; Buy now opens checkout for this lot
 * only, leaving the cart as it is.
 */
export function CardAddToCart({ lotId, title }: { lotId: string; title: string }) {
  const [state, action] = useActionState<QuickAddState, FormData>(quickAddToCart, undefined);
  const [expired, setExpired] = useState<QuickAddState>(undefined);
  const added = !!state?.ok && state !== expired;
  const { t: tr, lh } = useI18n();
  useEffect(() => {
    if (!state?.ok) return;
    const t = window.setTimeout(() => setExpired(state), 2500);
    return () => window.clearTimeout(t);
  }, [state]);
  if (CATALOG_PREVIEW)
    return (
      <Link href={lh("/preview")} className="btn-ghost w-full">
        {tr("Checkout unavailable in preview")}
      </Link>
    );
  return (
    <div className="space-y-1.5 @container">
      <div className="grid gap-2 @[13rem]:grid-cols-2">
        <form action={action}>
          <input type="hidden" name="lotId" value={lotId} />
          <Button added={added} title={title} />
        </form>
        {/* Checkout for this lot alone; the cart is not changed (see parseBuyNow in lib/cart.ts). */}
        <a
          href={`${lh("/checkout")}?buy=${encodeURIComponent(lotId)}`}
          rel="nofollow"
          aria-label={tr("Buy {title} now", { title })}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-signal px-2 text-[13px] font-semibold text-white transition-colors hover:bg-signal-dark"
        >
          <Zap aria-hidden className="h-4 w-4" /> {tr("Buy now")}
        </a>
      </div>
      <p aria-live="polite" className="text-center text-xs empty:hidden">
        {state?.error ? (
          <span className="font-medium text-rust">{state.error}</span>
        ) : added ? (
          <Link href={lh("/cart")} className="font-semibold text-signal-dark hover:underline">
            {tr("View cart")}
          </Link>
        ) : null}
      </p>
    </div>
  );
}
