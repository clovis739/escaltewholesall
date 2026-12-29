/**
 * @file Provides the lot card interface used for lot card. Parent pages pass in the information to
 * display; this file groups the related presentation and interaction code.
 */

import { TranslatedText } from "@/components/TranslatedText";
import Link from "next/link";
import { getProductById, catalog } from "@/data/truckloads";
import { AppImage } from "@/components/ui/AppImage";
import { lotDetails } from "@/lib/lot-copy";
import { lotCover } from "@/lib/lotImages";
import { getI18n } from "@/i18n/server";
import { CardAddToCart } from "./lot/CardAddToCart";
import { LOT_SIZES } from "@/lib/format";
import { cache } from "react";
import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";
import { FavoriteButton } from "./FavoriteButton";
import { ArrowRight, Boxes, Layers, MapPin, Truck } from "lucide-react";
import { WhatsAppOrder } from "./WhatsAppOrder";
import { PalletPrice } from "./lot/PalletPrice";

const savedLots = cache(async () => {
  const session = await getSession();
  const rows = session
    ? await db.favorite.findMany({
        where: { userId: session.userId },
        select: { lotId: true },
      })
    : [];
  return new Set(rows.map((row) => row.lotId));
});

export type LotCardData = {
  /**
   * Needed for the card's Add to cart button (omit to show a "View lot" link instead).
   */
  id?: string;
  slug: string;
  title: string;
  condition: string;
  priceCents: number;
  compareAtPriceCents?: number;
  msrpCents: number;
  units: number;
  palletCount: number;
  shipsFrom: string;
  status: string;
  lotSize?: string;
  available?: number;
  quoteOnly?: boolean;
  sourcePriceBasis?: string;
  catalogProductId?: string | null;
  images?: string | null;
  /**
   * Main brand ("" = mixed), shown above the title.
   */
  brand?: string;
  category: { hue: number; name: string; slug?: string };
  seller?: { name: string; verified: boolean };
};

/**
 * Inventory cards follow the reference's image, program, facts and price hierarchy.
 */
