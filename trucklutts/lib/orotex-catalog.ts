/** Adapt the reviewed local import to the same cards, galleries and detail pages as existing lots. */
import snapshot from "@/data/orotex/storefront.json";
import type { Product } from "@/data/truckloads/types";

export const orotexProducts = snapshot as Product[];
