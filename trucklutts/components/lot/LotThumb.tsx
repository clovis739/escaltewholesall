/**
 * @file Provides the lot thumb interface used for lot thumb. Parent pages pass in the information
 * to display; this file groups the related presentation and interaction code.
 */

import { lotCover } from "@/lib/lotImages";
import { AppImage } from "@/components/ui/AppImage";

/**
 * Small lot image for cart and order lists.
 */
export function LotThumb({
  lot,
  className = "",
}: {
  lot: { slug: string; title: string; images?: string | null; category?: { slug?: string } | null };
  className?: string;
}) {
  const c = lotCover(lot, 240, 4 / 3);

  return (
    <AppImage
      src={c.src}
      sourceSrc={c.sourceSrc}
      sizes="240px"
      alt={c.alt}
      width={240}
      height={180}
      loading="lazy"
      decoding="async"
      className={`aspect-[4/3] w-full bg-sand object-cover ${className}`}
    />
  );
}
