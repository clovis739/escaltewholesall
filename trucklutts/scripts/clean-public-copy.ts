/**
 * @file Maintenance tool for clean public copy. It runs outside the customer interface; review its
 * inputs and file or database writes before using it on production data.
 */

import fs from "node:fs/promises";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

// Keep source identifiers, URLs and image-approval flags intact; update presentation copy only.
function clean(text: string) {
  return text
    .replace(/\bSamples\b/g, "Products")
    .replace(/\bsamples\b/g, "products")
    .replace(/\bSample\b/g, "Product")
    .replace(/\bsample\b/g, "product")
    .replace(/\bde muestra\b/gi, "del producto")
    .replace(/\bmuestras\b/gi, "productos")
    .replace(
      "Photos are supplier products. Some are individual product examples; actual contents vary and should be confirmed before ordering.",
      "Photos show the supplier's published inventory. Confirm the current shipment contents before ordering.",
    );
}
const skip =
  /^(id|slug|url|href|src|sourceSrc|local_path|filename|file_name|sha256|usage_status|visual_role|source_url|source_image_url|download_url|key)$/i;
/**
 * Provides the walk step used by clean public copy.
 */
function walk(value: unknown): unknown {
  if (typeof value === "string") return /^(https?:|\/|data:)/.test(value) ? value : clean(value);
  if (Array.isArray(value)) return value.map(walk);
  if (value && typeof value === "object")
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [clean(key), skip.test(key) ? item : walk(item)]),
    );
  return value;
}
/**
 * Provides the files step used by clean public copy.
 */
async function files(dir: string): Promise<string[]> {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  return (
    await Promise.all(
      entries.map((entry) =>
        entry.isDirectory() ? files(path.join(dir, entry.name)) : path.join(dir, entry.name),
      ),
    )
  ).flat();
}
/**
 * Runs this file's clean public copy maintenance workflow. Setup, processing and cleanup belong
 * here so the operation can be followed from one entry point. Its database work changes saved site
 * setting, inventory lot, page or article, image-library records.
 */
async function main() {
  let changed = 0;
  for (const dir of ["app", "components", "lib", "content", "i18n"])
    for (const file of await files(dir)) {
      if (!/\.(tsx?|json)$/.test(file)) continue;
      const raw = await fs.readFile(file, "utf8");
      const updated = file.endsWith(".json")
        ? JSON.stringify(walk(JSON.parse(raw)), null, 2) + "\n"
        : clean(raw);
      if (raw !== updated && clean(raw) !== raw) {
        await fs.writeFile(file, updated);
        changed++;
      }
    }
  const catalogFile = "data/truckloads/catalog.json";
  const catalog = JSON.parse(await fs.readFile(catalogFile, "utf8"));
  await fs.writeFile(catalogFile, JSON.stringify(walk(catalog), null, 2) + "\n");
  const db = new PrismaClient();
  try {
    const settings = await db.siteSetting.findMany({
      where: { NOT: { key: { startsWith: "pref." } } },
    });
    const lots = await db.lot.findMany({ select: { id: true, title: true, description: true } });
    const content = await db.contentEntry.findMany();
    const media = await db.media.findMany({ select: { id: true, alt: true } });
    await fs.mkdir(".tmp", { recursive: true });
    await fs.writeFile(
      `.tmp/public-copy-backup-${Date.now()}.json`,
      JSON.stringify({ settings, lots, content, media }),
    );
    for (const row of settings) {
      try {
        const value = JSON.stringify(walk(JSON.parse(row.value)));
        if (value !== row.value)
          await db.siteSetting.update({ where: { key: row.key }, data: { value } });
      } catch {
        /* leave non-JSON preferences alone */
      }
    }
    for (const lot of lots)
      if (clean(lot.title) !== lot.title || clean(lot.description) !== lot.description)
        await db.lot.update({
          where: { id: lot.id },
          data: { title: clean(lot.title), description: clean(lot.description) },
        });
    for (const row of content)
      await db.contentEntry.update({
        where: { id: row.id },
        data: {
          title: clean(row.title),
          excerpt: clean(row.excerpt),
          category: clean(row.category),
          tags: JSON.stringify(walk(JSON.parse(row.tags))),
          blocks: JSON.stringify(walk(JSON.parse(row.blocks))),
          meta: JSON.stringify(walk(JSON.parse(row.meta))),
        },
      });
    for (const row of media)
      if (clean(row.alt) !== row.alt)
        await db.media.update({ where: { id: row.id }, data: { alt: clean(row.alt) } });
    console.log(
      `Updated presentation copy in ${changed} source files and saved CMS/catalogue content. Source identifiers, prices and image files preserved.`,
    );
  } finally {
    await db.$disconnect();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
