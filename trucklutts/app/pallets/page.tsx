/**
 * @file Website page for /pallets. It brings together the data and screen sections used at this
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
    title: "Manifested liquidation pallets for resale",
    description:
      "Manifested liquidation pallets shipped by LTL freight — customer returns, shelf pulls and overstock by the single pallet or a few at a time.",
    path: "/pallets",
    page: listingPage(await searchParams),
  });

/**
 * Builds the pallets page from its current inputs and shared components. The returned screen is
 * displayed at this file's route.
 */
export default async function PalletsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <LotBrowser
      sp={await searchParams}
      basePath="/pallets"
      fixed={{ size: "PALLET" }}
      heading="Pallets"
      guide="pallets"
    />
  );
}
