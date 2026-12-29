/**
 * @file Builds the storefront homepage: the main photograph and inventory links, inventory sections,
 * questions and reviews. The saved homepage settings decide which sections are visible and in what
 * order.
 */

import { HeroBackground } from "@/components/content/HeroBackground";
import { HomeReviews } from "@/components/content/HomeReviews";
import { TranslatedText } from "@/components/TranslatedText";
import Link from "next/link";
import type { ReactNode } from "react";
import { getHomeInventory, getPublicCards, getRecentlySoldCards } from "@/lib/storefront-products";
import { getPublicStore as getStore } from "@/lib/store";
import { LotCard } from "@/components/LotCard";
import { Photo } from "@/components/Photo";
import { PHOTOS, LOT_SIZE_PHOTOS } from "@/content/photos";
import { LOT_SIZES } from "@/lib/format";
import { COLLECTIONS } from "@/lib/collections";
import { getPublishedGuides } from "@/lib/content";
import { getSettings, homeSectionOrder, rebrandText, type HomeSectionKey } from "@/lib/settings";
import { NextIcon } from "@/components/Icons";
import { SmartLink } from "@/components/NavDropdown";
import { CountUp } from "@/components/motion/CountUp";
import {
  ArrowRight,
  ArrowUpRight,
  Layers,
  MapPin,
  Package,
  ShoppingBag,
  Truck,
} from "lucide-react";
import { pageMetadata, ogImageUrl } from "@/lib/seo";
import { getI18n } from "@/i18n/server";
import { SiteFaq } from "@/components/content/SiteFaq";
import { Pager, pageCount, pageParam } from "@/components/ui/Pager";
import { prioritizeProducts } from "@/lib/product-priority";
import { HOME_EXPLORE_COUNT, homeInventorySections } from "@/lib/home-inventory";
import { cn } from "@/lib/cn";

export const dynamic = "force-dynamic";

const HERO_CHIPS = [
  { icon: Package, label: "Case packs" },
  { icon: Layers, label: "Pallet lots" },
  { icon: Truck, label: "Truckloads" },
  { icon: ShoppingBag, label: "Guest checkout" },
];

/**
 * Builds the page title and information used by search results and shared links. It returns
 * metadata to the framework rather than adding visible page content.
 */
export async function generateMetadata() {
  const { seo, business } = await getSettings();
  return pageMetadata({
    title: rebrandText(seo.defaultTitle, business.name),
    absoluteTitle: true,
    description: seo.defaultDescription || undefined,
    path: "/",
    image: seo.ogImage ? ogImageUrl(seo.ogImage) : undefined,
  });
}

/**
 * Lots per page in the paginated home sections ("Recently added" ?recent=, "Best value" ?value=).
 */
const HOME_PER_PAGE = 8;

/**
 * Full-bleed sections carry their own padding; plain container sections share spacing with
 * neighbours.
 */
const CARD_GROUP = new Set<HomeSectionKey>(["recentlySold", "aboutCard", "contactCard"]);
const STAT_COLS: Record<number, string> = {
  1: "md:grid-cols-1",
  2: "md:grid-cols-2",
  3: "md:grid-cols-3",
  4: "md:grid-cols-4",
};

type Unit =
  | { kind: "single"; key: HomeSectionKey }
  | { kind: "collections"; guides: boolean }
  | { kind: "cards"; keys: HomeSectionKey[] };
type UnitKind = "band" | "plain" | "cards" | null;

/**
 * Builds the head page from its current inputs and shared components. The returned screen is
 * displayed at this file's route.
 */
function Head({
  title,
  subtitle,
  link,
  h2 = "font-display text-2xl font-bold sm:text-3xl",
}: {
  title: string;
  subtitle?: string;
  link?: ReactNode;
  h2?: string;
}) {
  if (!link && !subtitle) return <h2 className={`mb-6 ${h2}`}>{title}</h2>;
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-x-4 gap-y-2">
      {subtitle ? (
        <div>
          <h2 className={h2}>{title}</h2>
          <p className="text-sm text-muted">{subtitle}</p>
        </div>
      ) : (
        <h2 className={h2}>{title}</h2>
      )}
      {link}
    </div>
  );
}

