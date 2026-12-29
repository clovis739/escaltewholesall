/**
 * @file Responds to web requests at /merchant-feed.xml. This file returns a file, feed or data
 * response directly instead of rendering a normal website page.
 */

import { SEO_ORIGIN } from "@/content/page-seo";
import { db } from "@/lib/db";
import { getSetting } from "@/lib/settings";
import { getProductById } from "@/data/truckloads";
import { lotGuide } from "@/lib/lot-copy";
import { buildMerchantFeed } from "@/lib/merchant-feed";

/**
 * Scheduled-fetch RSS feed. Shipping rates and tax remain configured in Merchant Center.
 */
export const dynamic = "force-dynamic";

/**
 * Handles a GET request for route. The returned response is sent directly to the browser or
 * requesting service.
 */
export async function GET() {
  const base = SEO_ORIGIN;
  const [lots, business] = await Promise.all([
    db.lot.findMany({
      where: { status: "ACTIVE", available: { gt: 0 }, priceCents: { gt: 0 }, quoteOnly: false },
      include: { category: true, subcategory: true },
      orderBy: { sku: "asc" },
    }),
    getSetting("business"),
  ]);
  const feed = buildMerchantFeed(
    lots.map((lot) => {
      const product = lot.catalogProductId ? getProductById(lot.catalogProductId) : null;
      return {
        ...lot,
        description: lotGuide(product, lot.description)?.description ?? lot.description,
      };
    }),
    base,
    business.name,
  );
  return new Response(feed.body, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "X-Robots-Tag": "noindex",
      "Cache-Control": "no-store",
      "X-Feed-Products": String(feed.listed),
    },
  });
}
