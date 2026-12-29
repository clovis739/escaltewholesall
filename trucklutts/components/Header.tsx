/**
 * @file Provides the header interface used for header. Parent pages pass in the information to
 * display; this file groups the related presentation and interaction code.
 */

import Link from "next/link";
import { Logo } from "./Logo";
import { getCurrentUser } from "@/lib/auth";
import { guestCart } from "@/lib/guest-cart";
import { getCartCount } from "@/lib/cart";
import { getCategoryGroups } from "@/lib/catalog";
import { logout } from "@/app/actions/auth";
import { initials } from "@/lib/format";
import { MobileNav, type MobileLink } from "./MobileNav";
import { NavDropdown } from "./NavDropdown";
import { getSettings, headerTones, type NavTone } from "@/lib/settings";
import { can, isStaff } from "@/lib/permissions";
import { Heart, LayoutDashboard, LogOut, Search, ShoppingCart, User } from "lucide-react";
import { getI18n } from "@/i18n/server";

/** Menu links on the navy bar. */
const PILL_BASE =
  "h-9 shrink-0 rounded-lg px-3 font-semibold text-white transition-colors focus-visible:outline-2 focus-visible:outline-white";
const PILL: Record<NavTone, string> = {
  primary: `${PILL_BASE} bg-signal hover:bg-signal-dark`,
  urgent: `${PILL_BASE} text-leaf hover:bg-white/10`,
  default: `${PILL_BASE} hover:bg-white/10`,
};

/**
 * Storefront header: one navy bar with the logo, centred menus (large screens; smaller ones use
 * the drawer) and search, account and cart on the right. Quick links (Admin → Site → Navigation) are grouped under
 * "Shop"; DB categories under "Categories" (a mega menu by department group).
 */
