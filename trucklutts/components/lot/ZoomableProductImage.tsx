"use client";

/**
 * @file Provides a close-up view of product photography. Mouse position moves the zoomed area;
 * touch and keyboard controls provide an alternative to hovering.
 */

import { useRef, useState } from "react";
import { ZoomIn, ZoomOut } from "lucide-react";
import { useI18n } from "@/i18n/client";
import { AppImage } from "@/components/ui/AppImage";
import type { LotImage } from "@/lib/lotImages";

/**
 * Native image viewport: mouse hover follows the cursor; touch/keyboard can lock zoom.
 */
export function ZoomableProductImage({
  image,
  eager = false,
  framed = false,
}: {
  image: LotImage;
  eager?: boolean;
  /**
   * Show the photo inside a fixed-height frame (letterboxed, never cropped) instead of at its
   * natural height. Product pages use this so tall or huge photos stay presentable.
   */
  framed?: boolean;
}) {
  const { t } = useI18n();
  const photo = useRef<HTMLDivElement>(null);
  const [locked, setLocked] = useState(false);
  /**
   * Provides the scale step used by zoomable product image.
   */
  const scale = (enabled: boolean) => {
    if (photo.current) photo.current.style.transform = enabled ? "scale(2.5)" : "scale(1)";
  };
  return (
    <div className="relative w-full">
      <div
        data-product-zoom
        tabIndex={0}
        aria-label={t("Image zoom viewer")}
        className={`relative w-full cursor-zoom-in overflow-hidden focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal ${framed ? "aspect-[4/3] max-h-[min(70vh,600px)] rounded-2xl bg-sand sm:aspect-[16/10]" : ""}`}
        style={{ touchAction: locked ? "none" : "pan-y" }}
        onPointerEnter={(event) => {
          if (event.pointerType === "mouse") scale(true);
        }}
        onPointerLeave={() => {
          if (!locked) scale(false);
        }}
        onPointerMove={(event) => {
          if (event.pointerType !== "mouse" && !locked) return;
          const rect = event.currentTarget.getBoundingClientRect();
          if (photo.current)
            photo.current.style.transformOrigin = `${Math.max(0, Math.min(100, ((event.clientX - rect.left) / rect.width) * 100))}% ${Math.max(0, Math.min(100, ((event.clientY - rect.top) / rect.height) * 100))}%`;
        }}
        onKeyDown={(event) => {
          if (event.target !== event.currentTarget) return;
          const image = photo.current;
          if (!image) return;
          if (event.key === "Enter" || event.key === " ") {
            event.preventDefault();
            scale(!locked);
            setLocked(!locked);
          } else if (event.key === "Escape") {
            scale(false);
            setLocked(false);
          } else if (
            locked &&
            ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)
          ) {
            event.preventDefault();
            event.stopPropagation();
            const [x, y] = (image.dataset.position ?? "50,50").split(",").map(Number);
            const nextX = Math.max(
              0,
              Math.min(
                100,
                x + (event.key === "ArrowRight" ? 10 : event.key === "ArrowLeft" ? -10 : 0),
              ),
            );
            const nextY = Math.max(
              0,
              Math.min(
                100,
                y + (event.key === "ArrowDown" ? 10 : event.key === "ArrowUp" ? -10 : 0),
              ),
            );
            image.dataset.position = `${nextX},${nextY}`;
            image.style.transformOrigin = `${nextX}% ${nextY}%`;
          }
        }}
      >
        <div
          ref={photo}
          className={framed ? "h-full w-full" : "w-full"}
          style={{ transformOrigin: "50% 50%", willChange: "transform" }}
        >
          {/* Natural: keep proportions at full width. Framed: fit inside the frame, no cropping. */}
          <AppImage
            layout={framed ? "fill" : "natural"}
            fit={framed ? "contain" : "cover"}
            src={image.src}
            sourceSrc={image.sourceSrc}
            alt={image.alt}
            width={framed ? 1200 : 2000}
            height={framed ? 750 : 1125}
            sizes={framed ? "(max-width: 1280px) 100vw, 1200px" : "100vw"}
            loading={eager ? "eager" : "lazy"}
            fetchPriority={eager ? "high" : undefined}
          />
        </div>
      </div>
      <button
        type="button"
        aria-pressed={locked}
        onClick={() => {
          scale(!locked);
          setLocked(!locked);
        }}
        className="absolute bottom-3 right-3 inline-flex min-h-11 items-center gap-2 rounded-full bg-white px-4 py-2 text-sm font-semibold shadow focus-visible:outline-2 focus-visible:outline-signal"
      >
        {locked ? (
          <ZoomOut aria-hidden className="h-4 w-4" />
        ) : (
          <ZoomIn aria-hidden className="h-4 w-4" />
        )}
        {t(locked ? "Zoom out" : "Zoom in")}
      </button>
    </div>
  );
}
