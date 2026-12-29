/**
 * @file Website page for /how-it-works. It brings together the data and screen sections used at
 * this address; shared components handle the individual controls.
 */

import HowToBuy from "../how-to-buy/page";
import { pageMetadata } from "@/lib/seo";
/**
 * Builds the page title and information used by search results and shared links. It returns
 * metadata to the framework rather than adding visible page content.
 */
// Same content as /how-to-buy, so the canonical points there and only that page competes in search.
export const generateMetadata = () =>
  pageMetadata({ title: "How to Buy Wholesale Lots", path: "/how-to-buy" });
export default HowToBuy;
