/**
 * @file Website page for /site-map. It brings together the data and screen sections used at this
 * address; shared components handle the individual controls.
 */

import { TranslatedText } from "@/components/TranslatedText";
import Link from "next/link";
import { db } from "@/lib/db";
import { COLLECTIONS } from "@/lib/collections";

import { getLegalPages, getPublishedGuides } from "@/lib/content";
import { getI18n } from "@/i18n/server";
import { pageMetadata } from "@/lib/seo";
import { getBrand } from "@/lib/brand";

/**
 * Builds the page title and information used by search results and shared links. It returns
 * metadata to the framework rather than adding visible page content.
 */
export const generateMetadata = () =>
  pageMetadata({
    title: "Site map",
    description:
      "Every public section of Escalate Wholesale on one page: lots by sale type, size and category, collections, buying guides, help articles, the blog and policies.",
    path: "/site-map",
  });
export const dynamic = "force-dynamic";

/**
 * Builds the site map page from its current inputs and shared components. The returned screen is
 * displayed at this file's route.
 */
export default async function SiteMap() {
  const brand = await getBrand();
  const { t, lh } = await getI18n();
  const [LEGAL, GUIDES] = await Promise.all([getLegalPages(), getPublishedGuides()]);
  const [categories] = await Promise.all([
    db.category.findMany({
      where: { hidden: false },
      orderBy: [{ position: "asc" }, { name: "asc" }],
      include: { subcategories: { orderBy: [{ position: "asc" }, { name: "asc" }] } },
    }),
  ]);
  const groups: [string, [string, string][]][] = [
    [
      "Shop",
      [
        ["Truckloads", "/truckloads"],
        ["Pallets", "/pallets"],
        ["Case packs", "/case-packs"],
        ["All lots", "/lots"],
        ["Categories", "/categories"],
        ["New arrivals", "/new"],
        ["Trending", "/trending"],
        ["Collections", "/collections"],
      ],
    ],
    [
      "Buyers",
      [
        ["How to order", "/how-to-buy"],
        ["Cart", "/cart"],
        ["Orders", "/orders"],
        ["Saved lots", "/account/favorites"],
        ["Account", "/account"],
        ["Business verification", "/account/verification"],
        ["Refer a business", "/account/referrals"],
      ],
    ],
    [
      "Programs",
      [
        [`${brand} Pro`, "/pro"],
        ["Volume buyers", "/volume-buyers"],
        ["Affiliates", "/affiliates"],
        ["Warehouse Days", "/events"],
        ["Integrations", "/integrations"],
      ],
    ],
    [
      "Learn",
      [
        ["How it works", "/how-it-works"],
        ["Help center", "/help"],
        ["The Escalate Journal", "/blog"],
        ["Market reports", "/reports"],
        ["Guides", "/guides"],
        ...GUIDES.map((g) => [g.title, `/guides/${g.slug}`] as [string, string]),
      ],
    ],
    [
      "Company",
      [
        ["About", "/about"],
        ["Shipping information", "/shipping"],
        ["Contact", "/contact"],
        ...LEGAL.map((l) => [l.title, `/legal/${l.slug}`] as [string, string]),
      ],
    ],
    ["Collections", COLLECTIONS.map((c) => [c.title, `/collections/${c.slug}`])],
  ];
  return (
    <div className="container-pp py-10">
      <h1 className="mb-8 font-display text-3xl font-bold">
        <TranslatedText text={"Site map"} />
      </h1>
      <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
        {groups.map(([title, links]) => (
          <section key={title}>
            <h2 className="label">{t(title)}</h2>
            <ul className="space-y-1.5 text-sm">
              {links.map(([l, h]) => (
                <li key={h}>
                  <Link href={lh(h)} className="hover:underline">
                    {t(l)}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <section className="sm:col-span-2 lg:col-span-4">
          <h2 className="label">
            <TranslatedText text={"Categories"} />
          </h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((c) => (
              <ul key={c.id} className="space-y-1 text-sm">
                <li>
                  <Link href={lh(`/c/${c.slug}`)} className="font-semibold hover:underline">
                    {t(c.name)}
                  </Link>
                </li>
                {c.subcategories.map((s) => (
                  <li key={s.id}>
                    <Link
                      href={lh(`/lots?category=${c.slug}&sub=${s.slug}`)}
                      className="text-ink/75 hover:underline"
                    >
                      {t(s.name)}
                    </Link>
                  </li>
                ))}
              </ul>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}
