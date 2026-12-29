/**
 * @file Checks seo during local maintenance. Read the setup and cleanup steps before running it;
 * these scripts are not executed when customers browse the site.
 */

import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import sharp from "sharp";

const base = process.env.VERIFY_BASE_URL || "http://127.0.0.1:3000";
const catalog = JSON.parse(await readFile("data/truckloads/catalog.json", "utf8"));
const posts = JSON.parse(await readFile("content/novastock-blog.json", "utf8"));
/**
 * Provides the decode step used by verify seo.
 */
const decode = (text) =>
  text.replaceAll("&amp;", "&").replaceAll("&quot;", '"').replaceAll("&#x27;", "'");
/**
 * Provides the attribute step used by verify seo.
 */
const attribute = (tag, name) => decode(tag.match(new RegExp(`${name}="([^"]*)"`))?.[1] ?? "");
/**
 * Provides the meta step used by verify seo.
 */
const meta = (html, name) =>
  [...html.matchAll(/<meta\b[^>]*>/g)]
    .map((match) => match[0])
    .filter((tag) => attribute(tag, "name") === name || attribute(tag, "property") === name)
    .map((tag) => attribute(tag, "content"))
    .at(-1);
/**
 * Provides the canonical step used by verify seo.
 */
const canonical = (html) =>
  [...html.matchAll(/<link\b[^>]*>/g)]
    .map((match) => match[0])
    .filter((tag) => attribute(tag, "rel") === "canonical")
    .map((tag) => attribute(tag, "href"))
    .at(-1);
/**
 * Provides the structured step used by verify seo.
 */
const structured = (html) =>
  [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].flatMap((match) =>
    JSON.parse(match[1]),
  );
/**
 * Provides the html at step used by verify seo.
 */
const htmlAt = async (path) => {
  const response = await fetch(base + path);
  assert.equal(response.status, 200, path);
  return response.text();
};
const routes = [
  "/",
  "/lots",
  "/truckloads",
  "/pallets",
  "/categories",
  "/about",
  "/contact",
  "/shipping",
  "/how-to-buy",
  "/how-it-works",
  "/blog",
  "/guides",
  "/help",
  "/site-map",
  ...catalog.categories.map((category) => `/c/${category.id}`),
  ...catalog.products.map((product) => `/lots/${product.slug}`),
  ...posts.map((post) => `/blog/${post.slug}`),
];
const titles = new Set();
for (const path of routes) {
  const html = await htmlAt(path);
  const title = decode(html.match(/<title>(.*?)<\/title>/s)?.[1] ?? "");
  assert(title && !titles.has(title), `Missing or duplicate title ${path}: ${title}`);
  titles.add(title);
  assert(meta(html, "description")?.length >= 50, `Missing description ${path}`);
  assert.equal(
    new URL(canonical(html)).pathname,
    path,
    `Wrong canonical ${path}: ${canonical(html)}`,
  );
  for (const key of [
    "og:title",
    "og:description",
    "og:url",
    "og:image",
    "twitter:title",
    "twitter:description",
    "twitter:image",
  ])
    assert(meta(html, key), `Missing ${key} ${path}`);
  assert.equal(meta(html, "twitter:card"), "summary_large_image");
  assert(meta(html, "og:image:alt"), `Missing social image alt ${path}`);
  const data = structured(html);
  const organization = data.find((item) => item["@type"] === "OnlineStore");
  assert(organization && !organization.address, `Invented organization address ${path}`);
  assert(!organization.aggregateRating);
  const product = catalog.products.find((product) => path === `/lots/${product.slug}`);
  if (product) {
    const schema = data.find((item) => item["@type"] === "Product");
    assert(schema && schema.image.length === product.images.length);
    if (!product.primary_offer_id) assert(!schema.offers, `Invented fixed offer ${path}`);
    if (schema.offers) assert(Number(schema.offers.price) > 0);
  }
  if (path.startsWith("/blog/")) {
    const article = data.find((item) => item["@type"] === "BlogPosting");
    assert(article?.citation?.length >= 2);
    assert.equal(meta(html, "og:type"), "article");
    assert(!html.includes("images.unsplash.com"));
  }
}
for (const path of ["/login", "/register", "/search", "/quote", "/pro"]) {
  const html = await htmlAt(path);
  assert(meta(html, "robots")?.includes("noindex"), `Private/template route indexed: ${path}`);
}
const legacyLocation = await fetch(base + "/liquidation-pallets-columbus-ohio", {
  redirect: "manual",
});
assert.equal(legacyLocation.status, 308);
assert(legacyLocation.headers.get("location")?.endsWith("/truckloads"));
for (const path of [
  "/opengraph-image",
  "/social?path=%2Fblog",
  `/social?path=${encodeURIComponent(`/blog/${posts[0].slug}`)}`,
  "/social?path=%2Flots%2Fssw-amazon-lpn-shoes",
]) {
  const response = await fetch(base + path);
  assert.equal(response.status, 200, path);
  const info = await sharp(Buffer.from(await response.arrayBuffer())).metadata();
  assert.equal(info.width, 1200);
  assert.equal(info.height, 630);
}
for (const path of [
  "/favicon.ico",
  "/icon.svg",
  "/apple-icon.png",
  "/logo.png",
  "/images/brand/logo.svg",
  "/images/brand/logo-inverse.svg",
])
  assert.equal((await fetch(base + path)).status, 200, path);
const sitemap = await (await fetch(base + "/sitemap.xml")).text();
for (const post of posts) assert(sitemap.includes(`/blog/${post.slug}`));
for (const product of catalog.products) assert(sitemap.includes(`/lots/${product.slug}`));
assert(sitemap.includes("image:image"));
assert(!sitemap.includes("/liquidation-pallets-columbus-ohio"));
const llms = await (await fetch(base + "/llms.txt")).text();
assert(llms.includes("98 distinct products"));
assert(!llms.includes("every lot is owned by us"));
for (const post of posts) assert(llms.includes(post.slug));
const feed = await (await fetch(base + "/feed.xml")).text();
assert.equal((feed.match(/<item>/g) ?? []).length, posts.length);
const robots = await (await fetch(base + "/robots.txt")).text();
assert(robots.includes("OAI-SearchBot") && robots.includes("sitemap.xml"));
console.log(
  `Verified unique metadata on ${routes.length} pages, ${catalog.products.length} Product schemas, ${posts.length} sourced articles, social images, icons, sitemap, robots, llms.txt and RSS.`,
);
