/** Keep the homepage's short browse preview separate from the latest owner-supplied batch. */
import { ownerProducts } from "@/data/owner-products";

export const HOME_EXPLORE_COUNT = 4;
const latestBatch = ownerProducts
  .map((product) => product.provided_on)
  .sort()
  .at(-1);
// Owner additions arrive over several days; keep every product within a week of the latest batch.
const RECENT_WINDOW_DAYS = 7;
const windowStart = latestBatch
  ? new Date(Date.parse(latestBatch) - RECENT_WINDOW_DAYS * 86400000).toISOString().slice(0, 10)
  : "";
const latestProductIds = new Set(
  ownerProducts.filter((product) => product.provided_on > windowStart).map((product) => product.id),
);

/** Use the saved batch date, so these additions do not disappear when the calendar day changes. */
export function homeInventorySections<T extends { id: string; catalogProductId?: string | null }>(
  active: T[],
) {
  return {
    explore: active.slice(0, HOME_EXPLORE_COUNT),
    recentlyAdded: active.filter((product) =>
      latestProductIds.has(product.catalogProductId || product.id),
    ),
  };
}
