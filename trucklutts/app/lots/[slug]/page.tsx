/**
 * @file Website page for /lots/[slug]. It brings together the data and screen sections used at
 * this address; shared components handle the individual controls.
 */

import { TranslatedText } from "@/components/TranslatedText";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Boxes, Check, MapPin, Package, Truck } from "lucide-react";
import { getPublicLot, getRelatedCards } from "@/lib/storefront-products";
import { LotCard } from "@/components/LotCard";
import { LotGallery } from "@/components/lot/LotGallery";
import { PurchaseNotice } from "@/components/checkout/PurchaseNotice";
import { editableLotImages } from "@/lib/gallery-settings";
import { ConditionBadge } from "@/components/ConditionBadge";
import { CopyLink } from "@/components/lot/CopyLink";

import { getProductById, catalog } from "@/data/truckloads";
import type { Quantity } from "@/data/truckloads";
import { pageMetadata, JsonLd, breadcrumbJsonLd, lotIndexable } from "@/lib/seo";
import { catalogProductJsonLd, listingSeo } from "@/lib/catalog-seo";

import { CardAddToCart } from "@/components/lot/CardAddToCart";
import { MarketNotice } from "@/components/MarketNotice";
import { sourceMoney } from "@/lib/market";
import { getI18n } from "@/i18n/server";

import { WhatsAppOrder } from "@/components/WhatsAppOrder";
import { FavoriteButton } from "@/components/FavoriteButton";
import { ProductReviews } from "@/components/lot/ProductReviews";
import { lotGuide, lotDetails, buyerQuestion } from "@/lib/lot-copy";
import { ProductDescription } from "@/components/lot/ProductDescription";
import { PalletPrice } from "@/components/lot/PalletPrice";
import { getSession } from "@/lib/auth";
import { db } from "@/lib/db";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ slug: string }> };
const typeLabels = {
  truckload: "Truckload",
  export_container: "Export container",
  pallet_lot: "Pallet lot",
  bulk_lot: "Bulk lot",
};
/**
 * Provides the count step used by inventory listings.
 */
const count = (value: Quantity | null) =>
  !value
    ? "Not specified"
    : `${value.min.toLocaleString()}${value.max === null ? "+" : value.max !== value.min ? `–${value.max.toLocaleString()}` : ""}`;

/**
 * Builds the page title and information used by search results and shared links. It returns
 * metadata to the framework rather than adding visible page content.
 */
export async function generateMetadata({ params }: Props) {
  const { slug } = await params;
  const lot = await getPublicLot(slug);
  if (!lot) notFound();
  const { title, description, images } = listingSeo(lot);
  return pageMetadata({
    title,
    description,
    path: "/lots/" + slug,
    image: images[0],
    imageAlt: lot.title,
    noIndex: !lotIndexable(lot),
  });
}

/**
 * Builds the lot page from its current inputs and shared components. The returned screen is
 * displayed at this file's route.
 */
