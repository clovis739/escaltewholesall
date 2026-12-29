/** Check the store's 50% price reduction against the untouched supplier observations. */
import assert from "node:assert/strict";
import snapshot from "../data/truckloads/catalog.json";
import pricing from "../data/truckloads/storefront-pricing.json";
import spanish from "../i18n/es-complete.json";
import { catalog } from "../data/truckloads";
import type { Catalog } from "../data/truckloads/types";
import { catalogPurchasePrice, sourceCatalogPurchasePrice } from "../lib/catalog-purchase";

const source = snapshot as Catalog;
let priced = 0;
for (const product of source.products) {
  const before = sourceCatalogPurchasePrice(product, source.offers);
  const after = catalogPurchasePrice(product, source.offers);
  if (before === null) {
    assert.equal(after, null, `Unpriced product must remain unpriced: ${product.id}`);
  } else {
    assert.equal(after, Math.round(before / 2), `Incorrect half price: ${product.id}`);
    // Callers may use either the raw snapshot or the storefront view. Neither may discount twice.
    assert.equal(catalogPurchasePrice(product, catalog.offers), after);
    priced++;
  }
}
for (const [index, offer] of source.offers.entries()) {
  const expected =
    offer.kind !== "historical" && offer.amount_minor && offer.amount_minor > 0
      ? Math.round(offer.amount_minor / 2)
      : offer.amount_minor;
  assert.equal(catalog.offers[index].amount_minor, expected, `Incorrect offer: ${offer.id}`);
}
assert.equal(priced, Object.keys(pricing.product_prices_minor).length);
for (const [id, copy] of Object.entries(pricing.product_copy)) {
  assert.equal(
    catalog.products.find((product) => product.id === id)?.description,
    copy.description,
  );
  assert.equal(typeof (spanish as Record<string, string>)[copy.description], "string");
}
console.log(
  `Verified ${priced} half-price products, all current offers and unchanged unpriced listings.`,
);
