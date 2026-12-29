/**
 * Builds the USD inventory feed. Only purchasable lots with assigned product photos are
 * exported. Configure freight and tax in Merchant Center; no rates or discounts are invented.
 */
import type { Lot } from "@prisma/client";
import { purchasePrice, CONDITIONS, LOT_SIZES } from "./format";
import { cleanProductPhotos } from "./product-photos";
import { projectImageUrl } from "./project-image-cdn";

type MerchantLot = Pick<
  Lot,
  | "sku"
  | "slug"
  | "title"
  | "description"
  | "images"
  | "status"
  | "available"
  | "priceCents"
  | "quoteOnly"
  | "condition"
  | "sourceCondition"
  | "lotSize"
> & { category?: { name: string } | null; subcategory?: { name: string } | null };

/** Escape database text before placing it inside an XML element. */
export const xml = (value: string) =>
  value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/** Remove presentation markup while keeping the product's own wording. */
function plain(value: string, limit: number) {
  return value
    .replace(/<[^>]+>/g, " ")
    .replace(/[*_#>`]+/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, limit);
}

/** Accept assigned product uploads and HTTPS photos, excluding category fallback images. */
function photoUrl(value: string, base: string): string | null {
  try {
    const mapped = projectImageUrl(value);
    const url = new URL(mapped, base);
    if (mapped.startsWith("/") && !mapped.startsWith("//")) {
      return url.pathname.startsWith("/images/products/") ||
        url.pathname.startsWith("/uploads/") ||
        url.pathname.startsWith("/media/lots/") ||
        url.pathname.startsWith("/media/lib/")
        ? url.href
        : null;
    }
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

/** Return RSS XML plus omission reasons for operators and verification tools. */
export function buildMerchantFeed(
  lots: MerchantLot[],
  siteUrl: string,
  storeName = "Escalate Wholesale",
) {
  const base = new URL(siteUrl).origin;
  const items: string[] = [];
  const omitted: { sku: string; reason: string }[] = [];
  for (const lot of lots) {
    const price = purchasePrice(lot);
    const photos = [
      ...new Set(
        cleanProductPhotos(lot.images)
          .map((p) => photoUrl(p, base))
          .filter((p): p is string => !!p),
      ),
    ];
    const title = plain(lot.title, 150),
      description = plain(lot.description, 5000);
    if (
      price === null ||
      lot.available <= 0 ||
      !lot.sku ||
      !title ||
      !description ||
      !photos.length
    ) {
      omitted.push({
        sku: lot.sku,
        reason:
          price === null
            ? "not_purchasable"
            : lot.available <= 0
              ? "out_of_stock"
              : !photos.length
                ? "missing_product_photo"
                : "incomplete_product_data",
      });
      continue;
    }
    const fields: [string, string][] = [
      ["id", lot.sku],
      ["title", title],
      ["description", description],
      ["link", `${base}/lots/${encodeURIComponent(lot.slug)}`],
      ["image_link", photos[0]],
      ["availability", "in_stock"],
      ["price", `${(price / 100).toFixed(2)} USD`],
      ["condition", lot.condition === "NEW" || lot.condition === "SHELF_PULL" ? "new" : "used"],
      ["identifier_exists", "no"],
      ["product_type", [lot.category?.name, lot.subcategory?.name].filter(Boolean).join(" > ")],
      ["shipping_label", lot.lotSize.toLowerCase()],
      ["custom_label_0", LOT_SIZES[lot.lotSize]?.label ?? lot.lotSize],
      [
        "custom_label_1",
        (lot.sourceCondition || CONDITIONS[lot.condition]?.label || lot.condition).slice(0, 100),
      ],
      ...photos.slice(1, 11).map((p): [string, string] => ["additional_image_link", p]),
    ];
    items.push(
      `<item>${fields
        .filter(([, value]) => value)
        .map(([key, value]) => `<g:${key}>${xml(value)}</g:${key}>`)
        .join("")}</item>`,
    );
  }
  const body = `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:g="http://base.google.com/ns/1.0"><channel><title>${xml(storeName)} inventory</title><link>${xml(base)}</link><description>Current wholesale lots with published USD prices.</description>${items.join("\n")}</channel></rss>`;
  return { body, listed: items.length, skipped: omitted.length, omitted };
}
