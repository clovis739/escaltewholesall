/**
 * @file Responds to web requests at /media/lots/[file]. This file returns a file, feed or data
 * response directly instead of rendering a normal website page.
 */

import { readFile } from "node:fs/promises";
import path from "node:path";
import { FILE_NAME, UPLOAD_DIR } from "@/lib/uploads";

const TYPES = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;

/**
 * Handles a GET request for inventory listings. The returned response is sent directly to the
 * browser or requesting service.
 */
export async function GET(_req: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (!FILE_NAME.test(file)) return new Response("Not found", { status: 404 });
  try {
    const body = await readFile(path.join(UPLOAD_DIR, file));
    const ext = file.split(".").pop() as keyof typeof TYPES;
    return new Response(new Uint8Array(body), {
      headers: {
        "Content-Type": TYPES[ext],
        "Cache-Control": "public, max-age=31536000, immutable",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Not found", { status: 404 });
  }
}
