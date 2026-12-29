/**
 * @file Responds to web requests at /feed.xml. This file returns a file, feed or data response
 * directly instead of rendering a normal website page.
 */

import { getPublishedPosts } from "@/lib/content";
import { SEO_ORIGIN } from "@/content/page-seo";

/**
 * Provides the xml step used by route.
 */
const xml = (text: string) =>
  text
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
export const dynamic = "force-dynamic";
/**
 * Handles a GET request for route. The returned response is sent directly to the browser or
 * requesting service.
 */
export async function GET() {
  const base = SEO_ORIGIN;
  const posts = (await getPublishedPosts()).filter(post => !post.meta.noindex);
  const items = posts
    .map(
      (post) =>
        `<item><title>${xml(post.title)}</title><link>${base}/blog/${post.slug}</link><guid isPermaLink="true">${base}/blog/${post.slug}</guid><description>${xml(post.excerpt)}</description>${post.date ? `<pubDate>${new Date(`${post.date}T12:00:00Z`).toUTCString()}</pubDate>` : ""}</item>`,
    )
    .join("");
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel><title>The Escalate Journal</title><link>${base}/blog</link><description>Original wholesale inventory buying guides from Escalate Wholesale.</description><language>en-us</language><atom:link href="${base}/feed.xml" rel="self" type="application/rss+xml"/>${items}</channel></rss>`,
    {
      headers: {
        "Content-Type": "application/rss+xml; charset=utf-8",
        "Cache-Control": "public, max-age=300",
      },
    },
  );
}
