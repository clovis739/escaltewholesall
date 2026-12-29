/**
 * @file Calculates page counts, visible page links and pagination URLs. Storefront and admin lists
 * share these rules so page navigation behaves consistently.
 */

export type PaginationParams = Record<string, string | number | undefined | null>;

/**
 * Calculates how many pages are needed for a result set. It always returns at least one page and
 * prevents a zero page size from causing division errors.
 */
export function pageCount(total: number, perPage: number) {
  return Math.max(1, Math.ceil(Math.max(0, total) / Math.max(1, perPage)));
}

/**
 * All list pages use positive, finite integers; clamp once the result count is known.
 */
export function pageParam(value: string | string[] | number | undefined, pages = Infinity) {
  const number = Number(Array.isArray(value) ? value[0] : value);
  const page = Number.isFinite(number) ? Math.max(1, Math.floor(number)) : 1;
  return Math.min(page, Math.max(1, pages));
}

/**
 * Chooses the page numbers that fit in the navigation row. The first, last and nearby pages remain
 * available; a null entry tells the renderer to show a gap marker.
 */
export function pageWindow(page: number, pages: number): (number | null)[] {
  const keep = new Set(
    [1, pages, page - 1, page, page + 1].filter((number) => number >= 1 && number <= pages),
  );
  if (page <= 3) [2, 3, 4].forEach((number) => number <= pages && keep.add(number));
  if (page >= pages - 2)
    [pages - 1, pages - 2, pages - 3].forEach((number) => number >= 1 && keep.add(number));
  const result: (number | null)[] = [];
  let last = 0;
  for (const number of [...keep].sort((a, b) => a - b)) {
    if (number - last > 1) result.push(null);
    result.push(number);
    last = number;
  }
  return result;
}

/**
 * Preserve filters, sort, other list pages and section anchors. Page one has a clean URL.
 */
export function pageHref(
  base: string,
  params: PaginationParams,
  page: number,
  param = "page",
  hash?: string,
) {
  const [pathAndQuery, originalHash] = base.split("#");
  const [path, query] = pathAndQuery.split("?");
  const search = new URLSearchParams(query);
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === "") search.delete(key);
    else search.set(key, String(value));
  }
  search.delete(param);
  if (page > 1) search.set(param, String(page));
  const suffix = search.toString();
  const anchor = hash ?? originalHash;
  return `${path}${suffix ? `?${suffix}` : ""}${anchor ? `#${anchor.replace(/^#/, "")}` : ""}`;
}
