/**
 * @file Provides the hero background interface used for editable pages and articles. Parent pages
 * pass in the information to display; this file groups the related presentation and interaction
 * code.
 */

import { Photo } from "@/components/Photo";
import { resolveImageRef } from "@/lib/imageRef";
import { AppImage } from "@/components/ui/AppImage";

const UNSPLASH = /^https:\/\/images\.unsplash\.com\//;

/**
 * Unsplash serves any width: give the browser a proper srcset so phones don't download the 2000px
 * image.
 */
function unsplashSrc(url: string, w: number) {
  const u = new URL(url);
  u.searchParams.set("w", String(w));
  u.searchParams.set("auto", "format");
  u.searchParams.set("fit", "crop");
  if (!u.searchParams.has("q")) u.searchParams.set("q", "70");
  return u.toString();
}

/**
 * Full-bleed background photo for dark hero sections (home, about). Decorative (alt=""), loaded
 * with high priority. Accepts a stock key, a media-library URL or an https URL (e.g.
 * images.unsplash.com).
 */
export function HeroBackground({ refStr, sizes = "100vw" }: { refStr: string; sizes?: string }) {
  const img = resolveImageRef(refStr);
  if (img.kind === "stock")
    return (
      <Photo
        photo={img.photo}
        width={1600}
        ratio={16 / 9}
        sizes={sizes}
        priority
        alt=""
        className="absolute inset-0 h-full w-full"
      />
    );
  if (img.kind !== "url") return null;
  if (UNSPLASH.test(img.src)) {
    const widths = [640, 1080, 1600, 2200];
    return (
      <AppImage
        layout="intrinsic"
        src={unsplashSrc(img.src, 1600)}
        srcSet={widths.map((w) => `${unsplashSrc(img.src, w)} ${w}w`).join(", ")}
        sizes={sizes}
        alt=""
        width={1600}
        height={900}
        fetchPriority="high"
        decoding="async"
        className="absolute inset-0 h-full w-full bg-ink object-cover"
      />
    );
  }

  return (
    <AppImage
      src={img.src}
      sizes={sizes}
      alt=""
      width={1600}
      height={900}
      loading="eager"
      fetchPriority="high"
      className="absolute inset-0 h-full w-full bg-ink object-cover"
    />
  );
}
