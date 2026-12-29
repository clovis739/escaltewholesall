"use client";

/**
 * @file Provides the lot gallery interface used for lot gallery. Parent pages pass in the
 * information to display; this file groups the related presentation and interaction code.
 */

import { TranslatedText } from "@/components/TranslatedText";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { LotImage } from "@/lib/lotImages";
import { AppImage } from "@/components/ui/AppImage";
import { useI18n } from "@/i18n/client";
import { ZoomableProductImage } from "./ZoomableProductImage";

/**
 * Keeps track of the selected product image and provides photo navigation, thumbnails and
 * full-size viewing. The selected image is passed to the shared zoom viewer so all gallery views
 * behave consistently.
 */
export function LotGallery({ images, badge }: { images: LotImage[]; badge?: React.ReactNode }) {
  const { t } = useI18n();
  const [active, setActive] = useState(0);
  const viewer = useRef<HTMLDialogElement>(null);
  const viewerTrigger = useRef<HTMLButtonElement>(null);
  const n = images.length;
  const index = Math.min(active, n - 1);
  const img = images[index];
  if (!img) return null;
  /**
   * Provides the move step used by lot gallery.
   */
  const move = (direction: number) => setActive((index + direction + n) % n);
  return (
    <section
      aria-label={t("Product image gallery")}
      className="space-y-3"
      onKeyDown={(event) => {
        if (n < 2) return;
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
          event.preventDefault();
          move(event.key === "ArrowLeft" ? -1 : 1);
        }
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-lg font-semibold">{t("Product gallery")}</h2>
        <p aria-live="polite" aria-atomic="true" className="text-sm text-muted">
          {t("{current} of {total} images", { current: index + 1, total: n })}
        </p>
      </div>
      <div className="relative w-full overflow-hidden">
        <ZoomableProductImage key={img.src} image={img} eager framed />
        {badge && <div className="absolute left-3 top-3 flex gap-1.5">{badge}</div>}
        {n > 1 && (
          <>
            <button
              type="button"
              aria-label={t("Previous photo")}
              onClick={() => move(-1)}
              className="absolute left-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
            >
              <ChevronLeft aria-hidden className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label={t("Next photo")}
              onClick={() => move(1)}
              className="absolute right-3 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/90 hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
            >
              <ChevronRight aria-hidden className="h-5 w-5" />
            </button>
          </>
        )}
      </div>
      {img.caption && (
        <p aria-live="polite" className="text-sm leading-relaxed text-muted">
          {t(img.caption)}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">
          {t(
            "Hover to zoom and move your pointer to inspect the image. On touch screens, use Zoom in and drag.",
          )}
        </p>
        <button
          ref={viewerTrigger}
          type="button"
          aria-haspopup="dialog"
          onClick={() => viewer.current?.showModal()}
          className="inline-flex min-h-11 items-center text-sm font-semibold text-signal-dark underline underline-offset-4"
        >
          <TranslatedText text={"View full-size image"} />
        </button>
      </div>
      <dialog
        ref={viewer}
        data-lenis-prevent
        onClose={() => viewerTrigger.current?.focus()}
        aria-label={t("Full-size product image")}
        className="fixed inset-0 m-auto w-[calc(100vw-2rem)] max-w-none overflow-y-auto overscroll-contain rounded-2xl bg-white p-0 backdrop:bg-ink/60"
        style={{ maxHeight: "calc(100dvh - 2rem)" }}
      >
        <div className="mb-3 flex justify-end px-4 pt-4">
          <button
            type="button"
            onClick={() => viewer.current?.close()}
            className="btn-ghost min-h-11"
          >
            {t("Close")}
          </button>
        </div>
        <ZoomableProductImage key={`full-${img.src}`} image={img} />
        {img.caption && <p className="px-4 pb-4 pt-3 text-sm text-muted">{t(img.caption)}</p>}
      </dialog>
      {n > 1 && (
        <div className="grid grid-cols-5 gap-2 p-1 sm:grid-cols-8 lg:grid-cols-10">
          {images.map((im, i) => (
            <button
              key={im.src}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`${t("Show photo {n}", { n: i + 1 })}: ${t(im.alt)}`}
              aria-pressed={i === index}
              className={`overflow-hidden rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal ${i === index ? "opacity-100 ring-2 ring-signal ring-offset-2" : "opacity-70 hover:opacity-100"}`}
            >
              <AppImage
                src={im.src}
                sourceSrc={im.sourceSrc}
                sizes="(max-width: 639px) 30vw, 160px"
                alt=""
                width={160}
                height={120}
                loading="lazy"
                decoding="async"
                style={{ objectFit: "cover" }}
                className="aspect-[4/3] w-full bg-sand"
              />
            </button>
          ))}
        </div>
      )}
    </section>
  );
}
