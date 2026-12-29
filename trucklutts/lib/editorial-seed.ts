/**
 * @file Shared helpers for editorial seed. Pages and server operations reuse this module to keep
 * the corresponding behavior in one place.
 */

import type { PrismaClient } from "@prisma/client";
import posts from "../content/escalatewholesale-blog.json";
import { PAGE_SEO, BRAND_DESCRIPTION } from "../content/page-seo";
import { blocksSchema } from "./blocks";
import { SETTINGS_SCHEMAS } from "./settings-schema";

/**
 * Idempotently publish the site's own editorial content without resetting owner settings.
 */
export async function seedEditorial(db: PrismaClient) {
  for (const post of posts) {
    const blocks = blocksSchema.parse(post.blocks);
    const data = {
      title: post.title,
      excerpt: post.excerpt,
      category: post.category,
      author: "team",
      tags: JSON.stringify(post.tags),
      blocks: JSON.stringify(blocks),
      meta: JSON.stringify(post.meta),
      status: "PUBLISHED",
      publishedAt: new Date(`${post.meta.date}T12:00:00Z`),
    };
    await db.contentEntry.upsert({
      where: { type_slug: { type: "POST", slug: post.slug } },
      create: { type: "POST", slug: post.slug, ...data },
      update: data,
    });
  }
  const rows = await db.siteSetting.findMany({
    where: { key: { in: ["seo", "home", "navigation", "faqs"] } },
  });
  for (const row of rows) {
    const value = JSON.parse(row.value);
    if (row.key === "seo")
      Object.assign(value, {
        defaultTitle: PAGE_SEO["/"].title,
        titleTemplate: "%s | Escalate Wholesale",
        defaultDescription: BRAND_DESCRIPTION,
        ogImage: "/social?path=%2F",
      });
    if (row.key === "home")
      value.sections.blog = {
        enabled: true,
        title: "The Escalate Journal",
        subtitle: "Practical guides to wholesale inventory, pricing and delivery.",
      };
    if (row.key === "navigation") {
      if (!value.header.some((link: { href: string }) => link.href === "/blog"))
        value.header.push({ label: "Journal", href: "/blog" });
      const column = value.footerColumns.find(
        (column: { title: string }) => column.title === "Buyers",
      );
      if (column && !column.links.some((link: { href: string }) => link.href === "/blog"))
        column.links.push({ label: "Buying guides & journal", href: "/blog" });
    }
    if (row.key === "faqs")
      value.blog = {
        ...value.blog,
        items: [
          {
            q: "What are these articles based on?",
            a: "Escalate's editorial team summarizes public supplier program information, with review dates on each article.",
          },
          {
            q: "Do product images guarantee specific contents?",
            a: "No. Product galleries illustrate source programs. Use current shipment details or a shipment-specific manifest when exact contents matter.",
          },
          {
            q: "Why do some products show a unit price?",
            a: "Some programs are priced per piece, pair or pallet. A final load total is calculated only when an exact order quantity is available.",
          },
        ],
      };
    const schema = SETTINGS_SCHEMAS[row.key as keyof typeof SETTINGS_SCHEMAS];
    await db.siteSetting.update({
      where: { key: row.key },
      data: { value: JSON.stringify(schema.parse(value)) },
    });
  }
  console.log(
    `Published ${posts.length} original Escalate articles and updated brand, SEO and journal settings.`,
  );
}
