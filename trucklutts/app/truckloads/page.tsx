/**
 * @file Website page for /truckloads. It brings together the data and screen sections used at this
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
    title: "Liquidation truckloads of 18–26 pallets",
    description:
      "Full-trailer liquidation truckloads of 18–26 manifested pallets for bin stores, discount chains, wholesalers and exporters. Freight quoted by ZIP.",
    path: "/truckloads",
    page: listingPage(await searchParams),
  });

/**
 * Builds the truckloads page from its current inputs and shared components. The returned screen is
 * displayed at this file's route.
 */
export default async function TruckloadsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <LotBrowser
      sp={await searchParams}
      basePath="/truckloads"
      fixed={{ size: "TRUCKLOAD" }}
      heading="Truckloads"
      guide="truckloads"
    />
  );
}
