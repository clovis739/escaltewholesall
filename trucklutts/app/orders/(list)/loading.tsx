/**
 * @file Shows a temporary loading view while customer orders is being prepared. Keeping this
 * placeholder separate lets navigation respond before the final page data is ready.
 */

import { ListPageSkeleton } from "@/components/states/PageSkeletons";

/**
 * Builds the loading part of the customer orders interface. The caller supplies its current data
 * and options; this function returns the content and controls displayed for that section.
 */
export default function Loading() {
  return <ListPageSkeleton label="Loading" />;
}
