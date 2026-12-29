/**
 * @file Maintenance tool for prepare image review. It runs outside the customer interface; review
 * its inputs and file or database writes before using it on production data.
 */

import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import os from "node:os";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const manifestPath = path.join(root, "data/truckloads/image-manifest.json");
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
const reviewDir = path.join(os.tmpdir(), "truckload-image-review");
await mkdir(reviewDir, { recursive: true });
/**
 * Provides the escape xml step used by prepare image review.
 */
const escapeXml = (text) =>
  text.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
const perSheet = 30;
const cellWidth = 320;
const cellHeight = 280;

for (let start = 0; start < manifest.images.length; start += perSheet) {
  const overlays = [];
  const batch = manifest.images.slice(start, start + perSheet);
  for (const [offset, image] of batch.entries()) {
    const filename = path.join(root, "public", image.local_url.replace(/^\//, ""));
    const metadata = await sharp(filename).metadata();
    image.width = metadata.width;
    image.height = metadata.height;
    image.format = metadata.format;
    image.review_number = start + offset + 1;
    const thumb = await sharp(filename)
      .rotate()
      .resize(308, 218, { fit: "inside", withoutEnlargement: true })
      .flatten({ background: "#fff" })
      .png()
      .toBuffer({ resolveWithObject: true });
    const left = (offset % 5) * cellWidth;
    const top = Math.floor(offset / 5) * cellHeight;
    overlays.push({
      input: thumb.data,
      left: left + Math.round((cellWidth - thumb.info.width) / 2),
      top: top + 2,
    });
    const words = image.product_id.split("-");
    const lines = [""];
    for (const word of words) {
      if ((lines.at(-1) + word).length > 35) lines.push("");
      lines[lines.length - 1] += (lines.at(-1) ? " " : "") + word;
    }
    const label = `<svg width="320" height="60"><rect width="320" height="60" fill="#eef2f6"/><text x="8" y="17" font-size="15" font-family="Arial" font-weight="bold">${image.review_number}. Gallery ${image.gallery_order}</text>${lines
      .slice(0, 2)
      .map(
        (line, index) =>
          `<text x="8" y="${34 + index * 16}" font-size="12" font-family="Arial">${escapeXml(line)}</text>`,
      )
      .join("")}</svg>`;
    overlays.push({ input: Buffer.from(label), left, top: top + 220 });
  }
  const sheet = path.join(reviewDir, `sheet-${String(start / perSheet + 1).padStart(2, "0")}.jpg`);
  await sharp({
    create: {
      width: 1600,
      height: Math.ceil(batch.length / 5) * cellHeight,
      channels: 3,
      background: "#fff",
    },
  })
    .composite(overlays)
    .jpeg({ quality: 90 })
    .toFile(sheet);
  console.log(sheet);
}

await writeFile(manifestPath, JSON.stringify(manifest, null, 2) + "\n");
console.log(`Decoded ${manifest.images.length} images and recorded dimensions.`);
