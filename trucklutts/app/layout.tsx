/**
 * @file Provides the shared page frame around layout. Child pages supply their own content inside
 * this frame, so common navigation and access checks stay in one place.
 */

import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { NetworkStatus } from "@/components/states/NetworkStatus";
import { SiteJsonLd } from "@/components/SiteJsonLd";
import { HideOnAdmin } from "@/components/SiteChrome";
import { getStaffUser } from "@/lib/auth";
import { MotionProvider } from "@/components/motion/MotionProvider";
import { RouteProgress } from "@/components/motion/RouteProgress";
import { AnnouncementBar } from "@/components/AnnouncementBar";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { WhatsAppGroups } from "@/components/WhatsAppGroups";
import { GoogleAnalytics } from "@/components/analytics/GoogleAnalytics";
import { LiveChat } from "@/components/LiveChat";
import { BrandProvider } from "@/components/BrandProvider";
import { I18nProvider } from "@/i18n/client";
import { getClientDictionary, getI18n, getLocale } from "@/i18n/server";
import { LOCALE_TAG } from "@/i18n/config";
import { getBrandLogo } from "@/lib/brand";
import { gaMeasurementId } from "@/lib/analytics";
import { SITE_NAME, siteMetadata } from "@/lib/seo";
import { requestSiteUrl } from "@/lib/site-url";
import { getSetting, getSettings } from "@/lib/settings";
import "./globals.css";
import { CATALOG_PREVIEW } from "@/lib/catalog-preview";

const inter = localFont({
  src: "../public/fonts/inter-latin.woff2",
  variable: "--font-inter",
  weight: "100 900",
  display: "swap",
});
const grotesk = localFont({
  src: "../public/fonts/space-grotesk-latin.woff2",
  variable: "--font-grotesk",
  weight: "300 700",
  display: "swap",
});

/**
 * Root metadata defaults come from Admin → Site → SEO (`seo` settings); brand name from the
 * business profile.
 */
export async function generateMetadata(): Promise<Metadata> {
  const [{ seo, business }, { t }] = await Promise.all([getSettings(), getI18n()]);
  const metadata = siteMetadata(seo, business.name || SITE_NAME, await requestSiteUrl(), (x) =>
    t(x),
  );
  return CATALOG_PREVIEW ? { ...metadata, robots: { index: false, follow: false } } : metadata;
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0f172a",
};

/**
 * Builds the root layout part of the layout interface. The caller supplies its current data and
 * options; this function returns the content and controls displayed for that section.
 */
export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const [announcement, business, seo, waGroups, staffViewer] = await Promise.all([
    getSetting("announcement"),
    getSetting("business"),
    getSetting("seo"),
    getSetting("whatsappGroups"),
    getStaffUser(),
  ]);
  const whatsapp = (business.whatsapp || process.env.STORE_WHATSAPP || "").replace(/\D/g, "");
  const isStaffViewer = !!staffViewer;
  // Staff browsing the shop would skew the numbers, so they are never tracked.
  const gaId = isStaffViewer ? null : gaMeasurementId(seo.gaMeasurementId);
  const brand = await getBrandLogo();
  const [locale, dict] = await Promise.all([getLocale(), getClientDictionary()]);
  const chatKey = isStaffViewer
    ? ""
    : (business.smartsuppKey || process.env.NEXT_PUBLIC_SMARTSUPP_KEY || "").trim();
  return (
    <html lang={LOCALE_TAG[locale]} className={`${inter.variable} ${grotesk.variable}`}>
      <head>
        <link
          rel="alternate"
          type="application/rss+xml"
          title="The Escalate Journal"
          href="/feed.xml"
        />
        <link
          rel="alternate"
          type="text/plain"
          title="Escalate AI-readable site information"
          href="/llms.txt"
        />
      </head>
      <body className="min-h-screen bg-paper">
        {gaId && <GoogleAnalytics id={gaId} />}
        <I18nProvider locale={locale} dict={dict}>
          {CATALOG_PREVIEW && (
            <div
              className="border-b border-line bg-sand px-4 py-3 text-center text-sm"
              role="status"
            >
              {locale === "es"
                ? "Vista previa del catálogo: confirma precios y disponibilidad por WhatsApp. No se guardan pedidos ni pagos en este sitio."
                : "Catalogue preview: confirm prices and availability on WhatsApp. Website orders and payments are unavailable."}
            </div>
          )}
          <BrandProvider brand={brand}>
            <RouteProgress />
            <MotionProvider>
              <HideOnAdmin active={isStaffViewer}>
                {waGroups.enabled && waGroups.groups.length > 0 && (
                  <WhatsAppGroups settings={waGroups} />
                )}
                {announcement.enabled && <AnnouncementBar settings={announcement} />}
                <div className="bg-ink px-4 py-2 text-center text-xs text-white">
                  {locale === "es"
                    ? "Mayoreo para México · Precios de referencia en MXN · Origen de mercancía: EE. UU."
                    : "Wholesale inventory · Prices in USD · Published shipping origins: United States"}
                </div>
                <Header />
              </HideOnAdmin>
              <main className="min-w-0">{children}</main>
              <HideOnAdmin active={isStaffViewer}>
                <Footer />
              </HideOnAdmin>
            </MotionProvider>
            <WhatsAppButton number={whatsapp} businessName={business.name || SITE_NAME} />
            <NetworkStatus />
          </BrandProvider>
        </I18nProvider>
        {chatKey && <LiveChat chatKey={chatKey} locale={locale} />}
        <SiteJsonLd />
      </body>
    </html>
  );
}
