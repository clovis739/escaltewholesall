"use client";

/**
 * The shared image renderer for public pages and administration. It owns responsive URLs,
 * translated alt text, loading priority and photo corrections. Callers choose the layout:
 * natural for full-width detail photos, fill for cards, or intrinsic for icons and previews.
 */
import type { ComponentPropsWithRef } from "react";
import { useT } from "@/i18n/client";
import { cn } from "@/lib/cn";
import { displayImage, imageSrcSet } from "@/lib/mediaUrls";
import { photoLightingStyle } from "@/lib/photo-lighting";

export type AppImageProps = ComponentPropsWithRef<"img"> & {
  sourceSrc?: string;
  layout?: "fill" | "natural" | "intrinsic";
  fit?: "cover" | "contain";
};

/** Render an image without adding borders, padding, labels or a second sizing implementation. */
export function AppImage({
  className,
  src,
  sourceSrc,
  style,
  sizes,
  srcSet,
  layout = "fill",
  fit = "cover",
  ...props
}: AppImageProps) {
  const t = useT();
  const width = Number(props.width) || 800;
  const url = typeof src === "string" ? src : undefined;
  const candidates = srcSet ?? (url ? imageSrcSet(url, width * 2) : undefined);

  return (
    // Native images support local files, upload previews, SVGs and the configured image CDNs.
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...props}
      data-app-image=""
      alt={props.alt ? t(props.alt) : ""}
      src={url ? displayImage(url, width) : src}
      srcSet={candidates}
      sizes={
        candidates
          ? (sizes ?? (width <= 200 ? `${width}px` : `(max-width: 640px) 100vw, ${width}px`))
          : sizes
      }
      loading={props.loading ?? (props.fetchPriority === "high" ? "eager" : "lazy")}
      decoding={props.decoding ?? "async"}
      style={photoLightingStyle(sourceSrc ?? url, style)}
      className={cn(
        "block",
        layout === "fill" && "h-full w-full",
        layout === "natural" && "h-auto w-full",
        layout === "intrinsic" && "max-w-full",
        fit === "cover" ? "object-cover" : "object-contain",
        className,
      )}
    />
  );
}
