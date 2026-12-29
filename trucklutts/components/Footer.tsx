/**
 * @file Provides the footer interface used for footer. Parent pages pass in the information to
 * display; this file groups the related presentation and interaction code.
 */

import { Logo } from "./Logo";
import { Mail, Star } from "lucide-react";
import { writeReviewUrl } from "@/lib/google-business";
import { InquiryForm } from "./InquiryForm";
import { SmartLink } from "./NavDropdown";
import { ContactDetails, SocialLinks } from "./ContactDetails";
import { getSettings } from "@/lib/settings";
import { getI18n } from "@/i18n/server";
import Link from "next/link";

/**
 * lg column templates by number of link columns (static strings so Tailwind generates them).
 */
const LG_COLS: Record<number, string> = {
  0: "lg:grid-cols-1",
  1: "lg:grid-cols-[1.5fr_1fr]",
  2: "lg:grid-cols-[1.5fr_repeat(2,1fr)]",
  3: "lg:grid-cols-[1.5fr_repeat(3,1fr)]",
  4: "lg:grid-cols-[1.5fr_repeat(4,1fr)]",
  5: "lg:grid-cols-[1.5fr_repeat(5,1fr)]",
};

/**
 * Storefront footer. Columns, blurb and legal links: `navigation` settings. Contact + social:
 * `business` settings.
 */
export async function Footer() {
  const [{ navigation: nav, business }, { t, lh }] = await Promise.all([getSettings(), getI18n()]);
  const cols = nav.footerColumns.slice(0, 5);
  return (
    <footer className="mt-16 bg-navy text-white/80">
      <div className="bg-signal-dark">
        <div className="container-pp flex flex-col gap-5 py-7 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex items-center gap-4">
            <span className="hidden size-12 shrink-0 place-items-center rounded-2xl bg-white/10 text-leaf sm:grid">
              <Mail aria-hidden className="size-6" />
            </span>
            <div>
              <h2 className="font-display text-2xl font-bold text-white">New lots in your inbox</h2>
              <p className="mt-1 text-sm text-white/85">
                Get updates on new pallets, truckloads and wholesale deals.
              </p>
            </div>
          </div>
          <div className="w-full max-w-lg lg:w-2/5 [&_button]:bg-white [&_button]:text-ink [&_button:hover]:bg-leaf">
            <InquiryForm topic="NEWSLETTER" inline dark submitLabel="Subscribe" />
          </div>
        </div>
      </div>
      <div
        className={`container-pp grid grid-cols-2 gap-x-8 gap-y-9 py-10 sm:grid-cols-3 sm:py-14 ${LG_COLS[cols.length]}`}
      >
        <div className="col-span-2 space-y-4 sm:col-span-3 lg:col-span-1">
          <Link href={lh("/")} className="inline-flex">
            <Logo className="text-white" />
          </Link>
          {nav.footerBlurb && (
            <p className="max-w-xs text-sm leading-relaxed text-white/80">{nav.footerBlurb}</p>
          )}
          <ContactDetails
            business={business}
            tone="dark"
            fullAddress
            className="max-w-xs text-white/85"
          />
          {(business.googlePlaceId || business.googleMapsUrl) && (
            <a
              href={writeReviewUrl(business) || business.googleMapsUrl}
              target="_blank"
              rel="noopener"
              className="tap inline-flex items-center gap-1.5 text-sm font-semibold text-white hover:text-leaf"
            >
              <Star aria-hidden className="h-4 w-4 fill-leaf text-leaf" />{" "}
              {business.googlePlaceId ? t("Review us on Google") : t("See our Google reviews")}
            </a>
          )}
          <SocialLinks links={business.socialLinks} tone="dark" />
        </div>
        {cols.map((col, ci) => (
          <div key={`${col.title}-${ci}`} className="min-w-0">
            <h3 className="mb-4 font-display text-lg font-bold text-white after:mt-2 after:block after:h-0.5 after:w-7 after:bg-skyline after:content-['']">
              {col.title}
            </h3>
            <ul className="space-y-2 text-sm">
              {col.links
                .filter(
                  (link) =>
                    !["/login", "/register", "/orders", "/account/referrals"].includes(link.href),
                )
                .map((l, i) => (
                  <li key={`${l.href}-${i}`}>
                    <SmartLink
                      href={l.href}
                      className="tap inline-block py-1 transition-colors hover:text-leaf"
                    >
                      {l.label}
                    </SmartLink>
                  </li>
                ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/15">
        <div className="container-pp flex flex-col gap-3 py-5 pb-[calc(6rem+env(safe-area-inset-bottom))] text-xs text-white/75 md:flex-row md:flex-wrap md:items-center md:justify-between">
          <span className="flex flex-wrap items-center gap-3">
            © {new Date().getFullYear()} {business.name}. {t("All rights reserved.")}
          </span>
          {nav.legalLinks.length > 0 && (
            <nav aria-label={t("Legal")} className="flex flex-wrap gap-x-4 gap-y-2">
              {nav.legalLinks.map((l, i) => (
                <SmartLink key={`${l.href}-${i}`} href={l.href} className="tap hover:text-white">
                  {l.label}
                </SmartLink>
              ))}
            </nav>
          )}
        </div>
      </div>
    </footer>
  );
}
