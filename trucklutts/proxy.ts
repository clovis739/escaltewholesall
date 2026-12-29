/**
 * @file Checks incoming requests before a page is rendered. It handles language routing, basic
 * session gates and maintenance responses; final staff authorization remains with the server-side
 * database checks.
 */

import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySession } from "@/lib/session";
import { LOCALE_COOKIE, LOCALE_HEADER, stripLocale } from "@/i18n/config";
import { rejectCrawler } from "@/lib/crawler-access";
import { CATALOG_PREVIEW } from "@/lib/catalog-preview";

const PROTECTED = ["/orders", "/account"]; // the admin (/dashboard) is guarded server-side and 404s for non-staff

/**
 * Rewrite target on this same server. Self-hosted, Next.js listens on 127.0.0.1 but reports that
 * address to this file as "localhost", so it cannot recognize a rewrite as its own and fetches the
 * target again over HTTP (a second pass through this file). The target therefore uses plain http,
 * which is what the server speaks; see INTERNAL_HEADER for how the page language survives.
 */
function rewriteUrl(req: NextRequest) {
  const url = req.nextUrl.clone();
  if (process.env.ESCALATE_SELF_HOSTED === "1") url.protocol = "http:";
  return url;
}

/**
 * Marks the server's own second pass of a rewrite (see rewriteUrl). The value is random per server
 * process and never sent to browsers, so a visitor cannot use it to choose the language header.
 */
const INTERNAL_HEADER = "x-escalatewholesale-internal";
const INTERNAL_TOKEN = crypto.randomUUID();

/** Request headers for a rewrite that sets the page language. */
function rewriteHeaders(req: NextRequest, locale: "es" | "en") {
  const headers = new Headers(req.headers);
  headers.set(LOCALE_HEADER, locale);
  if (process.env.ESCALATE_SELF_HOSTED === "1") headers.set(INTERNAL_HEADER, INTERNAL_TOKEN);
  else headers.delete(INTERNAL_HEADER);
  return headers;
}

/**
 * Runs before every page: 1. HTTPS — redirects plain HTTP to HTTPS in production (behind a
 * proxy/CDN). 2. Admin — require a signed session; server guards check the current database role.
 * 3. Maintenance — MAINTENANCE_MODE=1 serves /maintenance with HTTP 503 (admins can bypass with
 * ?bypass=MAINTENANCE_BYPASS). 4. Auth — signed-out users are sent to /login; an expired/invalid
 * session shows the "session expired" notice. Legacy Spanish links redirect to English.
 */
