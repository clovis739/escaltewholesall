/**
 * @file The admin menu, organised the way WooCommerce staff expect: Dashboard, Orders, Products,
 * Customers, Marketing, Analytics, Content, Settings, Staff and Inbox, each with its own sub-menu.
 */

import {
  BarChart3,
  Boxes,
  FileText,
  Inbox,
  LayoutDashboard,
  Megaphone,
  Settings2,
  ShoppingBag,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { Perm } from "@/lib/permissions";

/**
 * Cookie holding the sidebar state ("collapsed" | "open"), read by the admin layout to avoid a
 * flash.
 */
export const NAV_COOKIE = "pp_admin_nav";

/**
 * Keys of the cheap counts shown as sidebar badges (computed in src/app/dashboard/layout.tsx).
 */
export type BadgeKey = "inbox" | "orders";
export type NavBadges = Partial<Record<BadgeKey, number>>;

/** One link in a sub-menu. */
export type AdminNavLink = {
  href: string;
  label: string;
  /**
   * Required permission; omitted = any staff. "owner" = ADMIN role only.
   */
  perm?: Perm | "owner";
  /**
   * Match only the exact path (not sub-paths).
   */
  exact?: boolean;
};

/** A top-level menu entry: a single page, or a section with a sub-menu (like WooCommerce). */
export type AdminNavItem = AdminNavLink & {
  icon: LucideIcon;
  badge?: BadgeKey;
  /** Sub-menu. The entry itself opens the first page its user may see. */
  children?: AdminNavLink[];
  /** Other paths that belong to this section (keeps it highlighted there). */
  also?: string[];
};
export type AdminNavGroup = { label?: string; items: AdminNavItem[] };

/**
 * Admin sidebar. Add new sections here (keep hrefs under /dashboard). Items the user lacks the
 * permission for are hidden; the page itself must still guard with requireStaff(perm).
 */
export const ADMIN_NAV: AdminNavGroup[] = [
  {
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard, exact: true },
      {
        href: "/dashboard/orders",
        label: "Orders",
        icon: ShoppingBag,
        perm: "orders",
        badge: "orders",
      },
      {
        href: "/dashboard/lots",
        label: "Products",
        icon: Boxes,
        perm: "lots",
        also: ["/dashboard/new"],
        children: [
          { href: "/dashboard/lots", label: "All products", perm: "lots" },
          { href: "/dashboard/new", label: "Add new", perm: "lots" },
          { href: "/dashboard/categories", label: "Categories", perm: "lots" },
          { href: "/dashboard/categories/brands", label: "Brands", perm: "lots" },
          { href: "/dashboard/media", label: "Media library", perm: "media" },
        ],
      },
      { href: "/dashboard/customers", label: "Customers", icon: Users, perm: "customers" },
      {
        href: "/dashboard/promotions",
        label: "Marketing",
        icon: Megaphone,
        children: [
          { href: "/dashboard/promotions", label: "Coupons", perm: "promotions" },
          { href: "/dashboard/site/whatsapp-groups", label: "WhatsApp groups", perm: "site" },
          { href: "/dashboard/site/announcement", label: "Announcement bar", perm: "site" },
        ],
      },
      {
        href: "/dashboard/analytics",
        label: "Analytics",
        icon: BarChart3,
        perm: "analytics",
      },
      {
        href: "/dashboard/content",
        label: "Content",
        icon: FileText,
        children: [
          { href: "/dashboard/content", label: "Pages & posts", perm: "content" },
          { href: "/dashboard/site/homepage", label: "Homepage", perm: "site" },
          { href: "/dashboard/site/about", label: "About page", perm: "site" },
          { href: "/dashboard/site/contact", label: "Contact page", perm: "site" },
          { href: "/dashboard/site/faqs", label: "FAQs", perm: "site" },
          { href: "/dashboard/site/copy", label: "Site text", perm: "site" },
        ],
      },
      {
        href: "/dashboard/site",
        label: "Settings",
        icon: Settings2,
        children: [
          { href: "/dashboard/site", label: "All settings", perm: "site", exact: true },
          { href: "/dashboard/site/business", label: "Business profile", perm: "site" },
          { href: "/dashboard/settings", label: "Store", perm: "owner" },
          { href: "/dashboard/site/checkout", label: "Checkout & payments", perm: "site" },
          { href: "/dashboard/site/notifications", label: "Emails", perm: "site" },
          { href: "/dashboard/site/navigation", label: "Navigation", perm: "site" },
          { href: "/dashboard/site/seo", label: "SEO", perm: "site" },
          { href: "/dashboard/site/translations", label: "Languages", perm: "site" },
        ],
      },
      {
        href: "/dashboard/staff",
        label: "Staff",
        icon: UserCog,
        children: [
          { href: "/dashboard/staff", label: "Staff accounts", perm: "staff" },
          { href: "/dashboard/activity", label: "Activity log", perm: "activity" },
        ],
      },
      {
        href: "/dashboard/inbox",
        label: "Approvals & inbox",
        icon: Inbox,
        perm: "inbox",
        badge: "inbox",
      },
    ],
  },
];

/**
 * Whether the user may open a link: no permission needed, the owner-only check, or a staff
 * permission.
 */
export function navAllowed(item: AdminNavLink, role: string, perms: readonly Perm[]) {
  if (!item.perm) return true;
  if (item.perm === "owner") return role === "ADMIN";
  return perms.includes(item.perm);
}

/**
 * The menu as one user sees it: sub-menu links they may open, and top-level entries that keep at
 * least one page (an entry opens its first allowed page).
 */
export function visibleNav(role: string, perms: readonly Perm[]): AdminNavItem[] {
  const out: AdminNavItem[] = [];
  for (const group of ADMIN_NAV)
    for (const item of group.items) {
      if (!item.children) {
        if (navAllowed(item, role, perms)) out.push(item);
        continue;
      }
      const children = item.children.filter((c) => navAllowed(c, role, perms));
      if (children.length) out.push({ ...item, href: children[0].href, children });
    }
  return out;
}

/**
 * Whether a link matches the current page. Sub-paths count unless the link is exact; a more
 * specific sibling link (e.g. Brands under Categories) wins.
 */
export function isActive(item: AdminNavLink, path: string, siblings?: AdminNavLink[]) {
  const match = (l: AdminNavLink) =>
    l.exact ? path === l.href : path === l.href || path.startsWith(`${l.href}/`);
  if (!match(item)) return false;
  return !siblings?.some((s) => s !== item && s.href.length > item.href.length && match(s));
}

/** Whether the current page belongs to a top-level entry or anything in its sub-menu. */
export function sectionActive(item: AdminNavItem, path: string) {
  if (item.children)
    return (
      item.children.some((c) => isActive(c, path)) ||
      (item.also ?? []).some((p) => path === p || path.startsWith(`${p}/`))
    );
  return isActive(item, path);
}

/**
 * Label of the nav link matching the current path (longest match), for the top bar.
 */
export function currentNavLabel(path: string) {
  let best: AdminNavLink | undefined;
  for (const g of ADMIN_NAV)
    for (const i of g.items)
      for (const l of i.children ?? [i])
        if (isActive(l, path) && (!best || l.href.length > best.href.length)) best = l;
  return best?.label ?? "Admin";
}