/**
 * Builds the home page from its current inputs and shared components. The returned screen is
 * displayed at this file's route.
 */
export default async function Home({
  searchParams,
}: {
  searchParams: Promise<{ recent?: string; value?: string }>;
}) {
  const sp = await searchParams;
  const { t, lh } = await getI18n();
  // Request-time inventory statistics in this force-dynamic server page.
  // eslint-disable-next-line react-hooks/purity
  const weekAgo = new Date(Date.now() - 7 * 86400000);
  const [active, store, recentlySold, settings, guides] = await Promise.all([
    getHomeInventory(),
    getStore(),
    getRecentlySoldCards(),
    getSettings(),
    getPublishedGuides(),
  ]);
  // Small cached summaries drive statistics and selection; full cards are fetched only for the displayed lots.
  const inStock = active.length;
  const newThisWeek = active.filter((lot) => lot.createdAt >= weekAgo).length;
  const retailValue = active.reduce((sum, lot) => sum + lot.msrpCents, 0);
  const home = settings.home;
  const sec = home.sections;
  const { explore: exploreSummaries, recentlyAdded: latestBatch } = homeInventorySections(active);
  // The new section contains the latest owner batch only; Explore keeps its short first row.
  const recentPage = pageParam(sp.recent, pageCount(latestBatch.length, HOME_PER_PAGE));
  const recentSummaries = latestBatch.slice(
    (recentPage - 1) * HOME_PER_PAGE,
    recentPage * HOME_PER_PAGE,
  );
  // "Best value": in-stock lots priced lowest against their manifest retail (not the first page of new ones), paginated with ?value=.
  const newest = new Set(active.slice(0, HOME_EXPLORE_COUNT).map((l) => l.id));
  const valueAll = prioritizeProducts(
    active
      .filter((l) => !newest.has(l.id))
      .sort((a, b) => a.priceCents / a.msrpCents - b.priceCents / b.msrpCents),
  );
  const valuePage = pageParam(sp.value, pageCount(valueAll.length, HOME_PER_PAGE));
  const valueSummaries = valueAll.slice((valuePage - 1) * HOME_PER_PAGE, valuePage * HOME_PER_PAGE);
  const cards = await getPublicCards([
    ...new Set([...exploreSummaries, ...recentSummaries, ...valueSummaries].map((l) => l.id)),
  ]);
  const cardById = new Map(cards.map((l) => [l.id, l]));
  const explore = exploreSummaries.flatMap((lot) => {
    const card = cardById.get(lot.id);
    return card ? [card] : [];
  });
  const recent = recentSummaries.flatMap((l) => {
    const card = cardById.get(l.id);
    return card ? [card] : [];
  });
  const bestValue = valueSummaries.flatMap((l) => {
    const card = cardById.get(l.id);
    return card ? [card] : [];
  });
  // Each section's pager keeps the other section's page.
  const keep = {
    recent: recentPage > 1 ? recentPage : undefined,
    value: valuePage > 1 ? valuePage : undefined,
  };
  /**
   * Provides the size count step used by page.
   */
  const sizeCount = (k: string) => active.filter((lot) => lot.lotSize === k).length;

  const stats: [ReactNode, string][] = [];
  if (home.stats.liveAuctions)
    stats.push([<CountUp key="n" value={inStock} />, t("lots in stock")]);
  if (home.stats.endingHour)
    stats.push([<CountUp key="n" value={newThisWeek} />, t("new this week")]);
  if (home.stats.retailValue)
    stats.push([<CountUp key="n" value={retailValue} format="money" />, t("retail value listed")]);
  if (home.stats.typicalPrice && home.stats.typicalPriceValue)
    stats.push([home.stats.typicalPriceValue, home.stats.typicalPriceLabel]);

  // Enabled sections in display order, grouped into layout units (collections + guides and the
  // recently-sold / about / contact cards share a row when they are next to each other).
  const keys = homeSectionOrder(home).filter((k) => sec[k].enabled);
  const units: Unit[] = [];
  for (let i = 0; i < keys.length; i++) {
    const k = keys[i];
    if (k === "collections") {
      const withGuides = keys[i + 1] === "guides";
      units.push({ kind: "collections", guides: withGuides });
      if (withGuides) i++;
    } else if (CARD_GROUP.has(k)) {
      const run: HomeSectionKey[] = [k];
      while (i + 1 < keys.length && CARD_GROUP.has(keys[i + 1])) run.push(keys[++i]);
      units.push({ kind: "cards", keys: run });
    } else units.push({ kind: "single", key: k });
  }
  /**
   * Provides the kind of step used by page.
   */
  const kindOf = (u: Unit | undefined): UnitKind =>
    !u
      ? null
      : u.kind === "cards"
        ? "cards"
        : u.kind === "single" && u.key === "howItWorks"
          ? "band"
          : "plain";
  /**
   * Top padding for a plain section: its own when it follows a band (or opens the page), else the
   * neighbour's bottom padding.
   */
  const top = (prev: UnitKind) => (prev === null || prev === "band" ? "pt-12" : "");

  const aboutCard = (
    <Link key="aboutCard" href={lh("/about")} className="group card block p-5 sm:p-6 transition">
      <p className="label">{sec.aboutCard.title}</p>
      <p className="font-display text-xl font-bold">{store.name}</p>
      <p className="mt-1 flex items-center gap-1.5 text-sm text-muted">
        <MapPin aria-hidden className="h-4 w-4" />{" "}
        {t("Warehouse in {location}", { location: store.location })}
      </p>
      <p className="mt-3 text-sm text-ink/75">{sec.aboutCard.subtitle || store.bio}</p>
      <span className="mt-4 inline-flex items-center font-semibold text-signal-dark">
        {t("About us")}
        <NextIcon />
      </span>
    </Link>
  );
  const contactCard = (
    <Link
      key="contactCard"
      href={lh("/contact")}
      className="group card block bg-sand p-5 sm:p-6 transition"
    >
      <p className="font-display text-lg font-bold">{sec.contactCard.title}</p>
      {sec.contactCard.subtitle && (
        <p className="mt-1 text-sm text-ink/70">{sec.contactCard.subtitle}</p>
      )}
      <span className="mt-4 inline-flex items-center font-semibold text-signal-dark">
        {t("Contact our team")}
        <NextIcon />
      </span>
    </Link>
  );
  /**
   * Provides the guide chips step used by page.
   */
  const guideChips = (className: string) => (
    <div className={`flex flex-wrap items-center gap-2 ${className}`}>
      <span className="text-sm font-semibold">{sec.guides.title}</span>
      {guides.map((g) => (
        <Link
          key={g.slug}
          href={lh(`/guides/${g.slug}`)}
          className="rounded-full bg-white px-3 py-1.5 text-sm"
        >
          {g.title}
        </Link>
      ))}
      {sec.guides.subtitle && (
        <span className="basis-full text-sm text-muted">{sec.guides.subtitle}</span>
      )}
    </div>
  );

  /**
   * Prepares single for page. The result is reused by the caller instead of rebuilding the same
   * representation inline.
   */
  function renderSingle(key: HomeSectionKey, prev: UnitKind): ReactNode {
    const s = sec[key];
    switch (key) {
      case "closingSoon":
        return (
          <section
            key={key}
            id="explore-lots"
            className={`container-pp scroll-mt-24 pb-12 ${top(prev)}`}
          >
            <Head
              title={s.title}
              subtitle={s.subtitle}
              link={
                <Link
                  href={lh("/lots")}
                  className="text-sm font-semibold text-signal-dark hover:underline"
                >
                  {t("View all lots")}
                  <NextIcon />
                </Link>
              }
            />
            {explore.length ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {explore.map((lot, index) => (
                  <div
                    key={lot.id}
                    className={cn(
                      "[&>article]:h-full",
                      index === 1 && "hidden sm:block",
                      index >= 2 && "hidden lg:block",
                    )}
                  >
                    <LotCard lot={lot} priority={index < 2} />
                  </div>
                ))}
              </div>
            ) : (
              <p className="card p-6 text-center text-muted">
                {t("No lots in stock right now. New pallets are listed every week.")}
              </p>
            )}
          </section>
        );
      case "recentlyAdded":
        return (
          <section
            key={key}
            id="recently-added"
            className={`container-pp scroll-mt-24 pb-12 ${top(prev)}`}
          >
            <Head
              title={s.title}
              subtitle={s.subtitle}
              link={
                <Link
                  href={lh("/lots")}
                  className="text-sm font-semibold text-signal-dark hover:underline"
                >
                  {t("See all new lots")}
                  <NextIcon />
                </Link>
              }
            />
            {recent.length ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {recent.map((l, i) => (
                  <LotCard key={l.id} lot={l} priority={recentPage === 1 && i < 2} />
                ))}
              </div>
            ) : (
              <p className="card p-6 text-center text-muted">
                {t("New listings will appear here when available.")}
              </p>
            )}
            <Pager
              base="/"
              params={keep}
              param="recent"
              hash="recently-added"
              page={recentPage}
              perPage={HOME_PER_PAGE}
              total={latestBatch.length}
              className="mt-8"
            />
          </section>
        );
      case "lotSizes":
        return (
          <section key={key} className={`container-pp pb-12 ${top(prev)}`}>
            <Head title={s.title} subtitle={s.subtitle} />
            <div className="grid gap-4 md:grid-cols-3">
              {(
                [
                  ["CASE", "/case-packs"],
                  ["PALLET", "/pallets"],
                  ["TRUCKLOAD", "/truckloads"],
                ] as const
              ).map(([k, href]) => (
                <Link
                  key={k}
                  href={href}
                  className="group card relative isolate flex min-h-72 flex-col overflow-hidden rounded-[24px] bg-navy p-4 text-white"
                >
                  <div className="absolute inset-0 -z-10 after:absolute after:inset-0 after:bg-linear-to-b after:from-navy/95 after:via-navy/55 after:to-navy/15">
                    <Photo
                      photo={PHOTOS[LOT_SIZE_PHOTOS[k]]}
                      width={800}
                      ratio={4 / 3}
                      sizes="(max-width: 767px) 100vw, 400px"
                      className="h-full w-full transition duration-300 group-hover:scale-105"
                    />
                  </div>
                  <div className="flex flex-1 flex-col">
                    <h3 className="px-2 pt-2 font-display text-3xl font-bold">
                      {t(LOT_SIZES[k].plural)}
                    </h3>
                    <p className="mt-2 max-w-64 px-2 text-sm text-white/95">
                      {t(LOT_SIZES[k].note)}
                    </p>
                    <span className="mt-auto flex items-center justify-between rounded-xl bg-white py-2 pr-2 pl-4 text-sm font-semibold text-ink">
                      <span>
                        {sizeCount(k)}
                        <TranslatedText text={" in stock"} />
                      </span>
                      <span className="grid size-10 place-items-center rounded-lg bg-ink transition-colors group-hover:bg-signal">
                        <ArrowUpRight aria-hidden className="size-5 text-white" />
                      </span>
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        );
      case "buyNow":
        return (
          <section
            key={key}
            id="best-value"
            className={`container-pp scroll-mt-24 pb-12 ${top(prev)}`}
          >
            <Head
              title={s.title}
              subtitle={s.subtitle}
              link={
                <Link
                  href={lh("/lots?sort=value")}
                  className="text-sm font-semibold text-signal-dark hover:underline"
                >
                  {t("More great value")}
                  <NextIcon />
                </Link>
              }
            />
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {bestValue.map((l) => (
                <LotCard key={l.id} lot={l} />
              ))}
            </div>
            <Pager
              base="/"
              params={keep}
              param="value"
              hash="best-value"
              page={valuePage}
              perPage={HOME_PER_PAGE}
              total={valueAll.length}
              className="mt-8"
            />
          </section>
        );
      case "howItWorks":
        return (
          <section key={key} className="bg-ink text-white">
            <div className="container-pp grid grid-cols-1 gap-8 py-12 sm:py-16 md:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] md:gap-10">
              <div>
                <h2 className="font-display text-2xl font-bold sm:text-3xl">{s.title}</h2>
                {s.subtitle && <p className="mt-3 text-white/70">{s.subtitle}</p>}
                {home.howItWorksCta.label && (
                  <SmartLink href={home.howItWorksCta.href} className="btn-primary mt-6">
                    {home.howItWorksCta.label}
                  </SmartLink>
                )}
              </div>
              <ol className="grid gap-4 sm:grid-cols-3 sm:gap-6 md:grid-cols-1 lg:grid-cols-3">
                {home.howItWorksSteps.map((step, i) => (
                  <li key={i} className="rounded-2xl bg-white/5 p-5">
                    <span className="font-display text-sm font-bold text-leaf">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <h3 className="mt-2 font-display text-lg font-semibold">{step.title}</h3>
                    <p className="mt-1 text-sm text-white/65">{step.text}</p>
                  </li>
                ))}
              </ol>
            </div>
          </section>
        );
      case "guides":
        return (
          <section key={key} className={`container-pp pb-12 ${top(prev)}`}>
            {guideChips("")}
          </section>
        );
      default:
        return null;
    }
  }

  /**
   * Prepares unit for page. The result is reused by the caller instead of rebuilding the same
   * representation inline.
   */
  function renderUnit(u: Unit, i: number): ReactNode {
    const prev = kindOf(units[i - 1]);
    const next = kindOf(units[i + 1]);
    if (u.kind === "single") return renderSingle(u.key, prev);
    if (u.kind === "collections") {
      const s = sec.collections;
      return (
        <section key="collections" className={`container-pp pb-12 ${top(prev)}`}>
          <Head
            title={s.title}
            subtitle={s.subtitle}
            link={
              <Link
                href={lh("/collections")}
                className="text-sm font-semibold text-signal-dark hover:underline"
              >
                {t("All collections")}
                <NextIcon />
              </Link>
            }
          />
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {COLLECTIONS.slice(0, 4).map((c) => (
              <Link
                key={c.slug}
                href={lh(`/collections/${c.slug}`)}
                className="rounded-2xl p-5 transition hover:-translate-y-0.5"
                style={{ background: `hsl(${c.hue} 45% 92%)` }}
              >
                <p className="font-display text-lg font-bold">{t(c.title)}</p>
                <p className="text-sm text-ink/70">{t(c.tagline)}</p>
              </Link>
            ))}
          </div>
          {u.guides && guideChips("mt-6")}
        </section>
      );
    }
    // Recently sold + about/contact cards.
    const sold = u.keys.includes("recentlySold");
    const cards = u.keys
      .filter((k) => k !== "recentlySold")
      .map((k) => (k === "aboutCard" ? aboutCard : contactCard));
    const s = sec.recentlySold;
    const soldBlock = (
      <div className="min-w-0">
        {s.subtitle ? (
          <>
            <h2 className="mb-2 font-display text-2xl font-bold">{s.title}</h2>
            <p className="mb-6 text-sm text-muted">{s.subtitle}</p>
          </>
        ) : (
          <h2 className="mb-6 font-display text-2xl font-bold">{s.title}</h2>
        )}
        {recentlySold.length ? (
          <div className="grid gap-5 sm:grid-cols-2">
            {recentlySold.map((l) => (
              <LotCard key={l.id} lot={l} />
            ))}
          </div>
        ) : (
          <p className="card p-5 sm:p-6 text-sm text-muted">
            {t("Sold-out lots will appear here.")}
          </p>
        )}
      </div>
    );
    const pad = `${top(prev)} ${next === null ? "pb-6" : "pb-12"}`;
    if (sold && cards.length)
      return (
        <section
          key="cards"
          className={`container-pp grid grid-cols-1 gap-10 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)] ${pad}`}
        >
          {soldBlock}
          <aside className="min-w-0 space-y-6">{cards}</aside>
        </section>
      );
    if (sold)
      return (
        <section key="cards" className={`container-pp ${pad}`}>
          {soldBlock}
        </section>
      );
    return (
      <section key="cards" className={`container-pp grid gap-6 md:grid-cols-2 ${pad}`}>
        {cards}
      </section>
    );
  }

  return (
    <>
      <section className="relative isolate overflow-hidden bg-navy text-white">
        <div className="absolute inset-0 -z-10 bg-skyline lg:left-[48%] lg:[clip-path:polygon(17%_0,100%_0,100%_100%,0_100%)]">
          <div className="absolute inset-0 bg-navy lg:left-3 lg:[clip-path:polygon(17%_0,100%_0,100%_100%,0_100%)]">
            <HeroBackground refStr={home.heroPhoto} sizes="(min-width: 1024px) 52vw, 100vw" />
            <div className="absolute inset-0 bg-linear-to-r from-navy/95 via-navy/85 to-navy/65 lg:from-navy/35 lg:via-navy/10 lg:to-transparent" />
          </div>
        </div>
        <div className="container-pp">
          <div data-hero className="max-w-xl py-12 sm:py-16 lg:w-[47%] lg:py-18">
            {home.heroEyebrow && (
              <p className="flex items-center gap-3 text-[11px] font-bold uppercase tracking-[0.16em] text-leaf before:h-0.5 before:w-8 before:shrink-0 before:bg-skyline">
                {home.heroEyebrow}
              </p>
            )}
            <h1 className="mt-5 text-balance font-display text-[clamp(2.35rem,7vw,3.75rem)] font-bold leading-[1.04] tracking-[-.045em] lg:text-[clamp(3rem,4.5vw,4.25rem)]">
              {home.heroTitle}
            </h1>
            {home.heroSubtitle && (
              <p className="mt-5 max-w-lg text-base leading-relaxed text-white/85">
                {home.heroSubtitle}
              </p>
            )}
            <ul
              aria-label="Shopping options"
              className="mt-5 grid max-w-sm grid-cols-2 gap-2 sm:max-w-none sm:flex sm:flex-wrap lg:grid lg:max-w-sm xl:flex xl:max-w-none"
            >
              {HERO_CHIPS.map(({ icon: Icon, label }) => (
                <li
                  key={label}
                  className="flex items-center gap-1.5 rounded-full border border-leaf/25 bg-white/10 px-2.5 py-2 text-xs font-medium text-white"
                >
                  <Icon aria-hidden className="size-4 shrink-0 text-leaf" />
                  {label}
                </li>
              ))}
            </ul>
            <Link href={lh("/lots")} className="btn-primary group mt-7 min-h-13 px-6 text-base">
              {t("Shop all lots")}
              <ArrowRight
                aria-hidden
                className="ml-2 size-5 transition-transform motion-safe:group-hover:translate-x-1"
              />
            </Link>
            {home.heroLinks.length > 0 && (
              <div className="mt-6 flex flex-wrap gap-x-5 gap-y-2">
                {home.heroLinks.map((link, index) => (
                  <SmartLink
                    key={link.href + index}
                    href={link.href}
                    className="inline-flex min-h-7 items-center gap-1 text-xs font-semibold text-white hover:text-leaf"
                  >
                    {link.label}
                    <ArrowUpRight aria-hidden className="size-3.5 text-leaf" />
                  </SmartLink>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
      {home.stats.enabled && stats.length > 0 && (
        <section className="bg-white">
          <div
            className={`container-pp grid grid-cols-2 gap-y-4 py-4 text-center md:gap-y-0 ${STAT_COLS[stats.length]}`}
          >
            {stats.map(([number, label]) => (
              <div key={label} className="min-w-0 px-2">
                <p className="break-words font-display text-xl font-bold sm:text-2xl">{number}</p>
                <p className="text-xs text-muted">{label}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {units.map(renderUnit)}

      <SiteFaq page="home" />
      <HomeReviews business={settings.business} />
    </>
  );
}
