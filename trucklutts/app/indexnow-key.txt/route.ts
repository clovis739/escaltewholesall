/**
 * @file Responds to web requests at /indexnow-key.txt. IndexNow (Bing, Yandex, Seznam, Naver)
 * fetches this file to confirm that submissions made with INDEXNOW_KEY really come from this site.
 * scripts/indexnow-submit.mjs names this file as its keyLocation.
 */

export const dynamic = "force-dynamic";

/**
 * Returns the IndexNow key as plain text, or 404 while INDEXNOW_KEY is not set.
 */
export function GET() {
  const key = process.env.INDEXNOW_KEY?.trim();
  if (!key) return new Response("Not found", { status: 404 });
  return new Response(key, { headers: { "Content-Type": "text/plain; charset=utf-8" } });
}
