/**
 * @file Website page for /blog/category/[slug]. It brings together the data and screen sections
 * used at this address; shared components handle the individual controls.
 */

import { notFound } from "next/navigation";
import { BlogIndex } from "@/components/blog/BlogIndex";
import { categoryFromSlug } from "@/lib/blog";
import { JsonLd, breadcrumbJsonLd, pageMetadata } from "@/lib/seo";
import { getT } from "@/i18n/server";

type Params = Promise<{ slug: string }>;

/**
 * Builds the page title and information used by search results and shared links. It returns
 * metadata to the framework rather than adding visible page content.
 */
export async function generateMetadata({ params }: { params: Params }) {
  const { slug } = await params;
  const c = await categoryFromSlug(slug);
  if (!c) return { title: "Blog", robots: { index: false } };
  return pageMetadata({
    title: (await getT())("{category} — liquidation reselling blog", {
      category: (await getT())(c),
    }),
    description: (await getT())(
      "{category} from The Escalate Journal, the Escalate Wholesale blog for businesses that buy and resell liquidation pallets, truckloads and case packs.",
      { category: (await getT())(c) },
    ),
    path: `/blog/category/${slug}`,
  });
}

/**
 * Builds the blog category page from its current inputs and shared components. The returned screen
 * is displayed at this file's route.
 */
export default async function BlogCategoryPage({
  params,
  searchParams,
}: {
  params: Params;
  searchParams: Promise<{ page?: string }>;
}) {
  const { slug } = await params;
  const category = await categoryFromSlug(slug);
  if (!category) notFound();
  const { page } = await searchParams;
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "Home", path: "/" },
          { name: "Blog", path: "/blog" },
          { name: category, path: `/blog/category/${slug}` },
        ])}
      />
      <BlogIndex
        category={category}
        page={Math.max(1, Number(page) || 1)}
        basePath={`/blog/category/${slug}`}
      />
    </>
  );
}