export async function proxy(req: NextRequest) {
  // The server's own second pass of a rewrite: the first pass already ran every check and chose the
  // language, so render as asked.
  if (req.headers.get(INTERNAL_HEADER) === INTERNAL_TOKEN) {
    const headers = new Headers(req.headers);
    headers.delete(INTERNAL_HEADER);
    return NextResponse.next({ request: { headers } });
  }
  const { search } = req.nextUrl;
  const rawPath = req.nextUrl.pathname;
  const isEs = rawPath === "/es" || rawPath.startsWith("/es/");
  // All checks below use the page path without the /es prefix.
  const pathname = isEs ? stripLocale(rawPath) : rawPath;
  const lang = req.nextUrl.searchParams.get("lang");
  if (
    isEs ||
    ((req.method === "GET" || req.method === "HEAD") && (lang === "es" || lang === "en"))
  ) {
    const url = req.nextUrl.clone();
    url.pathname = pathname;
    url.searchParams.delete("lang");
    const response = NextResponse.redirect(url, 308);
    if (req.cookies.has(LOCALE_COOKIE)) response.cookies.delete(LOCALE_COOKIE);
    return response;
  }
  if (CATALOG_PREVIEW) {
    const previewHeaders = {
      "X-Robots-Tag": "noindex, nofollow",
      "Cache-Control": "private, no-store",
    };
    if (!["GET", "HEAD", "OPTIONS"].includes(req.method))
      return NextResponse.json(
        {
          error:
            "This is a read-only catalogue preview. No order, payment or information was saved.",
        },
        { status: 503, headers: previewHeaders },
      );
    if (pathname === "/merchant-feed.xml")
      return new NextResponse("Merchant feed is unavailable during catalogue preview.", {
        status: 503,
        headers: previewHeaders,
      });
    if (
      /^\/(dashboard|cart|checkout|orders|account|login|register|forgot-password|reset-password|social|api|reports|status)(\/|$)/.test(
        pathname,
      )
    ) {
      const url = rewriteUrl(req);
      url.pathname = "/preview";
      url.search = "";
      const headers = rewriteHeaders(req, "en");
      return NextResponse.rewrite(url, { request: { headers }, headers: previewHeaders });
    }
  }
  // Small response before rendering or database reads; never trust UA strings for authentication.
  if (rejectCrawler(req.headers.get("user-agent") ?? "", rawPath, req.method)) {
    return new NextResponse(req.method === "HEAD" ? null : "Forbidden", {
      status: 403,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "private, no-store",
        "X-Robots-Tag": "noindex",
      },
    });
  }
  // 1. Force HTTPS in production.
  const proto = req.headers.get("x-forwarded-proto");
  if (
    process.env.NODE_ENV === "production" &&
    process.env.FORCE_HTTPS !== "0" &&
    proto === "http"
  ) {
    const url = req.nextUrl.clone();
    url.protocol = "https:";
    return NextResponse.redirect(url, 308);
  }

  // Reject unsigned requests before rendering. Staff authorization belongs to the
  // server guards, which read the current database role instead of a stale cookie role.
  // This makes promotions immediate and also prevents old staff cookies retaining access.
  const admin = pathname === "/dashboard" || pathname.startsWith("/dashboard/");
  const privateHeaders = {
    "X-Robots-Tag": "noindex, nofollow, noarchive",
    "Cache-Control": "private, no-store",
  };
  if (admin) {
    const session = await verifySession(req.cookies.get(SESSION_COOKIE)?.value);
    if (!session) {
      const url = rewriteUrl(req);
      url.pathname = "/__not-found";
      url.search = "";
      return NextResponse.rewrite(url, { status: 404, headers: privateHeaders });
    }
  }

  let newBypass: string | undefined;
  // 3. Maintenance mode. A bypass skips maintenance only, never authentication.
  if (process.env.MAINTENANCE_MODE === "1" && pathname !== "/maintenance") {
    const bypass = process.env.MAINTENANCE_BYPASS;
    if (bypass && req.nextUrl.searchParams.get("bypass") === bypass) {
      newBypass = bypass;
    } else if (!bypass || req.cookies.get("pp_bypass")?.value !== bypass) {
      const url = rewriteUrl(req);
      url.pathname = "/maintenance";
      url.search = "";
      return NextResponse.rewrite(url, {
        status: 503,
        headers: { "Retry-After": "3600", ...(admin ? privateHeaders : {}) },
      });
    }
  }

  // 4. Auth for protected areas.
  // A private order link (?key=…, sent to guest buyers) opens one order without signing in; the
  // page itself checks the key.
  const orderLink = /^\/orders\/[^/]+$/.test(pathname) && req.nextUrl.searchParams.has("key");
  if (!orderLink && PROTECTED.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    const raw = req.cookies.get(SESSION_COOKIE)?.value;
    const session = await verifySession(raw);
    if (!session) {
      const url = req.nextUrl.clone();
      url.pathname = "/login";
      url.search = `?next=${encodeURIComponent(pathname + search)}${raw ? "&expired=1" : ""}`;
      const res = NextResponse.redirect(url);
      if (raw) res.cookies.delete(SESSION_COOKIE); // expired or tampered token
      return res;
    }
  }
  // Tell the page which language to render (never trust a client-sent x-locale header).
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set(LOCALE_HEADER, "en");
  const res = NextResponse.next({
    headers: admin ? privateHeaders : undefined,
    request: { headers: requestHeaders },
  });
  if (req.cookies.has(LOCALE_COOKIE)) res.cookies.delete(LOCALE_COOKIE);
  if (newBypass)
    res.cookies.set("pp_bypass", newBypass, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 60 * 60 * 8,
    });
  return res;
}

export const config = {
  // Everything except Next internals and static files.
  matcher: [
    "/dashboard/:path*",
    "/((?!_next/static|_next/image|favicon.ico|robots.txt|sitemap.xml|.*\\.(?:png|jpg|jpeg|svg|webp|ico|css|js|woff2?)$).*)",
  ],
};
