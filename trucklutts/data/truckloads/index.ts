/**
 * @file Catalogue support for index. These definitions connect imported inventory data to the
 * application without changing the original image files or source prices.
 */

import snapshot from "./catalog.json";
import pricing from "./storefront-pricing.json";
import { ownerCatalogProducts, ownerOffers } from "@/lib/owner-catalog";
import { orotexProducts } from "@/lib/orotex-catalog";
import completeDetails from "@/data/product-details/storefront.json";
import { applyPalletPricing } from "@/lib/pallet-pricing";
import type { Catalog, LotType, Offer } from "./types";

export type {
  Catalog,
  CatalogIssue,
  LotType,
  Offer,
  PriceBasis,
  Product,
  ProductImage,
  Quantity,
  Source,
} from "./types";

/**
 * Storefront view of the supplier snapshot, with the owner's saved current offer prices.
 * The original JSON and historical observations remain unchanged for source verification.
 */
export const catalog: Catalog = {
  ...(snapshot as Catalog),
  products: (
    [
      ...(snapshot as Catalog).products.map((product) => ({
        ...product,
        ...(pricing.product_copy as Record<string, { description: string; price_note?: string }>)[
          product.id
        ],
        ...(
          completeDetails as Record<
            string,
            Pick<import("./types").Product, "description" | "detail_blocks">
          >
        )[product.id],
      })),
      ...ownerCatalogProducts,
      ...orotexProducts,
    ] as import("./types").Product[]
  ).map(applyPalletPricing),
  offers: [
    ...(snapshot as Catalog).offers.map((offer) => {
      const amount = (pricing.offer_prices_minor as Record<string, number>)[offer.id];
      return amount === undefined || offer.kind === "historical"
        ? offer
        : { ...offer, amount_minor: amount };
    }),
    ...ownerOffers,
  ],
};

const productsById = new Map(catalog.products.map((product) => [product.id, product]));
const offersById = new Map(catalog.offers.map((offer) => [offer.id, offer]));

/**
 * Retrieves product by id for index. Callers use the returned information to prepare the next
 * screen or operation.
 */
export function getProductById(id: string) {
  return productsById.get(id) ?? null;
}

/**
 * Retrieves products by lot type for index. Callers use the returned information to prepare the
 * next screen or operation.
 */
export function getProductsByLotType(lotType: LotType) {
  return catalog.products.filter((product) => product.lot_type === lotType);
}

/**
 * Retrieves offers for product for index. Callers use the returned information to prepare the next
 * screen or operation.
 */
export function getOffersForProduct(id: string): Offer[] {
  return (getProductById(id)?.offer_ids ?? []).flatMap((offerId) => {
    const offer = offersById.get(offerId);
    return offer ? [offer] : [];
  });
}

/**
 * Returns the listed detail quote, never a historical or starting-at price.
 */
export function getPrimaryOffer(id: string): Offer | null {
  const offerId = getProductById(id)?.primary_offer_id;
  const offer = offerId ? offersById.get(offerId) : null;
  return offer?.kind === "listed" ? offer : null;
}

/**
 * Supplier gallery associations are retained; flagged reference photos are excluded by default.
 */
export function getProductImages(id: string, includeReference = false) {
  return (getProductById(id)?.images ?? []).filter(
    (image) => includeReference || image.usage_status === "approved_sample",
  );
}

/**
 * Retrieves primary image for index. Callers use the returned information to prepare the next
 * screen or operation.
 */
export function getPrimaryImage(id: string) {
  const images = getProductImages(id);
  return images.find((image) => image.visual_role === "lot_photo") ?? images[0] ?? null;
}
