/**
 * @file Responds to web requests at /logo.png. This file returns a file, feed or data response
 * directly instead of rendering a normal website page.
 */

import { readFile } from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-static";
/**
 * Handles a GET request for route. The returned response is sent directly to the browser or
 * requesting service.
 */
export async function GET() {
  const image = await readFile(path.join(process.cwd(), "public/images/brand/icon-512.png"));
  return new Response(image, {
    headers: { "Content-Type": "image/png", "Cache-Control": "public, max-age=86400" },
  });
}
