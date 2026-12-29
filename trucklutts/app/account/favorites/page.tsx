/**
 * @file Customer account page for /account/favorites. It brings together the data and screen
 * sections used at this address; shared components handle the individual controls.
 */

import { prioritizeProducts } from "@/lib/product-priority";
import { BROWSE_PAGE_SIZE } from "@/lib/browse-config";
import Link from "next/link";
import { requireAccount } from "@/lib/auth";
import { db } from "@/lib/db";
import { LotCard } from "@/components/LotCard";
import { AccountShell } from "../AccountNav";
import { privateMetadataT } from "@/lib/seo";
import { Pager, pageCount, pageParam } from "@/components/ui/Pager";
import { getI18n } from "@/i18n/server";

const PER_PAGE = BROWSE_PAGE_SIZE;

/**
 * Builds the page title and information used by search results and shared links. It returns
 * metadata to the framework rather than adding visible page content.
 */
export const generateMetadata = () => privateMetadataT("Saved lots");

/**
 * Builds the favorites page from its current inputs and shared components. The returned screen is
 * displayed at this file's route.
 */
export default async function FavoritesPage({
  searchParams,
}: {
  searchParams: Promise<{ page?: string }>;
}) {
  const u = await requireAccount("/account/favorites");
  const { t, lh } = await getI18n();
  const total = await db.favorite.count({ where: { userId: u.id } });
  const page = pageParam((await searchParams).page, pageCount(total, PER_PAGE));
  const saved = await db.favorite.findMany({
    where: { userId: u.id },
    include: { lot: { include: { category: true, seller: true } } },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
  });
  const favorites = prioritizeProducts(saved, (favorite) => favorite.lot.id).slice(
    (page - 1) * PER_PAGE,
    page * PER_PAGE,
  );
  return (
    <AccountShell active="/account/favorites" title={t("Saved lots")}>
      <p className="mb-4 text-sm text-muted">
        {t("Lots you've saved. Buy them before they sell out.")}
      </p>
      {favorites.length === 0 ? (
        <p className="text-sm text-muted">
          {t("Save a lot to favourites to find it here.")}{" "}
          <Link href={lh("/lots")} className="font-semibold text-signal-dark">
            {t("Browse lots")}
          </Link>
        </p>
      ) : (
        <>
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {favorites.map((f) => (
              <LotCard key={f.id} lot={f.lot} />
            ))}
          </div>
          <Pager
            base="/account/favorites"
            page={page}
            perPage={PER_PAGE}
            total={total}
            noun="saved lots"
          />
        </>
      )}
    </AccountShell>
  );
}
