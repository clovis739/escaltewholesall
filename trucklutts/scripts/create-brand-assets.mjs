/**
 * @file Maintenance tool for create brand assets. It runs outside the customer interface; review
 * its inputs and file or database writes before using it on production data.
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import sharp from "sharp";

const directory = "public/images/brand";
await mkdir(directory, { recursive: true });
const art = JSON.parse(await readFile("content/brand-art.json", "utf8"));
/**
 * Provides the symbol step used by create brand assets.
 */

const symbol = (inverse = false) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${art.viewBox}"><rect width="80" height="80" rx="20" fill="${inverse ? "#fff" : "#041f4b"}"/><path d="${art.steps}" fill="${inverse ? "#004a80" : "#fff"}"/><path d="${art.arrow}" fill="#0ea5e9"/></svg>`;
const wordmark = (inverse = false) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="620" height="148" viewBox="0 0 620 148" role="img" aria-label="Escalate Wholesale">${symbol(inverse).replace("<svg ", '<svg x="4" y="8" width="132" height="132" ')}<g font-family="Arial,Helvetica,sans-serif" font-weight="700"><text x="158" y="90" font-size="106" letter-spacing="-5" fill="${inverse ? "#fff" : "#0f172a"}">Escalate</text><text x="163" y="133" font-size="33" letter-spacing="14" fill="${inverse ? "#94dfff" : "#0077cc"}">WHOLESALE</text></g></svg>`;
await writeFile(`${directory}/mark.svg`, symbol());
await writeFile(`${directory}/logo.svg`, wordmark());
await writeFile(`${directory}/logo-inverse.svg`, wordmark(true));
await writeFile("app/icon.svg", symbol());
// White-tile mark for the navy email header.
await sharp(Buffer.from(symbol(true)), { density: 288 })
  .resize(184, 184)
  .png()
  .toFile(`${directory}/mark-inverse.png`);
await sharp(Buffer.from(wordmark())).resize(1240, 296).png().toFile(`${directory}/logo.png`);
await sharp(Buffer.from(wordmark(true)))
  .resize(1240, 296)
  .png()
  .toFile(`${directory}/logo-inverse.png`);
for (const size of [32, 48, 180, 192, 512]) {
  await sharp(Buffer.from(symbol()))
    .resize(size, size)
    .png()
    .toFile(`${directory}/icon-${size}.png`);
}
await sharp(Buffer.from(symbol())).resize(180, 180).png().toFile("app/apple-icon.png");
const sizes = [16, 32, 48];
const pngs = await Promise.all(
  sizes.map((size) => sharp(Buffer.from(symbol())).resize(size, size).png().toBuffer()),
);
const header = Buffer.alloc(6 + 16 * sizes.length);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
for (const [i, size] of sizes.entries()) {
  const entry = 6 + i * 16;
  header[entry] = size;
  header[entry + 1] = size;
  header.writeUInt16LE(1, entry + 4);
  header.writeUInt16LE(32, entry + 6);
  header.writeUInt32LE(pngs[i].length, entry + 8);
  header.writeUInt32LE(offset, entry + 12);
  offset += pngs[i].length;
}
await writeFile("app/favicon.ico", Buffer.concat([header, ...pngs]));
console.log("Created SVG/PNG wordmarks, stepped E mark, favicon, Apple and app icons.");
