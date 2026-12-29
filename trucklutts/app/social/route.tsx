/**
 * @file Responds to web requests at /social. This file returns a file, feed or data response
 * directly instead of rendering a normal website page.
 */

import { PAGE_SEO } from "@/content/page-seo";
import { catalog } from "@/data/truckloads";
import posts from "@/content/novastock-blog.json";
import { createSocialImage } from "@/lib/social-image";
import { catalogPurchasePrice } from "@/lib/catalog-purchase";
import { money } from "@/lib/format";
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
  const product = catalog.products.find((product) => path === `/lots/${product.slug}`);
  const post = posts.find((post) => path === `/blog/${post.slug}`);
  const category = catalog.categories.find((category) => path === `/c/${category.id}`);
  const editorial = PAGE_SEO[path];
  if (
    path.length > 220 ||
    (!product &&
      !post &&
      !category &&
      !editorial &&
      !/^\/(help|guides|legal|blog\/category)\/[a-z0-9-]+$/.test(path))
  )
    return new Response("Page not found", { status: 404 });
  const amount = product ? catalogPurchasePrice(product, catalog.offers) : null;
  return createSocialImage({
    title: t(
      product?.name ??
        post?.title ??
        category?.name ??
        editorial?.title ??
        path.split("/").at(-1)!.replaceAll("-", " "),
    ),
    description: product
      ? t(product.description)
      : post
        ? t(post.excerpt)
        : "Wholesale inventory, product images, published shipping origins and USD prices.",
    locale,
    label: "Wholesale inventory",
    price: amount ? `${money(amount, { locale })} per lot` : undefined,
  });
}
