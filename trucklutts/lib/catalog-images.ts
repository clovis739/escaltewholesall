/**
 * @file Shared helpers for catalog images. Pages and server operations reuse this module to keep
 * the corresponding behavior in one place.
 */

import type { Product } from "../data/truckloads/types";

/**
 * Complete source gallery, with a product photo first and repeated bytes shown once.
 */
export function catalogGalleryImages(product: Product) {
  const seen = new Set<string>();
  return [...product.images]
    .sort(
      (a, b) =>
        Number(b.usage_status === "approved_sample") -
          Number(a.usage_status === "approved_sample") ||
        Number(b.visual_role === "lot_photo") - Number(a.visual_role === "lot_photo") ||
        a.gallery_order - b.gallery_order,
    )
    .filter((image) => {
      if (seen.has(image.sha256)) return false;
      seen.add(image.sha256);
      return true;
    });
}
