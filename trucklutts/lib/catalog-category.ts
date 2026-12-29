/**
 * @file Shared helpers for catalog category. Pages and server operations reuse this module to keep
 * the corresponding behavior in one place.
 */

import type { Prisma } from "@prisma/client";
import catalog from "../data/truckloads/catalog.json";

/**
 * Match all imported category tags as well as the editable primary category.
 */
export function categoryProducts(category: { id?: string; slug?: string }): Prisma.LotWhereInput {
  const key = category.slug ?? category.id;
  const ids = catalog.products
    .filter((product) => product.category_ids.includes(key ?? ""))
    .map((product) => product.id);
  const primary: Prisma.LotWhereInput = category.id
    ? { categoryId: category.id }
    : { category: { slug: category.slug } };
  return ids.length ? { OR: [primary, { catalogProductId: { in: ids } }] } : primary;
}
