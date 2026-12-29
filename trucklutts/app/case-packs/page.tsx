/**
 * @file Website page for /case-packs. It brings together the data and screen sections used at this
 * address; shared components handle the individual controls.
 */

import { LotBrowser, type SearchParams } from "@/components/browse/LotBrowser";
import { listingPage, pageMetadata } from "@/lib/seo";

/**
 * Builds the page title and information used by search results and shared links. It returns
 * metadata to the framework rather than adding visible page content.
 */
export const generateMetadata = async ({ searchParams }: { searchParams: Promise<SearchParams> }) =>
  pageMetadata({
    title: "Liquidation case packs shipped by parcel",
    description:
      "Small manifested liquidation lots shipped by parcel in sealed cartons: a low-risk way to test customer returns and overstock before you commit to pallets.",
    path: "/case-packs",
    page: listingPage(await searchParams),
  });

/**
 * Builds the casepacks page from its current inputs and shared components. The returned screen is
 * displayed at this file's route.
 */
export default async function CasepacksPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <LotBrowser
      sp={await searchParams}
      basePath="/case-packs"
      fixed={{ size: "CASE" }}
      heading="Case packs"
      guide="case-packs"
    />
  );
}
