/**
 * @file Website page for /quote. It brings together the data and screen sections used at this
 * address; shared components handle the individual controls.
 */

import { TranslatedText } from "@/components/TranslatedText";
import Link from "next/link";
import { Package, Truck } from "lucide-react";
import { InquiryForm } from "@/components/InquiryForm";
import { db } from "@/lib/db";
import { pageMetadata } from "@/lib/seo";
import { getI18n } from "@/i18n/server";

export const dynamic = "force-dynamic";
/**
 * Builds the page title and information used by search results and shared links. It returns
 * metadata to the framework rather than adding visible page content.
 */
export const generateMetadata = () =>
  pageMetadata({
    title: "Request a wholesale quote",
    description:
      "Confirm lot availability, merchandise pricing and delivery options with Escalate Wholesale.",
    path: "/quote",
  });

/**
 * Builds the quote page from its current inputs and shared components. The returned screen is
 * displayed at this file's route.
 */
export default async function QuotePage({
  searchParams,
}: {
  searchParams: Promise<{ lot?: string }>;
}) {
  const { t, lh } = await getI18n();
  const { lot: slug } = await searchParams;
  const lot = slug ? await db.lot.findUnique({ where: { slug } }) : null;
  const body = [
    ...(lot
      ? [
          t("I am interested in {title}.", { title: t(lot.title) }),
          t("Lot reference: {reference}", { reference: lot.id }),
          t("Shipping origin: {origin}", { origin: lot.shipsFrom }),
          "",
        ]
      : [t("Categories or retailer of interest:")]),
    t("Delivery postcode / country:"),
    t("Quantity required:"),
    t("Dock or forklift access:"),
    ...(lot ? [t("Questions about this load:")] : []),
  ].join("\n");
  return (
    <div className="container-pp py-12 sm:py-16">
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div>
          <p className="label text-signal-dark">
            <TranslatedText text={"Let’s find your next load"} />
          </p>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">
            <TranslatedText text={"Request a wholesale quote."} />
          </h1>
          <p className="mt-4 max-w-lg text-base leading-relaxed text-muted">
            <TranslatedText
              text={
                "Tell us which inventory you’re interested in and where it needs to go. We’ll use your inquiry to confirm availability, current pricing and freight details."
              }
            />
          </p>
          {lot && (
            <div className="card mt-7 p-5">
              <Package aria-hidden className="mb-3 h-6 w-6 text-signal-dark" />
              <h2 className="font-display text-lg font-bold">{t(lot.title)}</h2>
              <p className="mt-2 text-sm text-muted">
                <TranslatedText text={"Ships from "} />
                {lot.shipsFrom}
              </p>
              <Link
                href={lh(`/lots/${lot.slug}`)}
                className="mt-4 inline-block text-sm font-semibold text-signal-dark"
              >
                <TranslatedText text={"Review this lot"} />
              </Link>
            </div>
          )}
          <div className="mt-7 flex gap-3 text-sm text-muted">
            <Truck aria-hidden className="h-5 w-5 shrink-0" />
            <p>
              <TranslatedText
                text={
                  "Include your delivery postcode, country and unloading facilities so freight can be quoted accurately."
                }
              />
            </p>
          </div>
        </div>
        <div className="card p-5 sm:p-7">
          <h2 className="mb-5 font-display text-xl font-bold">
            <TranslatedText text={"Your inquiry"} />
          </h2>
          <InquiryForm
            topic="CONTACT"
            defaultBody={body}
            bodyLabel="Inventory and delivery details"
            submitLabel="Send quote request"
          />
        </div>
      </div>
    </div>
  );
}
