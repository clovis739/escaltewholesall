/**
 * @file Shared helpers for catalog seo. Pages and server operations reuse this module to keep the
 * corresponding behavior in one place.
 */

import type { Product } from "@/data/truckloads/types";
import { catalog } from "@/data/truckloads";
import { catalogPurchasePrice } from "@/lib/catalog-purchase";

/**
 * Describe visible program facts; never manufacture prices, ratings or freight terms.
 */
export function catalogProductJsonLd(
  product: Product,
  base: string,
  t: (value: string) => string = (value) => value,
  locale: "en" | "es" = "en",
) {
  const url = `${base}${locale === "es" ? "/es" : ""}/lots/${product.slug}`;
  const properties = [
    [
      "Shipping origin",
      product.shipping.source_origin ?? product.shipping.origin_states.join(" / "),
    ],
    ["Condition", product.condition.source_text],
    ["Program", product.program],
    ["Pallet height", product.pallet_height],
    ["Supplier availability", product.availability_label],
    ["Pallet count", product.quantities.source_pallet_count],
    ["Published piece count", product.quantities.source_piece_count],
  ].filter((entry): entry is [string, string] => Boolean(entry[1]));
  // Only the fixed full-order USD price the cart charges, and only on English pages: Spanish pages
  // lead with estimated MXN amounts, which must not be read as the offer price.
  const priceMinor = locale === "en" ? catalogPurchasePrice(product, catalog.offers) : null;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#product`,
    url,
    name: t(product.name),
    description: t(product.description),
    sku: `NS-${product.id.toUpperCase()}`,
    inLanguage: locale === "es" ? "es-MX" : "en-US",
    image: product.images.map((image) => `${base}${image.url}`),
    category: catalog.categories
      .filter((category) => product.category_ids.includes(category.id))
      .map((category) => t(category.name))
      .join(", "),
    additionalProperty: properties.map(([name, value]) => ({
      "@type": "PropertyValue",
      name: t(name),
      value: t(value),
    })),
    // Converted MXN amounts are estimates, not binding offers payable online.
    ...(priceMinor
      ? {
          offers: {
            "@type": "Offer",
            url,
            priceCurrency: "USD",
            price: (priceMinor / 100).toFixed(2),
            availability:
              product.availability.status === "reported_in_stock"
                ? "https://schema.org/InStock"
                : "https://schema.org/LimitedAvailability",
          },
        }
      : {}),
    subjectOf: {
      "@type": "WebPage",
      url: /^https?:\/\//.test(product.canonical_url)
        ? product.canonical_url
        : `${base}${product.canonical_url}`,
      name: "Supplier program information",
    },
  };
}
