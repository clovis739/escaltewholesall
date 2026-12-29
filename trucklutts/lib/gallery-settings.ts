/**
 * @file Applies image descriptions saved by an administrator to the product gallery. The image
 * itself stays attached to its original URL; only the editable alt text and caption are replaced.
 */

import "server-only";
import { db } from "./db";
import { storefrontGallery, type LotImage } from "./lotImages";

/**
 * Loads the product's gallery and merges any image descriptions saved by an administrator.
 * Overrides are matched by the original image URL, keeping each caption attached to the correct
 * photo even when the gallery order changes.
 *
 * If the saved description JSON cannot be read, the source catalogue descriptions remain
 * available.
 */
export async function editableLotImages(
  lot: Parameters<typeof storefrontGallery>[0] & { id: string },
): Promise<LotImage[]> {
  const images = storefrontGallery(lot);
  const row = await db.siteSetting.findUnique({ where: { key: `gallery.${lot.id}` } });
  let saved: Record<string, { alt?: string; caption?: string }> = {};
  try {
    saved = row ? JSON.parse(row.value) : {};
  } catch {
    /* use catalogue descriptions */
  }
  return images.map((image) => ({ ...image, ...saved[image.sourceSrc ?? image.src] }));
}
