/** Remove supplier reference links from existing articles without replacing other CMS edits. */
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import posts from "../content/escalatewholesale-blog.json";
assert(process.env.DATABASE_URL?.startsWith("file:"), "Local content update only.");
const db = new PrismaClient();
const supplier = /https?:\/\/(?:www\.)?(?:truckloadliquidations\.com|smartsourcewholesale\.com)/i;
/** Preserve prose and internal links; remove only supplier references in the six imported posts. */
function clean(value: unknown): unknown {
  if (typeof value === "string")
    return value
      .replace(
        /\[([^\]]+)\]\(https?:\/\/(?:www\.)?(?:truckloadliquidations\.com|smartsourcewholesale\.com)[^)]*\)/gi,
        "$1",
      )
      .replace(
        /https?:\/\/(?:www\.)?(?:truckloadliquidations\.com|smartsourcewholesale\.com)[^\s<>"')]+/gi,
        "",
      )
      .replace("Sources and editorial notes", "Editorial notes");
  if (Array.isArray(value))
    return value
      .filter((x) => !(typeof x === "string" && supplier.test(x)))
      .map(clean)
      .filter(
        (x) =>
          !(
            x &&
            typeof x === "object" &&
            "type" in x &&
            x.type === "list" &&
            "items" in x &&
            Array.isArray(x.items) &&
            !x.items.length
          ),
      );
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value)
        .filter(([key]) => key !== "sources")
        .map(([key, x]) => [key, clean(x)]),
    );
  return value;
}
async function main() {
  const rows = await db.contentEntry.findMany({
    where: { type: "POST", slug: { in: posts.map((p) => p.slug) } },
  });
  await db.$transaction(
    rows.map((row) =>
      db.contentEntry.update({
        where: { id: row.id },
        data: {
          blocks: JSON.stringify(clean(JSON.parse(row.blocks))),
          meta: JSON.stringify(clean(JSON.parse(row.meta))),
        },
      }),
    ),
  );
  const faq = await db.siteSetting.findUnique({ where: { key: "faqs" } });
  if (faq)
    await db.siteSetting.update({
      where: { key: "faqs" },
      data: {
        value: faq.value.replace(
          "with source links and review dates on each article.",
          "with review dates on each article.",
        ),
      },
    });
  for (const row of await db.contentEntry.findMany({
    where: { type: "POST", slug: { in: posts.map((p) => p.slug) } },
  }))
    assert(!supplier.test(row.blocks + row.meta));
  console.log(
    `Removed supplier links from ${rows.length} local articles and verified their content and metadata.`,
  );
}
main()
  .catch(() => {
    console.error("Content cleanup failed.");
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
