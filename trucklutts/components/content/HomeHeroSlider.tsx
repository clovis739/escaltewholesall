"use client";

/**
 * @file Provides the home hero slider interface used for editable pages and articles. Parent pages
 * pass in the information to display; this file groups the related presentation and interaction
 * code.
 */

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { AppImage } from "@/components/ui/AppImage";
import { useI18n } from "@/i18n/client";

/**
 * Builds the home hero slider part of the editable pages and articles interface. The caller
 * supplies its current data and options; this function returns the content and controls displayed
 * for that section.
 */
export function HomeHeroSlider({ images }: { images: { src: string; alt: string }[] }) {
  const { t } = useI18n();
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);
  const host = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (paused || interacting || images.length < 2) return;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    let timer: ReturnType<typeof setInterval> | undefined;
    let visible = false;
    /**
     * Provides the sync step used by editable pages and articles.
     */
    const sync = () => {
      clearInterval(timer);
      if (visible && !motion.matches && !document.hidden)
        timer = setInterval(() => setActive((index) => (index + 1) % images.length), 5500);
    };
    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      sync();
    });
    if (host.current) observer.observe(host.current);
    document.addEventListener("visibilitychange", sync);
    motion.addEventListener("change", sync);
    return () => {
      clearInterval(timer);
      observer.disconnect();
      document.removeEventListener("visibilitychange", sync);
      motion.removeEventListener("change", sync);
    };
  }, [paused, interacting, images.length]);
  /**
   * Provides the move step used by editable pages and articles.
   */
  const move = (direction: number) =>
    setActive((index) => (index + direction + images.length) % images.length);
  return (
    <div
      ref={host}
      role="region"
      aria-roledescription="carousel"
      aria-label={t("Featured inventory photos")}
      className="relative min-w-0 overflow-hidden rounded-2xl bg-white/10"
      onMouseEnter={() => setInteracting(true)}
      onMouseLeave={() => setInteracting(false)}
      onFocusCapture={() => setInteracting(true)}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setInteracting(false);
      }}
    >
      <div className="relative aspect-[4/3] overflow-hidden">
        {images.map((image, index) => (
          <div
            key={image.src}
            aria-hidden={active !== index}
            className={`absolute inset-0 transition-opacity duration-700 motion-reduce:transition-none ${active === index ? "opacity-100" : "pointer-events-none opacity-0"}`}
          >
            <AppImage
              src={image.src}
              alt={image.alt}
              width={1000}
              height={750}
              loading={index === 0 ? "eager" : "lazy"}
              fetchPriority={index === 0 ? "high" : undefined}
              sizes="(max-width: 1023px) 100vw, 45vw"
              className="h-full w-full object-cover"
            />
          </div>
        ))}
      </div>
      {images.length > 1 && (
        <div className="flex items-center justify-between gap-2 bg-ink px-3 py-2">
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => move(-1)}
              aria-label={t("Previous photo")}
              className="grid h-11 w-11 place-items-center rounded-full hover:bg-white/10"
            >
              <ChevronLeft aria-hidden className="h-5 w-5" />
            </button>
            <p
              className="min-w-12 text-center text-xs tabular-nums"
              aria-live={paused || interacting ? "polite" : "off"}
            >
              {active + 1} / {images.length}
            </p>
            <button
              type="button"
              onClick={() => move(1)}
              aria-label={t("Next photo")}
              className="grid h-11 w-11 place-items-center rounded-full hover:bg-white/10"
            >
              <ChevronRight aria-hidden className="h-5 w-5" />
            </button>
          </div>
          <button
            type="button"
            aria-label={t(paused ? "Play slideshow" : "Pause slideshow")}
            onClick={() => setPaused((value) => !value)}
            className="grid h-11 w-11 place-items-center rounded-full hover:bg-white/10"
          >
            {paused ? (
              <Play aria-hidden className="h-4 w-4" />
            ) : (
              <Pause aria-hidden className="h-4 w-4" />
            )}
          </button>
        </div>
      )}
    </div>
  );
}