export default async function LotPage({ params }: Props) {
  const { slug } = await params;
  const lot = await getPublicLot(slug);
  if (!lot) notFound();
  const { t, locale, lh, money } = await getI18n();
  // Personal saved state stays outside the shared, cached product record.
  const session = await getSession();
  const [favorite] = await Promise.all([
    session
      ? db.favorite.findUnique({
          where: { userId_lotId: { userId: session.userId, lotId: lot.id } },
        })
      : null,
  ]);
  const product = lot.catalogProductId ? getProductById(lot.catalogProductId) : null;
  const guide = lotGuide(product, lot.description);
  const details = lotDetails(product, lot.title, lot.units);
  const related = await getRelatedCards(lot.categoryId, lot.id);
  const primary = product
    ? catalog.offers.find((offer) => offer.id === product.primary_offer_id)
    : null;
  const published =
    primary ??
    (product
      ? catalog.offers.find(
          (offer) => offer.product_id === product.id && offer.kind === "starting_at",
        )
      : null);
  const lead = product?.shipping.lead_time_business_days;
  const categories = product
    ? catalog.categories.filter((category) => product.category_ids.includes(category.id))
    : [];
  const facts = [
    ["Lot reference", product?.supplier_product_code ?? lot.sku],
    ["Order type", product ? typeLabels[product.lot_type] : lot.lotSize],
    [
      "Pallets",
      lot.palletCount
        ? String(lot.palletCount)
        : product
          ? count(product.quantities.pallets)
          : "Not specified",
    ],
    [details.label, details.quantity ?? (product ? count(product.quantities.items) : "Ask us")],
    [
      "Condition",
      product
        ? (product.condition.source_text ?? "Not specified")
        : (lot.sourceCondition ?? lot.condition),
    ],
    ["Ships from", lot.shipsFrom],
    ...(product?.retailer ? [["Retail source", product.retailer]] : []),
    ...(product?.program ? [["Program", product.program]] : []),
    ...(product?.pallet_height ? [["Pallet height", product.pallet_height]] : []),
    ...(product?.availability_label ? [["Supplier availability", product.availability_label]] : []),
    ...(product?.estimated_values.retail_minor
      ? [["Estimated retail value", money(product.estimated_values.retail_minor)]]
      : []),
    ...(!details.conflict && product?.quantities.minimum_order
      ? [
          [
            "Minimum order",
            `${count(product.quantities.minimum_order)} ${t(`${product.quantities.minimum_order.unit}${product.quantities.minimum_order.min === 1 ? "" : "s"}`)}`,
          ],
        ]
      : []),
    ...(product?.quantities.boxes ? [["Cartons / boxes", count(product.quantities.boxes)]] : []),
  ];
  return (
    <div className="container-pp py-7 sm:py-10">
      <JsonLd
        data={[
          catalogProductJsonLd(lot, guide?.description),
          breadcrumbJsonLd([
            { name: t("Home"), path: lh("/") },
            { name: t("Inventory"), path: lh("/lots") },
            { name: lot.title, path: lh(`/lots/${lot.slug}`) },
          ]),
        ]}
      />
      <nav aria-label={t("Breadcrumb")} className="mb-5 flex flex-wrap gap-2 text-xs text-muted">
        <Link href={lh("/")}>
          <TranslatedText text={"Home"} />
        </Link>
        <span>/</span>
        <Link href={lh("/lots")}>
          <TranslatedText text={"Shop lots"} />
        </Link>
        <span>/</span>
        <Link href={lh(`/c/${lot.category.slug}`)}>{lot.category.name}</Link>
      </nav>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0 max-w-3xl">
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {product && !product.condition.codes.length ? (
              <span className="text-xs text-muted">
                {t(product.condition.source_text ?? lot.sourceCondition ?? "Ask about condition")}
              </span>
            ) : (
              <ConditionBadge condition={lot.condition} />
            )}
            <span className="text-xs text-muted">
              {t(product ? typeLabels[product.lot_type] : "Wholesale lot")}
            </span>
          </div>
          <h1 className="font-display text-2xl font-bold leading-tight sm:text-3xl">{lot.title}</h1>
          {guide && (
            <p className="mt-3 max-w-2xl text-base leading-relaxed text-muted">{guide.intro}</p>
          )}
          <p className="mt-2 flex items-center gap-1.5 text-sm text-muted">
            <MapPin aria-hidden className="h-4 w-4" />
            {lot.shipsFrom === "Location to be confirmed"
              ? "Ask us for the shipping origin"
              : "Ships from " + lot.shipsFrom}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <FavoriteButton lotId={lot.id} saved={!!favorite} back={lh(`/lots/${lot.slug}`)} />
          <CopyLink />
        </div>
      </div>
      {categories.length > 0 && (
        <nav aria-label={t("Product categories")} className="mb-6 flex flex-wrap gap-2">
          {categories.map((category) => (
            <Link
              key={category.id}
              href={lh(`/lots?category=${encodeURIComponent(category.id)}`)}
              className="rounded-full bg-sand px-3 py-2 text-xs font-semibold text-signal-dark hover:underline"
            >
              {t(category.name)}
            </Link>
          ))}
        </nav>
      )}
      <nav
        aria-label="Product details"
        className="mb-5 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-signal-dark"
      >
        <a href="#overview" className="hover:underline">
          About this product
        </a>
        <a href="#description" className="hover:underline">
          Full description
        </a>
        <a href="#lot-facts" className="hover:underline">
          Lot details
        </a>
        <a href="#shipping" className="hover:underline">
          Shipping
        </a>
      </nav>
      <div className="mb-8 w-full">
        <LotGallery key={lot.id} images={await editableLotImages(lot)} />
      </div>
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_350px]">
        <div className="min-w-0 space-y-7">
          <section id="overview" className="scroll-mt-36 space-y-3">
            <h2 className="font-display text-2xl font-bold">About this product</h2>
            {guide && (
              <>
                <h3 className="font-display text-xl font-semibold">{guide.topic}</h3>
                <p className="leading-relaxed">{guide.use}</p>
                <h3 className="pt-2 font-semibold">What the photos show</h3>
                <p className="leading-relaxed">{guide.photo}</p>
                <p className="text-sm text-muted">
                  Photos illustrate the assortment. Specific items, colors and packaging can vary by
                  shipment.
                </p>
              </>
            )}
            <h2 id="description" className="scroll-mt-36 pt-4 font-display text-2xl font-bold">
              Full product description
            </h2>
            {guide?.order && <p className="leading-relaxed">{guide.order}</p>}
            <ProductDescription
              product={product}
              description={lot.description}
              t={t}
              revisedOrder={!!guide?.order}
            />
            {guide && product && (
              <div className="rounded-xl bg-sand p-4 text-sm leading-relaxed">
                <h3 className="mb-1 font-semibold">Before you order</h3>
                <p>{buyerQuestion(product)}</p>
              </div>
            )}
            {product?.excluded_contents.length ? (
              <p className="text-sm text-muted">
                <TranslatedText text={"Excluded contents: "} />
                {product.excluded_contents.map((value) => t(value)).join(", ")}.
              </p>
            ) : null}
          </section>
          <h2 id="lot-facts" className="scroll-mt-36 font-display text-2xl font-bold">
            Lot details
          </h2>
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl bg-line text-sm sm:grid-cols-3">
            {facts.map(([label, value]) => (
              <div key={label} className="min-w-0 bg-white p-3">
                <dt className="text-xs font-semibold uppercase tracking-wide text-muted">
                  {t(label!)}
                </dt>
                <dd className="mt-1 break-words font-semibold">{t(value!)}</dd>
              </div>
            ))}
          </dl>
        </div>
        <aside className="space-y-4 self-start lg:sticky lg:top-32">
          <div className="card space-y-5 p-5">
            <MarketNotice locale={locale} />
            {details.conflict && (
              <p className="rounded-xl bg-sand p-3 text-sm leading-relaxed">
                The listed quantities differ. Please{" "}
                <Link className="font-semibold underline" href={lh("/contact?lot=" + lot.slug)}>
                  confirm the count with us
                </Link>{" "}
                before ordering.
              </p>
            )}
            {!details.conflict && product?.pallet_pricing && (
              <PalletPrice pricing={product.pallet_pricing} lot={lot} />
            )}
            <div>
              {lot.priceCents > 0 ? (
                <>
                  <p className="label">{t("Price per lot")}</p>
                  <p className="font-display text-3xl font-bold">{money(lot.priceCents)}</p>
                  {locale === "es" && (
                    <p className="mt-2 text-xs text-muted">
                      {t("Original price")}: {sourceMoney(lot.priceCents)}
                    </p>
                  )}
                </>
              ) : published?.amount_minor ? (
                <>
                  <p className="label">
                    {t(
                      published.kind === "starting_at"
                        ? "Published program price"
                        : "Published unit price",
                    )}
                  </p>
                  <p className="font-display text-3xl font-bold">
                    {money(published.amount_minor)}{" "}
                    <span className="text-sm font-normal">
                      {published.basis === "unknown"
                        ? t("basis unspecified")
                        : t("Per {unit}", { unit: t(published.basis) })}
                    </span>
                  </p>
                  <p className="mt-2 text-sm text-muted">
                    <TranslatedText
                      text={
                        "The total depends on the selected configuration and final quantity. Review the pricing details below."
                      }
                    />
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted">
                  {t(
                    product?.pallet_pricing
                      ? "Pallet total to be confirmed"
                      : "No current price published.",
                  )}
                </p>
              )}
              {!details.conflict &&
                lot.priceCents > 0 &&
                primary &&
                ["item", "set", "suit", "pallet"].includes(primary.basis) && (
                  <p className="mt-2 text-sm text-muted">
                    <TranslatedText text={"Includes the published minimum order: "} />
                    {product
                      ? count(product.quantities.minimum_order ?? product.quantities.items)
                      : lot.units}{" "}
                    {t(`${primary.basis}s`)}.
                  </p>
                )}
              {!details.conflict &&
              primary?.amount_minor &&
              ["item", "set", "suit", "pallet"].includes(primary.basis) ? (
                <p className="mt-1 text-sm text-muted">
                  {money(primary.amount_minor)}
                  <TranslatedText text={" per "} />
                  {t(primary.basis)}.
                </p>
              ) : null}
            </div>
            {lot.available === 0 || lot.status === "SOLD_OUT" ? (
              <button disabled className="btn-ghost w-full">
                {t("Sold out")}
              </button>
            ) : lot.priceCents > 0 ? (
              <CardAddToCart lotId={lot.id} title={t(lot.title)} />
            ) : (
              <button disabled className="btn-ghost w-full">
                {t(
                  published ? "Final load total varies" : "Contact our team for purchasing details",
                )}
              </button>
            )}
            <Link
              href={lh(`/contact?lot=${encodeURIComponent(lot.slug)}`)}
              className="btn-ghost w-full"
            >
              {t("Ask a question")}
            </Link>
            <WhatsAppOrder
              disabled={lot.available === 0 || lot.status === "SOLD_OUT"}
              items={[
                {
                  title: lot.title,
                  slug: lot.slug,
                  quantity: 1,
                  unitCents: lot.priceCents || null,
                  itemsPerLot: lot.units,
                  palletsPerLot: lot.palletCount,
                },
              ]}
            />

            <div className="space-y-2 text-sm text-muted">
              {[
                "Guest checkout available",
                "Order confirmation by email",
                "Ask us about delivery to your ZIP code",
              ].map((item) => (
                <p key={item} className="flex items-center gap-2">
                  <Check aria-hidden className="h-4 w-4 text-moss" />
                  {t(item)}
                </p>
              ))}
            </div>
          </div>
          {product?.export_only && (
            <div className="rounded-2xl bg-ink p-5 text-sm text-white">
              <Boxes aria-hidden className="mb-2 h-6 w-6 text-signal" />
              <p className="font-semibold">
                <TranslatedText text={"Export only"} />
              </p>
              <p className="mt-1 text-white/75">
                <TranslatedText
                  text={
                    "This offer is for an export container. Include the destination country in your inquiry."
                  }
                />
              </p>
            </div>
          )}
        </aside>
      </div>
      <div className="mt-10 max-w-4xl space-y-9">
        <nav aria-label={t("Lot sections")} className="flex flex-wrap gap-2">
          {[
            ["specifications", "Specifications"],
            ["shipping", "Shipping"],
            ["reviews", "Customer reviews"],
          ].map(([id, title]) => (
            <a
              key={id}
              href={`#${id}`}
              className="rounded-full bg-sand px-4 py-2 text-sm font-semibold"
            >
              {t(title)}
            </a>
          ))}
        </nav>
        <section id="specifications" className="scroll-mt-36 space-y-4">
          <h2 className="font-display text-2xl font-bold">
            <TranslatedText text={"What to check before delivery"} />
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="card p-5">
              <Package aria-hidden className="mb-3 h-5 w-5 text-signal-dark" />
              <h3 className="font-semibold">
                <TranslatedText text={"Contents and quantities"} />
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {product?.manifests?.length
                  ? t("Review the manifest for published contents and quantities.")
                  : t(
                      "No itemized list is attached. Contact us to check the current assortment and final count.",
                    )}
              </p>
              {product?.manifests?.map((manifest) => (
                <a
                  key={manifest.url}
                  href={manifest.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-3 block text-sm font-semibold text-signal-dark underline underline-offset-4"
                >
                  {t("Download manifest")}: {manifest.label}
                </a>
              ))}
            </div>
            <div className="card p-5">
              <Boxes aria-hidden className="mb-3 h-5 w-5 text-signal-dark" />
              <h3 className="font-semibold">
                <TranslatedText text={"Condition and product images"} />
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {t(
                  product?.condition.source_text ??
                    lot.sourceCondition ??
                    "Ask us about the current condition",
                )}
                <TranslatedText
                  text={". Photos show examples. Individual items and packaging may vary."}
                />
              </p>
            </div>
          </div>
          {product?.supplier_id === "orotex" && (
            <dl className="card divide-y divide-line p-5 text-sm">
              {Object.entries(product.specification_observations[0]?.fields ?? {})
                .filter(([key, value]) => value && key !== "Wholesale price")
                .map(([label, value]) => (
                  <div key={label} className="flex flex-wrap justify-between gap-3 py-3">
                    <dt className="font-semibold">{t(label)}</dt>
                    <dd className="text-muted">{t(value.split(" Which brand?")[0])}</dd>
                  </div>
                ))}
            </dl>
          )}
          {product?.quantities.sizes && (
            <p className="text-sm">
              <strong>
                <TranslatedText text={"Published sizes:"} />
              </strong>{" "}
              {t(product.quantities.sizes)}
            </p>
          )}
        </section>
        <section id="shipping" className="scroll-mt-36 space-y-3">
          <h2 className="font-display text-2xl font-bold">{t("Shipping and fulfillment")}</h2>
          <div className="card flex gap-4 p-5">
            <Truck aria-hidden className="h-6 w-6 shrink-0 text-signal-dark" />
            <div>
              <p className="font-semibold">
                <TranslatedText text={"Shipping origin: "} />
                {lot.shipsFrom}
              </p>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {lead
                  ? `Allow ${lead.min === lead.max ? lead.min : `${lead.min}–${lead.max}`} business days after payment. Ask us to confirm the dispatch date.`
                  : t("Contact us for the current dispatch window.")}
                <TranslatedText
                  text={
                    " Send your ZIP code and let us know if you need a liftgate or have a loading dock."
                  }
                />
              </p>
            </div>
          </div>
        </section>
      </div>
      <ProductReviews lotId={lot.id} sellerId={lot.sellerId} />
      <div className="my-8">
        <PurchaseNotice />
      </div>
      {related.length > 0 && (
        <section className="mt-14">
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <h2 className="font-display text-2xl font-bold">{t("Similar lots")}</h2>
            <Link
              href={lh(`/c/${lot.category.slug}`)}
              className="text-sm font-semibold text-signal-dark"
            >
              {t("View category")}
            </Link>
          </div>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {related.map((item) => (
              <LotCard key={item.id} lot={item} />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
