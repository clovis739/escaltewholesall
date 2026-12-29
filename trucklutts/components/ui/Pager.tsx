/**
 * @file Provides the pager interface used for pager. Parent pages pass in the information to
 * display; this file groups the related presentation and interaction code.
 */

import { PaginationControls, type PagerProps } from "./PaginationControls";
export { pageCount, pageParam } from "@/lib/pagination";

/**
 * Shared server entry point; URL and state-driven controls use the same renderer.
 */
export function Pager(props: PagerProps) {
  return <PaginationControls {...props} />;
}
