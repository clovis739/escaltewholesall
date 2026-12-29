/** One merchandising rule for every public product list: owner additions appear first. */
import { ownerProducts } from "@/data/owner-products";

const promotedDates = new Map(ownerProducts.map((product) => [product.id, product.provided_on]));

/** Newest owner batches lead; stable ordering retains the section's sort within each batch. */
export function prioritizeProducts<T extends { id: string }>(
  products: T[],
  productId: (product: T) => string = (product) => product.id,
): T[] {
  return [
    ...products
      .filter((product) => promotedDates.has(productId(product)))
      .sort((a, b) =>
        promotedDates.get(productId(b))!.localeCompare(promotedDates.get(productId(a))!),
      ),
    ...products.filter((product) => !promotedDates.has(productId(product))),
  ];
}
