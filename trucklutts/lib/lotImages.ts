/**
 * @file Keeps gallery images attached to the correct product and supplies meaningful image
 * descriptions. Uploaded product images take priority, with category photographs available as a
 * fallback.
 */

// Lot photos: real uploads when the lot has them, otherwise a category stock photo that the UI labels as such.
import { projectImageUrl } from "./project-image-cdn";
import { CATEGORY_POOLS, LOT_TOPICS, PHOTOS, photoSrc, type StockPhoto } from "@/content/photos";
import { cleanProductPhotos, storefrontPhotos } from "./product-photos";
import catalog from "@/data/truckloads/catalog.json";
import { ownerProducts } from "@/data/owner-products";
import { orotexProducts } from "./orotex-catalog";

/** Keep owner-provided gallery captions alongside imported photo metadata, keyed by exact URL. */
const photoDetails = new Map<string, { alt: string; description: string; visual_role: string }>([
  ...orotexProducts.flatMap((product) =>
    product.images.map((image) => [image.url, image] as const),
  ),
  ...catalog.products
    .flatMap((product) => product.images)
    .map((image) => [image.url, image] as const),
  ...ownerProducts.flatMap((product) =>
    product.photos.map(
      (photo) => [photo.url, { ...photo, visual_role: "lot_photo" as const }] as const,
    ),
  ),
]);

export const MAX_LOT_PHOTOS = 10;

export type LotImage = {
  src: string;
  alt: string;
  stock: boolean;
  sourceSrc?: string;
  caption?: string;
  kindLabel?: string;
};

/**
 * Converts or checks images before it is used by lot images. Keeping this step separate makes
 * invalid or differently formatted input easier to handle consistently.
 */
export function parseImages(images?: string | null): string[] {
  return cleanProductPhotos(images);
}

/**
 * Stable number for a lot: the "-<n>" suffix on seeded slugs, otherwise a hash of the slug.
 */
function lotNumber(slug: string) {
  const m = slug.match(/-(\d+)$/);
  if (m) return Number(m[1]);
  let h = 0;
  for (let i = 0; i < slug.length; i++) h = (h * 31 + slug.charCodeAt(i)) >>> 0;
  return h;
}

/**
 * Photos that match the lot's title (falls back to its category), rotated so neighbouring lots
 * differ.
 */
function stockFor(slug: string, title: string, categorySlug?: string): StockPhoto[] {
  const topic = LOT_TOPICS.find((t) => t.keywords.test(title));
  const candidates =
    topic?.photos ??
    (CATEGORY_POOLS[categorySlug ?? ""] ?? CATEGORY_POOLS["general-merchandise"]).map(
      (k) => PHOTOS[k],
    );
  const pool = [...new Map(candidates.map((photo) => [photo.id, photo])).values()];
  const start = lotNumber(slug) % pool.length;
  return [...pool.slice(start), ...pool.slice(0, start)];
}

type LotLike = {
  slug: string;
  title: string;
  images?: string | null;
  category?: { slug?: string } | null;
};

const MAX_ALT = 125;

/**
 * "<title> — photo 2 of 5", with the title shortened (on a word boundary) so the whole alt stays
 * within 125 chars.
 */
function uploadAlt(title: string, i: number, n: number) {
  const suffix = ` — photo ${i + 1} of ${n}`;
  const room = MAX_ALT - suffix.length;
  let t = title.trim().replace(/\s+/g, " ");
  if (t.length > room) {
    t = t.slice(0, room - 1);
    const sp = t.lastIndexOf(" ");
    if (sp > room / 2) t = t.slice(0, sp);
    t = t.replace(/[\s,;:—-]+$/, "") + "…";
  }
  return t + suffix;
}

/**
 * All photos for a lot's gallery. Stock photos are cropped by the CDN to `ratio` (width / height).
 */
export function storefrontGallery(lot: LotLike, width = 1200, ratio = 16 / 10): LotImage[] {
  const real = storefrontPhotos(lot.images);
  if (real.length)
    return real.map((src, i) => {
      const image = photoDetails.get(src);
      const labels = {
        lot_photo: "Product photo",
        product_example: "Product example",
        illustrative_collage: "Illustration",
        brand_graphic: "Brand illustration",
        lifestyle: "Lifestyle example",
      };
      return {
        src: projectImageUrl(src),
        sourceSrc: src,
        alt: image?.alt ?? uploadAlt(lot.title, i, real.length),
        caption: image?.description,
        kindLabel: image ? labels[image.visual_role as keyof typeof labels] : undefined,
        stock: false,
      };
    });
  return stockFor(lot.slug, lot.title, lot.category?.slug).map((ph) => ({
    src: projectImageUrl(photoSrc(ph, width, ratio)),
    sourceSrc: ph.src,
    alt: ph.alt,
    stock: true,
  }));
}

/**
 * Cover photo for cards, cart and checkout thumbnails.
 */
export function lotCover(lot: LotLike, width = 640, ratio = 16 / 10): LotImage {
  return storefrontGallery(lot, width, ratio)[0];
}