export async function Header() {
  const [user, categoryGroups, settings, { t, lh }] = await Promise.all([
    getCurrentUser(),
    getCategoryGroups(),
    getSettings(),
    getI18n(),
  ]);
  const nav = settings.navigation;
  const tones = headerTones(nav.header);
  const mobileLinks: MobileLink[] = [
    ...nav.header.map((h) => ({
      label: h.label,
      href: lh(h.href),
      children: (h.children ?? []).map((c) => ({ ...c, href: lh(c.href) })),
    })),
    ...(nav.mobileExtra ?? []).map((l) => ({ label: l.label, href: lh(l.href), children: [] })),
  ];
  // Three drop-downs. Plain quick links from Admin → Site → Navigation are sorted by URL:
  // lot-size pages go under "Lot sizes", everything else under "Shop". Categories come from the database.
  const SIZE_PATHS = ["/truckloads", "/pallets", "/case-packs"];
  const plain = nav.header
    .filter((h) => !h.children?.length)
    .map((h) => ({ label: h.label, href: lh(h.href) }));
  const sizeLinks = plain.filter((l) =>
    SIZE_PATHS.some((p) => [p, lh(p)].some((q) => l.href === q || l.href.startsWith(`${q}?`))),
  );
  const shopLinks = plain.filter((l) => !sizeLinks.includes(l));
  const megaGroups = categoryGroups.map((g) => ({
    label: g.group,
    links: g.items.map((c) => ({
      label: t(c.name),
      href: lh(`/c/${c.slug}`),
      note: c.lotCount ? String(c.lotCount) : undefined,
    })),
  }));
  const groupLinks = nav.header
    .map((item, i) => ({
      item: {
        ...item,
        href: lh(item.href),
        children: (item.children ?? []).map((c) => ({ ...c, href: lh(c.href) })),
      },
      i,
    }))
    .filter(({ item }) => item.children?.length);
  const cartCount = user
    ? await getCartCount(user.id)
    : [...(await guestCart()).values()].reduce((total, n) => total + n, 0);
  const staff = isStaff(user?.role);
  const canInbox = staff && can(user?.role, "inbox");

  return (
    <header className="relative top-0 z-40 border-b border-white/15 bg-navy text-white [@media(min-height:560px)]:sticky">
      <div className="container-pp flex h-16 items-center gap-3 sm:gap-4 lg:grid lg:h-[72px] lg:grid-cols-[1fr_auto_1fr]">
        <Link href={lh("/")} className="shrink-0 justify-self-start">
          <Logo className="text-white" />
        </Link>
        <nav
          aria-label={t("Shop")}
          className="hidden min-w-0 items-center justify-center gap-1 whitespace-nowrap text-sm lg:flex"
        >
          {megaGroups.length > 0 && (
            <NavDropdown
              item={{ label: t("Categories"), href: lh("/categories") }}
              allLabel={t("Browse all categories")}
              childLinks={[]}
              groups={megaGroups}
              className={PILL.default}
            />
          )}
          {shopLinks.length > 0 && (
            <NavDropdown
              item={{ label: t("Shop"), href: lh("/lots") }}
              allLabel={t("All lots")}
              childLinks={shopLinks}
              className={PILL.default}
            />
          )}
          {sizeLinks.length > 0 && (
            <NavDropdown
              item={{ label: t("Lot sizes"), href: lh("/lots") }}
              showAll={false}
              childLinks={sizeLinks}
              className={PILL.default}
            />
          )}
          {groupLinks.map(({ item, i }) => (
            <NavDropdown
              key={`${item.href}-${i}`}
              item={item}
              childLinks={item.children ?? []}
              className={PILL[tones[i]]}
            />
          ))}
        </nav>
        <nav className="relative ml-auto flex shrink-0 items-center gap-1 justify-self-end whitespace-nowrap text-sm font-medium sm:gap-2">
          <Link
            href={lh("/search")}
            className={`${user ? "hidden min-[400px]:grid" : "grid"} h-10 w-10 place-items-center rounded-full hover:bg-white/10`}
            aria-label={t("Search lots")}
          >
            <Search aria-hidden className="h-5 w-5" strokeWidth={2} />
          </Link>
          {staff && (
            <Link
              href="/dashboard"
              className="hidden items-center gap-1.5 rounded-full bg-white/10 px-3 py-2 font-semibold hover:bg-white/20 xl:inline-flex"
            >
              <LayoutDashboard aria-hidden className="h-4 w-4" /> {t("Admin")}
            </Link>
          )}
          {user ? (
            <>
              <Link
                href={lh("/orders")}
                className="hidden rounded-full px-3 py-2 hover:bg-white/10 xl:block"
              >
                {t("My orders")}
              </Link>
              <Link
                href={lh("/account/favorites")}
                className="hidden h-10 w-10 place-items-center rounded-full hover:bg-white/10 sm:grid"
                aria-label={t("Saved lots")}
              >
                <Heart aria-hidden className="h-6 w-6" strokeWidth={1.8} />
              </Link>
              <details className="sm:relative">
                <summary
                  aria-label={t("Account menu")}
                  className="grid h-10 w-10 cursor-pointer list-none place-items-center rounded-full bg-white font-display text-xs font-bold text-navy"
                >
                  {initials(user.name)}
                </summary>
                <div className="pp-pop pp-pop-in absolute right-0 mt-2 w-56 max-w-[calc(100vw-2rem)] rounded-xl bg-white p-2 text-sm text-ink">
                  <p className="truncate px-3 py-2 text-xs text-muted">
                    {user.businessName ?? user.email}
                  </p>
                  {[
                    ["/account", "Account"],
                    ["/orders", "Orders"],
                    ["/account/favorites", "Saved lots"],
                    ["/account/referrals", "Refer a business"],
                    ...(staff ? [["/dashboard", "Admin"]] : []),
                    ...(canInbox ? [["/dashboard/inbox", "Approvals & inbox"]] : []),
                  ].map(([href, label]) => (
                    <Link
                      key={href}
                      href={lh(href)}
                      className="block rounded-lg px-3 py-2 hover:bg-sand"
                    >
                      {t(label)}
                    </Link>
                  ))}
                  <form action={logout}>
                    <button className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-muted hover:bg-sand">
                      <LogOut aria-hidden className="h-4 w-4" /> {t("Sign out")}
                    </button>
                  </form>
                </div>
              </details>
            </>
          ) : (
            <Link
              href={lh("/login")}
              className="hidden h-10 shrink-0 items-center gap-2 rounded-full px-3 font-semibold hover:bg-white/10 sm:inline-flex"
            >
              <User aria-hidden className="h-6 w-6" strokeWidth={1.8} />
              {t("Account")}
            </Link>
          )}
          <Link
            href={lh("/cart")}
            className="inline-flex h-10 min-w-10 items-center justify-center gap-2 rounded-full font-semibold hover:bg-white/10 lg:ml-1 lg:bg-signal lg:px-4 lg:hover:bg-signal-dark"
            aria-label={cartCount > 0 ? `${t("Cart")} (${cartCount})` : t("Cart")}
          >
            <span className="relative">
              <ShoppingCart aria-hidden className="h-6 w-6" strokeWidth={1.8} />
              {cartCount > 0 && (
                <span className="absolute -right-2.5 -top-2 grid h-5 min-w-5 place-items-center rounded-full bg-white px-1 text-[11px] font-bold text-navy">
                  {cartCount}
                </span>
              )}
            </span>
            <span className="hidden lg:inline">{t("Cart")}</span>
          </Link>
          <MobileNav
            user={
              user
                ? {
                    name: user.name,
                    label: user.businessName ?? user.email,
                    isStaff: staff,
                    canInbox,
                  }
                : null
            }
            cartCount={cartCount}
            links={mobileLinks}
            categoryGroups={megaGroups}
          />
        </nav>
      </div>
    </header>
  );
}
