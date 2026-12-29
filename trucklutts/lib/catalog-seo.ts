import { lotGuide } from "./lot-copy";
import { getProductById } from "@/data/truckloads";
import type { Lot } from "@prisma/client";
import { SEO_ORIGIN } from "@/content/page-seo";
import { storefrontPhotos } from "./product-photos";
import { LOT_SIZES, purchasePrice } from "./format";

type Listing = Pick<
  Lot,
  | "description"
  | "catalogProductId"
  | "title"
  | "slug"
  | "sku"
  | "images"
  | "status"
  | "available"
  | "priceCents"
  | "quoteOnly"
  | "shipsFrom"
  | "sourceCondition"
  | "lotSize"
>;
const usd = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

export function listingSeo(lot: Listing) {
  const origin = lot.shipsFrom?.trim();
  const place = origin && !/confirm|unknown|not specified|^n\/a$/i.test(origin) ? origin : "";
  const size = LOT_SIZES[lot.lotSize]?.label;
  const name = lot.title.replace(/(['\u2019])S\b/g, "$1s").trim();
  const label =
    size && name.length < 36 && !/pallet|truckload|case ?pack|container|\blot\b/i.test(name)
      ? name + " - " + size
      : name;
  const title = place && label.length + place.length <= 59 ? label + " - " + place : label;
  const price = purchasePrice(lot);
  const guide = lotGuide(
    lot.catalogProductId ? getProductById(lot.catalogProductId) : null,
    lot.description,
  );
  const details = [
    label.replace(/[. ]+$/, "") + ".",
    lot.available === 0 || lot.status === "SOLD_OUT"
      ? "Sold out."
      : price
        ? usd.format(price / 100) + " per lot."
        : "",
    guide?.photo.split(/(?<=\.) /)[0] ?? "",
    guide?.intro ?? "",
    place ? "Ships from " + place + "." : "",
    lot.sourceCondition && !/confirm|not specified/i.test(lot.sourceCondition)
      ? "Condition: " + lot.sourceCondition.replace(/[. ]+$/, "") + "."
      : "",
    guide
      ? "View " + guide.topic + " in detail."
      : "Review photos and lot details at Escalate Wholesale.",
  ];
  let description = details[0];
  for (const part of details.slice(1)) {
    if (part && description.length + part.length < 155) description += " " + part;
  }
  return {
    title,
    description,
    images: storefrontPhotos(lot.images)
      .filter((src) => /^(?:https:\/\/|\/(?!\/))/.test(src))
      .map((src) => new URL(src, SEO_ORIGIN).href),
  };
}

// Use the same editable lot as the cart, including manually added inventory.
export function catalogProductJsonLd(
  lot: Listing & { category: { name: string } },
  fullDescription?: string,
) {
  const url = SEO_ORIGIN + "/lots/" + lot.slug;
  const { description, images } = listingSeo(lot);
  const priced =
    !lot.quoteOnly && lot.priceCents > 0 && ["ACTIVE", "SOLD_OUT"].includes(lot.status);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": url + "#product",
    url,
    mainEntityOfPage: url,
    name: lot.title,
    description: fullDescription ?? description,
    sku: lot.sku,
    category: lot.category.name,
    image: images.length ? images : undefined,
    offers: priced
      ? {
          "@type": "Offer",
          url,
          priceCurrency: "USD",
          price: (lot.priceCents / 100).toFixed(2),
          availability:
            lot.status === "ACTIVE" && lot.available > 0
              ? "https://schema.org/InStock"
              : "https://schema.org/OutOfStock",
          seller: { "@id": SEO_ORIGIN + "/#organization" },
        }
      : undefined,
  };
}