export async function LotCard({ lot, priority = false }: { lot: LotCardData; priority?: boolean }) {
  const { t, lh, money } = await getI18n();
  const product = lot.catalogProductId ? getProductById(lot.catalogProductId) : null;
  const details = lotDetails(product, lot.title, lot.units);
  const cover = lot.images?.trim() ? lotCover(lot) : null;
  const soldOut = lot.status !== "ACTIVE" || lot.available === 0;
  const href = lh(`/lots/${lot.slug}`);
  /**
   * Provides the quantity step used by lot card.
   */
  const quantity = (value: { min: number; max: number | null } | null | undefined) =>
    !value
      ? "Not specified"
      : `${value.min.toLocaleString()}${value.max === null ? "+" : value.max !== value.min ? `-${value.max.toLocaleString()}` : ""}`;
  const saved = lot.id ? (await savedLots()).has(lot.id) : false;
  const facts = [
    ["Load type", lot.lotSize ? (LOT_SIZES[lot.lotSize]?.label ?? lot.lotSize) : "Not specified"],
    [
      "Pallet count",
      lot.palletCount || (product ? quantity(product.quantities.pallets) : "Not specified"),
    ],
    [details.label, details.quantity ?? (product ? quantity(product.quantities.items) : "Ask us")],
  ];
  const icons = [Truck, Layers, Boxes];
  const published = product
    ? (catalog.offers.find((offer) => offer.id === product.primary_offer_id) ??
      catalog.offers.find(
        (offer) => offer.product_id === product.id && offer.kind === "starting_at",
      ))
    : null;
  const price =
    lot.priceCents > 0
      ? money(lot.priceCents)
      : published?.amount_minor
        ? money(published.amount_minor)
        : null;
  const priceBasis =
    lot.priceCents > 0
      ? t("Per lot")
      : published?.basis === "unknown"
        ? t("Published price; basis unspecified")
        : published?.kind === "starting_at"
          ? t("Published per {unit}; options vary", { unit: t(published.basis) })
          : published
            ? t("Per {unit}", { unit: t(published.basis) })
            : null;

  return (
    <article className="inventory-card group flex min-w-0 flex-col overflow-hidden rounded-[24px] bg-white p-3 text-ink shadow-[0_7px_28px_rgba(4,31,75,0.10)] ring-1 ring-line/70">
      <div className="relative">
        <Link
          prefetch={false}
          href={href}
          aria-label={t("View details: {title}", { title: t(lot.title) })}
          className="relative block aspect-[6/5] rounded-2xl overflow-hidden bg-sand focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal"
        >
          {cover ? (
            <AppImage
              src={cover.src}
              sourceSrc={cover.sourceSrc}
              alt={cover.alt}
              width={640}
              height={480}
              sizes="(max-width: 639px) 100vw, (max-width: 1023px) 50vw, 360px"
              loading={priority ? "eager" : "lazy"}
              fetchPriority={priority ? "high" : undefined}
              className="h-full w-full object-cover transition-transform duration-300 motion-safe:group-hover:scale-[1.03]"
            />
          ) : (
            <span className="flex h-full items-center justify-center px-5 text-center text-sm text-muted">
              <TranslatedText text={"Product images not published"} />
            </span>
          )}
          <span className="absolute left-2 top-2 max-w-[calc(100%-4rem)] rounded-full bg-navy/90 px-3 py-1.5 text-[10px] font-semibold text-white">
            {soldOut ? t("Sold out") : t(product?.availability_label ?? "Available inventory")}
          </span>
        </Link>
        {lot.id && (
          <div className="absolute top-2 right-2">
            <FavoriteButton compact lotId={lot.id} saved={saved} back={href} />
          </div>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 px-1 pt-4 pb-1">
        <div>
          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-[.17em] text-signal-dark">
            {t(lot.brand || lot.category.name)}
          </p>
          <h3 className="font-display text-[22px] font-bold leading-tight">
            <Link prefetch={false} href={href} className="hover:text-signal-dark hover:underline">
              {t(lot.title)}
            </Link>
          </h3>
          <p className="mt-2 flex items-start gap-1.5 text-xs text-muted">
            <MapPin aria-hidden className="size-4 shrink-0 text-signal" />
            {t(product?.shipping.source_origin || lot.shipsFrom || "Not specified")}
          </p>
        </div>
        <dl className="mt-auto flex items-start justify-between gap-1 border-y border-line py-3">
          {facts.map(([label, value], index) => {
            const Icon = icons[index];
            return (
              <div key={label} className="min-w-0">
                <dt className="text-[10px] text-muted">{t(String(label))}</dt>
                <dd className="mt-1 flex items-center gap-1 text-xs font-semibold">
                  <Icon aria-hidden className="size-4 shrink-0 text-signal-dark" />
                  {t(String(value))}
                </dd>
              </div>
            );
          })}
        </dl>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            {price ? (
              <>
                <p className="font-display text-[25px] font-bold leading-none tracking-tight text-ink">
                  {price}
                </p>
                <p className="mt-1.5 text-[11px] text-muted">{t(priceBasis ?? "")}</p>
              </>
            ) : (
              <p className="text-sm text-muted">
                {t(product?.pallet_pricing ? "Pallet total to be confirmed" : "No price published")}
              </p>
            )}
          </div>
          <Link
            prefetch={false}
            href={href}
            className="inline-flex min-h-11 items-center gap-1.5 rounded-xl bg-ink px-3 text-xs font-semibold text-white hover:bg-signal"
          >
            {t("Explore lot")} <ArrowRight aria-hidden className="h-3.5 w-3.5" />
          </Link>
        </div>
        {!details.conflict && product?.pallet_pricing && (
          <PalletPrice pricing={product.pallet_pricing} lot={lot} />
        )}
        <div data-order-actions className="space-y-2">
          <WhatsAppOrder
            compact
            disabled={soldOut}
            items={[
              {
                title: lot.title,
                slug: lot.slug,
                quantity: 1,
                unitCents: lot.priceCents > 0 ? lot.priceCents : null,
                itemsPerLot: lot.units,
                palletsPerLot: lot.palletCount,
              },
            ]}
          />
          {soldOut ? null : lot.priceCents > 0 && lot.id ? (
            <CardAddToCart lotId={lot.id} title={t(lot.title)} />
          ) : (
            <p className="text-xs text-muted">
              {t(
                published
                  ? "Review the pricing options in the product details."
                  : "Contact our team for purchasing details",
              )}
            </p>
          )}
        </div>
      </div>
    </article>
  );
}
