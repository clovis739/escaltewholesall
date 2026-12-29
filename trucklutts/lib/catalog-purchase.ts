/**
 * @file Shared helpers for catalog purchase. Pages and server operations reuse this module to keep
 * the corresponding behavior in one place.
 */

import type { Product, Offer } from "@/data/truckloads/types";
import pricing from "@/data/truckloads/storefront-pricing.json";

/**
 * Convert a current listed amount to the full minimum-order price used by the cart.
 */
export function catalogPurchasePrice(product: Product, offers: Offer[]): number | null {
  if (product.pallet_pricing) return product.pallet_pricing.pallet_price_cents;
  // Store prices are separate from supplier observations. Seeding or syncing must retain
  // the owner's saved prices rather than restoring the original imported amounts.
  const override = (pricing.product_prices_minor as Record<string, number>)[product.id];
  if (override !== undefined) return override > 0 ? override : null;
  return sourceCatalogPurchasePrice(product, offers);
}

/** Calculate the supplier's original full minimum-order total without store price overrides. */
export function sourceCatalogPurchasePrice(product: Product, offers: Offer[]): number | null {
  const offer = offers.find((offer) => offer.id === product.primary_offer_id);
  if (!offer || offer.kind !== "listed" || !offer.amount_minor || offer.basis === "unknown")
    return null;
  if (
    product.supplier_id === "smartsource" &&
    ["item", "pair", "pallet"].includes(offer.basis) &&
    !product.quantities.minimum_order
  )
    return null;
  if (["item", "pair", "set", "suit"].includes(offer.basis)) {
    const quantity = product.quantities.minimum_order ?? product.quantities.items;
    return quantity && quantity.min > 0 ? offer.amount_minor * quantity.min : null;
  }
  if (offer.basis === "pallet") {
    const quantity = product.quantities.minimum_order;
    return quantity?.unit === "pallet" ? offer.amount_minor * quantity.min : null;
  }
  return offer.amount_minor;
}
