/**
 * @file Provides the manifest interface used for manifest. Parent pages pass in the information to
 * display; this file groups the related presentation and interaction code.
 */

import type { MetadataRoute } from "next";
import { getBrand } from "@/lib/brand";
import { BRAND_DESCRIPTION } from "@/content/page-seo";

/**
 * Provides the manifest step used by manifest.
 */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  return {
    name: await getBrand(),
    short_name: "Escalate",
    description: BRAND_DESCRIPTION,
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#ffffff",
    theme_color: "#0f172a",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/images/brand/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/images/brand/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
