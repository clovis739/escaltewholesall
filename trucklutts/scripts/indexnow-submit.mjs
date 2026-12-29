/**
 * Tells Bing (and the other IndexNow engines: Yandex, Seznam, Naver) about new or changed pages, so
 * they are recrawled within hours instead of days. Google does not use IndexNow; it reads the
 * sitemap submitted in Search Console.
 *
 * Usage:
 *   INDEXNOW_KEY=<key> node scripts/indexnow-submit.mjs https://escalatewholesale.com            # every sitemap URL
 *   INDEXNOW_KEY=<key> node scripts/indexnow-submit.mjs https://escalatewholesale.com /lots/x /c/y  # only these paths
 *
 * The same INDEXNOW_KEY must be set on the live site, which serves it at /indexnow-key.txt. Make a
 * key once with: node -e "console.log(crypto.randomUUID().replaceAll('-',''))"
 */

const [, , siteArg, ...paths] = process.argv;
const key = process.env.INDEXNOW_KEY?.trim();
if (!siteArg || !key) {
  console.error("Usage: INDEXNOW_KEY=<key> node scripts/indexnow-submit.mjs <site URL> [paths…]");
  process.exit(1);
}
const site = new URL(siteArg).origin;
const keyLocation = `${site}/indexnow-key.txt`;

const served = await fetch(keyLocation).then((r) => (r.ok ? r.text() : ""));
if (served.trim() !== key) {
  console.error(`${keyLocation} does not return this key. Set INDEXNOW_KEY on the live site first.`);
  process.exit(1);
}

let urls = paths.map((p) => new URL(p, site).href);
if (!urls.length) {
  const xml = await fetch(`${site}/sitemap.xml`).then((r) => r.text());
  urls = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].trim());
}
urls = [...new Set(urls)].filter((u) => new URL(u).origin === site);

// IndexNow accepts up to 10,000 URLs per request.
for (let i = 0; i < urls.length; i += 10000) {
  const urlList = urls.slice(i, i + 10000);
  const res = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST",
    headers: { "Content-Type": "application/json; charset=utf-8" },
    body: JSON.stringify({ host: new URL(site).host, key, keyLocation, urlList }),
  });
  // 200 = accepted, 202 = accepted and key check pending.
  console.log(`${urlList.length} URLs → HTTP ${res.status} ${res.statusText}`);
  if (!res.ok && res.status !== 202) process.exit(1);
}
