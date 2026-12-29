/**
 * @file Website page for /integrations. It brings together the data and screen sections used at
 * this address; shared components handle the individual controls.
 */

import { ProgramPage } from "@/components/ProgramPage";
import { pageMetadata } from "@/lib/seo";

/**
 * Builds the page title and information used by search results and shared links. It returns
 * metadata to the framework rather than adding visible page content.
 */
export const generateMetadata = () =>
  pageMetadata({
    title: "Integrations",
    description:
      "Turn manifests into inventory without retyping. We're building point-of-sale, marketplace and accounting integrations — tell us which you use.",
    path: "/integrations",
  });

const TOOLS = [
  ["Point of sale", "Push manifest lines into your POS as draft inventory with suggested prices."],
  ["Online marketplaces", "Export listings-ready CSVs for the marketplaces you sell on."],
  ["Accounting", "Sync Escalate Wholesale invoices and payments to your books."],
  ["Spreadsheets", "Download any manifest as CSV, or import manifests to list in bulk."],
];

/**
 * Builds the integrations page from its current inputs and shared components. The returned screen
 * is displayed at this file's route.
 */
export default function Integrations() {
  return (
    <ProgramPage
      eyebrow="Tools"
      title="Connect Escalate Wholesale to the tools you run on"
      hue={250}
      topic="INTEGRATIONS"
      lead="Turn manifests into inventory without retyping. We're building integrations with point-of-sale, marketplace and accounting tools — tell us which you use."
      formTitle="Request an integration"
      formCta="Send request"
      bodyLabel="Which tools do you use today?"
      benefits={TOOLS.map(([a, b]) => [a, b] as [string, string])}
      faqs={[
        [
          "Is there an API?",
          "A read-only lots and orders API is on the roadmap. Request access through the form and we'll reach out when it's in beta.",
        ],
      ]}
    />
  );
}
