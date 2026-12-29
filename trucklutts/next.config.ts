/**
 * @file Configures the website server's redirects, response headers and framework options. These
 * settings affect how requests reach the application rather than the content customers edit in the
 * CMS.
 */

import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Publish only this non-secret flag so server, client and middleware agree on preview mode.
  env: { CATALOG_PREVIEW: process.env.CATALOG_PREVIEW === "1" ? "1" : "0" },
  outputFileTracingIncludes:
    process.env.CATALOG_PREVIEW === "1" ? { "/*": ["./prisma/netlify-preview.db"] } : undefined,
  distDir: process.env.NOVASTOCK_BUILD_DIR || ".next",
  poweredByHeader: false,
  serverExternalPackages: ["bcryptjs"],
  // The Tencent server (which sets NEXT_BUILD_CPUS) builds inside a 1.2 GB memory cap, and the type
  // check pushed it over that cap. GitHub Actions type-checks every commit before it reaches the
  // server, so the server build skips that step. Every other build still type-checks.
  typescript: { ignoreBuildErrors: Boolean(process.env.NEXT_BUILD_CPUS) },
  experimental: {
    authInterrupts: true,
    serverActions: { bodySizeLimit: "40mb" },
    // The Tencent server sets NEXT_BUILD_CPUS=1 so a build cannot starve the live sites on 2 GB.
    ...(process.env.NEXT_BUILD_CPUS ? { cpus: Number(process.env.NEXT_BUILD_CPUS) } : {}),
  },
  /**
   * Provides the redirects step used by next.config.
   */
  async redirects() {
    return [
      {
        source: "/blog/sample-photos-vs-shipment-manifests",
        destination: "/blog/product-photos-vs-shipment-manifests",
        permanent: true,
      },
      {
        source: "/es/blog/sample-photos-vs-shipment-manifests",
        destination: "/es/blog/product-photos-vs-shipment-manifests",
        permanent: true,
      },
      { source: "/Homepage", destination: "/", permanent: true },
      { source: "/sell/:path*", destination: "/contact", permanent: true },
      { source: "/sellers/:path*", destination: "/about", permanent: true },
      { source: "/auctions/:path*", destination: "/lots", permanent: true },
      { source: "/buy-now", destination: "/lots", permanent: true },
      { source: "/liquidation-pallets-columbus-ohio", destination: "/truckloads", permanent: true },
    ];
  },
  /**
   * Provides the headers step used by next.config.
   */
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "SAMEORIGIN" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          ...(process.env.CATALOG_PREVIEW === "1"
            ? [{ key: "X-Robots-Tag", value: "noindex, nofollow" }]
            : []),
        ],
      },
      {
        source: "/images/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=86400, stale-while-revalidate=604800" },
        ],
      },
      {
        source: "/dashboard/:path*",
        headers: [
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
};
export default nextConfig;
