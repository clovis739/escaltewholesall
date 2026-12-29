/**
 * @file Responds to web requests at /social. This file returns a file, feed or data response
 * directly instead of rendering a normal website page.
 */

import { PAGE_SEO } from "@/content/page-seo";
import { catalog } from "@/data/truckloads";
import posts from "@/content/escalatewholesale-blog.json";
import { createSocialImage } from "@/lib/social-image";
import { getPublicLot } from "@/lib/storefront-products";
import { listingSeo } from "@/lib/catalog-seo";
import { money, purchasePrice } from "@/lib/format";
import { getTFor } from "@/i18n/server";

export const dynamic = "force-dynamic";
/**
 * Handles a GET request for saved products and social actions. The returned response is sent
 * directly to the browser or requesting service.
 */
export async function GET(request: Request) {
  const locale = "en";
  const t = await getTFor(locale);
  const path = new URL(request.url).searchParams.get("path") ?? "/";
  const product = /^\/lots\/[a-z0-9-]{1,200}$/.test(path)
    ? await getPublicLot(path.slice(6))
    : null;
  const post = posts.find((post) => path === `/blog/${post.slug}`);
  const category = catalog.categories.find((category) => path === `/c/${category.id}`);
  const editorial = PAGE_SEO[path];
  if (
    path.length > 220 ||
    (!product &&
      !post &&
      !category &&
      !editorial &&
      !/^\/(help|guides|legal|blog|p|c|collections|blog\/category)\/[a-z0-9-]+$/.test(path))
  )
    return new Response("Page not found", { status: 404 });
  const amount = product ? purchasePrice(product) : null;
  return createSocialImage({
    title: t(
      product?.title ??
        post?.title ??
        category?.name ??
        editorial?.title ??
        path.split("/").at(-1)!.replaceAll("-", " "),
    ),
    description: product
      ? listingSeo(product).description
      : post
        ? t(post.excerpt)
        : (editorial?.description ?? PAGE_SEO["/"].description),
    locale,
    label: "Wholesale inventory",
    price: amount ? `${money(amount, { locale })} per lot` : undefined,
  });
}
