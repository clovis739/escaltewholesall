/**
 * @file Provides the blog index interface used for journal articles. Parent pages pass in the
 * information to display; this file groups the related presentation and interaction code.
 */

import Link from "next/link";
import type { ContentArticle } from "@/lib/content";
import { blocksText } from "@/lib/blocks";
import { allPosts, blogCategories, categorySlug } from "@/lib/blog";
import { PostCard } from "./PostCard";
import { BlogSidebar } from "./BlogSidebar";
import { Pager, pageCount, pageParam } from "@/components/ui/Pager";
import { getI18n } from "@/i18n/server";

const PER_PAGE = 6;

/**
 * Builds the blog index part of the journal articles interface. The caller supplies its current
 * data and options; this function returns the content and controls displayed for that section.
 */
export async function BlogIndex({
  category,
  tag,
  q,
  page,
  basePath,
}: {
  category?: string;
  tag?: string;
  q?: string;
  page: number;
  basePath: string;
}) {
  const [all, categories, { t: tr, lh }] = await Promise.all([
    allPosts(),
    blogCategories(),
    getI18n(),
  ]);
  let posts: ContentArticle[] = all;
  if (category) posts = posts.filter((p) => p.category === category);
  if (tag) posts = posts.filter((p) => p.tags?.includes(tag));
  if (q) {
    const t = q.toLowerCase();
    posts = posts.filter((p) =>
      [p.title, p.excerpt, ...(p.tags ?? []), blocksText(p.blocks)]
        .join(" ")
        .toLowerCase()
        .includes(t),
    );
  }
  const filtered = !!(category || tag || q);
  const leadPost = !filtered ? (posts.find((post) => post.featured) ?? posts[0]) : undefined;
  const rest = leadPost ? posts.filter((post) => post.slug !== leadPost.slug) : posts;
  page = pageParam(page, pageCount(rest.length, PER_PAGE));
  const featured = page === 1 ? leadPost : undefined;
  const shown = rest.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  return (
    <>
      <section>
        <div className="container-pp py-8 sm:py-12">
          <nav className="mb-2 text-xs text-muted">
            <Link href={lh("/")} className="hover:underline">
              {tr("Home")}
            </Link>{" "}
            /{" "}
            <Link href={lh("/blog")} className="hover:underline">
              {tr("Blog")}
            </Link>
            {category && <> / {tr(category)}</>}
          </nav>
          <h1 className="break-words font-display text-3xl font-bold sm:text-5xl">
            {category
              ? tr(category)
              : tag
                ? `#${tr(tag)}`
                : q
                  ? tr("Search: “{q}”", { q })
                  : tr("The Escalate Journal")}
          </h1>
          <p className="mt-2 max-w-2xl text-ink/70">
            {filtered
              ? tr(posts.length === 1 ? "{n} article" : "{n} articles", { n: posts.length })
              : tr("Guides and market insights for buying and reselling liquidation inventory.")}
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link
              href={lh("/blog")}
              className={`rounded-full px-4 py-2 text-sm font-semibold ${!category ? "bg-ink text-white" : "bg-white"}`}
            >
              {tr("All articles")}
            </Link>
            {categories.map((c) => (
              <Link
                key={c}
                href={lh(`/blog/category/${categorySlug(c)}`)}
                className={`rounded-full px-4 py-2 text-sm font-semibold ${category === c ? "bg-ink text-white" : "bg-white"}`}
              >
                {tr(c)}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <div className="container-pp grid grid-cols-1 gap-10 py-8 sm:py-10 lg:grid-cols-[minmax(0,1fr)_280px] xl:grid-cols-[minmax(0,1fr)_300px]">
        <div className="min-w-0 space-y-8">
          {featured && <PostCard post={featured} size="lg" />}
          {shown.length > 0 ? (
            <>
              <h2 className="font-display text-xl font-bold">
                {tr(featured ? "Latest articles" : "Articles")}
              </h2>
              <div className="grid gap-6 sm:grid-cols-2">
                {shown.map((p) => (
                  <PostCard key={p.slug} post={p} />
                ))}
              </div>
            </>
          ) : (
            !featured && (
              <div className="card p-8 sm:p-12 text-center">
                <p className="font-display text-lg font-semibold">{tr("No articles found")}</p>
                <p className="mt-1 text-sm text-muted">
                  {tr("Try another topic or browse all articles.")}
                </p>
                <Link href={lh("/blog")} className="btn-primary mt-5">
                  {tr("All articles")}
                </Link>
              </div>
            )
          )}
          <Pager
            base={basePath}
            params={{ tag, q }}
            page={page}
            perPage={PER_PAGE}
            total={rest.length}
          />
        </div>
        <BlogSidebar activeCategory={category} activeTag={tag} />
      </div>
    </>
  );
}
