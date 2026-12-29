/**
 * @file Shared helpers for product photos. Pages and server operations reuse this module to keep
 * the corresponding behavior in one place.
 */

import overrides from "../content/product-photo-overrides.json";

const approvedPhotos: Record<string, string | null> = overrides;

/**
 * Resolve reviewed replacements and exclude supplier badges, overlays and broken files.
 */
export function cleanProductPhotos(images: string | string[] | null | undefined): string[] {
  const urls = Array.isArray(images) ? images : (images ?? "").split("\n");
  return [
    ...new Set(
      urls
        .map((value) => {
          const url = value.trim();
          return Object.hasOwn(approvedPhotos, url) ? approvedPhotos[url] : url;
        })
        .filter((url): url is string => Boolean(url)),
    ),
  ];
}

/** Reverse the first three usable photos without changing the saved upload order. */
export function storefrontPhotos(images: string | string[] | null | undefined): string[] {
  const photos = cleanProductPhotos(images);
  return [...photos.slice(0, 3).reverse(), ...photos.slice(3)];
}
