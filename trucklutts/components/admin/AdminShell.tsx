"use client";

/**
 * @file Provides the admin shell interface used for store administration. Parent pages pass in the
 * information to display; this file groups the related presentation and interaction code.
 */

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import {
  ChevronDown,
  ChevronsLeft,
  ChevronsRight,
  ExternalLink,
  LogOut,
  Menu,
  Plus,
  Search,
  User,
  X,
} from "lucide-react";
import { logout } from "@/app/actions/auth";
import { ROLE_INFO, asRole, type Perm } from "@/lib/permissions";
import {
  NAV_COOKIE,
  currentNavLabel,
  isActive,
  sectionActive,
  visibleNav,
  type NavBadges,
} from "./nav";
import { Badge } from "./Badge";

type ShellUser = { name: string; email: string; role: string };

/**
 * Admin chrome: ink sidebar (collapsible to icons on desktop, a drawer on phones), top bar with
 * global search, "View site" and the user menu. Pages render their own <PageHeader> inside
 * `children`.
 */
export function AdminShell({
  user,
  perms,
  storeName,
  badges,
  initialCollapsed,
  children,
}: {
  user: ShellUser;
  perms: Perm[];
  storeName: string;
  badges: NavBadges;
  initialCollapsed: boolean;
  children: ReactNode;
}) {
  const path = usePathname();
  const [collapsed, setCollapsed] = useState(initialCollapsed);
  const [drawer, setDrawer] = useState(false);

  // Close the phone menu after navigating (adjusting state during render, not in an effect).
  const [drawerPath, setDrawerPath] = useState(path);
  if (drawerPath !== path) {
    setDrawerPath(path);
    setDrawer(false);
  }
  useEffect(() => {
    if (!drawer) return;
    /**
     * Responds to key in store administration. It connects the user event to the corresponding
     * local update or server request.
     */
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawer(false);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [drawer]);

  /**
   * Applies the toggle collapsed operation for store administration.
   */
  const toggleCollapsed = () => {
    const next = !collapsed;
    setCollapsed(next);
    document.cookie = `${NAV_COOKIE}=${next ? "collapsed" : "open"}; path=/dashboard; max-age=31536000; samesite=lax`;
  };

  return (
    <div className="min-h-dvh bg-[#f5f1e8]">
      <a
        href="#admin-main"
        className="sr-only z-[80] rounded-lg bg-white px-4 py-2 font-semibold focus:not-sr-only focus:fixed focus:left-3 focus:top-3"
      >
        Skip to content
      </a>

      {/* Desktop sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 hidden flex-col bg-ink text-white transition-[width] duration-200 lg:flex ${collapsed ? "w-[72px]" : "w-64"}`}
        aria-label="Admin"
      >
        <SidebarBody
          user={user}
          perms={perms}
          storeName={storeName}
          badges={badges}
          collapsed={collapsed}
          path={path}
        />
        <button
          type="button"
          onClick={toggleCollapsed}
          className="flex h-11 shrink-0 items-center gap-2 px-5 text-xs font-semibold text-white/60 hover:bg-white/5 hover:text-white focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal"
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
          aria-expanded={!collapsed}
        >
          {collapsed ? (
            <ChevronsRight aria-hidden className="h-4 w-4" />
          ) : (
            <>
              <ChevronsLeft aria-hidden className="h-4 w-4" /> Collapse
            </>
          )}
        </button>
      </aside>

      {/* Mobile drawer */}
      {drawer && (
        <div
          className="fixed inset-0 z-[60] lg:hidden"
          role="dialog"
          aria-modal="true"
          aria-label="Admin menu"
          data-lenis-prevent
        >
          <button
            type="button"
            aria-label="Close menu"
            className="absolute inset-0 h-full w-full bg-ink/60"
            onClick={() => setDrawer(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-[min(18rem,86vw)] flex-col bg-ink pb-[env(safe-area-inset-bottom)] pt-[env(safe-area-inset-top)] text-white">
            <button
              type="button"
              onClick={() => setDrawer(false)}
              className="absolute right-2 top-2 grid h-10 w-10 place-items-center rounded-full text-white/70 hover:bg-white/10 hover:text-white"
              aria-label="Close menu"
            >
              <X aria-hidden className="h-5 w-5" />
            </button>
            <SidebarBody
              user={user}
              perms={perms}
              storeName={storeName}
              badges={badges}
              collapsed={false}
              path={path}
            />
          </aside>
        </div>
      )}

      <div
        className={`flex min-h-dvh min-w-0 flex-col bg-sand transition-[padding] duration-200 ${collapsed ? "lg:pl-[72px]" : "lg:pl-64"}`}
      >
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-white">
          <div className="flex h-14 items-center gap-2 px-3 sm:gap-3 sm:px-6">
            <button
              type="button"
              onClick={() => setDrawer(true)}
              className="grid h-10 w-10 shrink-0 place-items-center rounded-lg hover:bg-sand lg:hidden"
              aria-label="Open admin menu"
              aria-expanded={drawer}
            >
              <Menu aria-hidden className="h-5 w-5" />
            </button>
            <p className="min-w-0 truncate font-display text-base font-bold lg:hidden">
              {currentNavLabel(path)}
            </p>
            <GlobalSearch perms={perms} />
            <div className="ml-auto flex shrink-0 items-center gap-1 sm:gap-2">
              <NewMenu role={user.role} perms={perms} />
              <Link
                href="/"
                className="hidden items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-semibold hover:bg-sand focus-visible:outline-2 focus-visible:outline-signal sm:inline-flex"
                target="_blank"
              >
                View site <ExternalLink aria-hidden className="h-3.5 w-3.5" />
              </Link>
              <UserMenu user={user} />
            </div>
          </div>
        </header>

        {/* The root layout already wraps pages in <main>, so this is a plain region. */}
        <div
          id="admin-main"
          tabIndex={-1}
          className="min-w-0 flex-1 px-4 py-6 outline-none sm:px-6 sm:py-8 lg:px-8"
        >
          <div className="mx-auto w-full max-w-7xl">
            <SettingsTabs role={user.role} perms={perms} path={path} />
            {children}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Sidebar contents: store name, then the WooCommerce-style menu. The section you are in opens its
 * sub-menu (indented links); other sections can be opened with their arrow without leaving the
 * page. Collapsed (icons only), each entry opens its first page.
 */
function SidebarBody({
  user,
  perms,
  storeName,
  badges,
  collapsed,
  path,
}: {
  user: ShellUser;
  perms: Perm[];
  storeName: string;
  badges: NavBadges;
  collapsed: boolean;
  path: string;
}) {
  const items = visibleNav(user.role, perms);
  const [opened, setOpened] = useState<string | null>(null);
  return (
    <>
      <Link
        href="/dashboard"
        className={`flex h-16 shrink-0 items-center gap-3 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-signal ${collapsed ? "justify-center px-2" : "px-5"}`}
        title={collapsed ? storeName : undefined}
      >
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-signal font-display text-sm font-bold">
          {storeName.slice(0, 2).toUpperCase()}
        </span>
        {!collapsed && (
          <span className="min-w-0">
            <span className="block truncate text-sm font-semibold">{storeName}</span>
            <span className="text-[11px] uppercase tracking-wider text-white/50">Admin</span>
          </span>
        )}
      </Link>
      <nav
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 py-3 [scrollbar-width:thin]"
        aria-label="Admin sections"
        data-lenis-prevent
      >
        <ul className="space-y-0.5">
          {items.map((item) => {
            const active = sectionActive(item, path);
            const open = !collapsed && !!item.children && (active || opened === item.href);
            const count = item.badge ? (badges[item.badge] ?? 0) : 0;
            const Icon = item.icon;
            const subId = `admin-sub-${item.label.replace(/W+/g, "-").toLowerCase()}`;
            return (
              <li key={item.label}>
                <div className="relative flex items-center">
                  <Link
                    href={item.href}
                    aria-current={active && !item.children ? "page" : undefined}
                    title={collapsed ? `${item.label}${count ? ` (${count})` : ""}` : undefined}
                    className={`group relative flex min-h-10 min-w-0 flex-1 items-center gap-3 rounded-lg text-sm transition-colors focus-visible:outline-2 focus-visible:outline-signal ${
                      collapsed ? "justify-center px-2" : "px-3"
                    } ${active ? "bg-signal font-semibold text-white" : "text-white/75 hover:bg-white/10 hover:text-white"}`}
                  >
                    <Icon aria-hidden className="h-[18px] w-[18px] shrink-0" />
                    {collapsed ? (
                      <span className="sr-only">{item.label}</span>
                    ) : (
                      <span className="min-w-0 flex-1 truncate">{item.label}</span>
                    )}
                    {count > 0 &&
                      (collapsed ? (
                        <span
                          aria-hidden
                          className="absolute right-2 top-2 h-2 w-2 rounded-full bg-[#d63638]"
                        />
                      ) : (
                        <span className="rounded-full bg-[#d63638] px-2 py-0.5 text-[11px] font-bold text-white">
                          {count > 99 ? "99+" : count}
                          <span className="sr-only"> need attention</span>
                        </span>
                      ))}
                    {item.children && !collapsed && <span aria-hidden className="w-6" />}
                  </Link>
                  {item.children && !collapsed && (
                    <button
                      type="button"
                      onClick={() => setOpened(open && !active ? null : item.href)}
                      disabled={active}
                      aria-expanded={open}
                      aria-controls={subId}
                      aria-label={`${open ? "Hide" : "Show"} ${item.label} menu`}
                      className="absolute right-1 grid h-8 w-8 place-items-center rounded-md text-white/70 hover:bg-white/10 hover:text-white disabled:cursor-default disabled:hover:bg-transparent"
                    >
                      <ChevronDown
                        aria-hidden
                        className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
                      />
                    </button>
                  )}
                </div>
                {open && item.children && (
                  <ul id={subId} className="mb-1 mt-0.5 space-y-0.5 rounded-lg bg-black/15 py-1">
                    {item.children.map((c) => {
                      const on = isActive(c, path, item.children);
                      return (
                        <li key={c.href}>
                          <Link
                            href={c.href}
                            aria-current={on ? "page" : undefined}
                            className={`flex min-h-9 items-center rounded-md py-1.5 pl-11 pr-3 text-[13px] transition-colors focus-visible:outline-2 focus-visible:outline-signal ${
                              on ? "font-semibold text-white" : "text-white/65 hover:text-white"
                            }`}
                          >
                            {on && (
                              <span
                                aria-hidden
                                className="mr-2 h-1.5 w-1.5 shrink-0 rounded-full bg-leaf"
                              />
                            )}
                            {c.label}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
    </>
  );
}

/**
 * Builds the global search part of the store administration interface. The caller supplies its
 * current data and options; this function returns the content and controls displayed for that
 * section.
 */
function GlobalSearch({ perms }: { perms: Perm[] }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const listId = useId();
  const box = useRef<HTMLFormElement>(null);
  const targets = [
    ...(perms.includes("orders") ? [{ href: "/dashboard/orders", label: "orders" }] : []),
    ...(perms.includes("lots") ? [{ href: "/dashboard/lots", label: "products" }] : []),
    ...(perms.includes("customers") ? [{ href: "/dashboard/customers", label: "customers" }] : []),
  ];

  useEffect(() => {
    if (!open) return;
    /**
     * Responds to down in store administration. It connects the user event to the corresponding
     * local update or server request.
     */
    const onDown = (e: MouseEvent) => !box.current?.contains(e.target as Node) && setOpen(false);
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open]);

  if (!targets.length) return null;
  const term = q.trim();
  return (
    <form
      ref={box}
      role="search"
      className="relative hidden min-w-0 max-w-md flex-1 md:block"
      onSubmit={(e) => {
        e.preventDefault();
        if (!term) return;
        setOpen(false);
        router.push(`${targets[0].href}?q=${encodeURIComponent(term)}`);
      }}
    >
      <Search
        aria-hidden
        className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
      />
      <input
        type="search"
        value={q}
        onChange={(e) => {
          setQ(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => e.key === "Escape" && setOpen(false)}
        placeholder={`Search ${targets
          .map((t) => t.label)
          .join(", ")
          .replace(/, ([^,]*)$/, " and $1")}…`}
        role="combobox"
        aria-autocomplete="list"
        aria-label="Search the admin"
        aria-controls={listId}
        aria-expanded={open && !!term}
        className="w-full rounded-lg border border-[#b4c6d8] bg-white py-2 pl-9 pr-3 text-sm outline-none transition-[border-color,box-shadow] hover:border-[#569bc9] focus:border-signal focus:ring-3 focus:ring-signal/20"
      />
      {open && term && (
        <ul
          id={listId}
          className="pp-pop absolute left-0 right-0 top-full mt-1 overflow-hidden rounded-xl bg-white py-1 text-sm"
        >
          {targets.map((t) => (
            <li key={t.href}>
              <Link
                href={`${t.href}?q=${encodeURIComponent(term)}`}
                onClick={() => setOpen(false)}
                className="flex items-center gap-2 px-3 py-2 hover:bg-sand focus-visible:bg-sand focus-visible:outline-none"
              >
                <Search aria-hidden className="h-3.5 w-3.5 text-muted" /> Search {t.label} for{" "}
                <strong className="truncate">“{term}”</strong>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </form>
  );
}

/**
 * "+ New" in the top bar, like WooCommerce's admin bar: add a product, coupon, page or post, or a
 * staff member, depending on what the user may do.
 */
function NewMenu({ role, perms }: { role: string; perms: Perm[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const links = [
    perms.includes("lots") && { href: "/dashboard/new", label: "Product" },
    perms.includes("promotions") && {
      href: "/dashboard/promotions#new-promotion",
      label: "Coupon",
    },
    perms.includes("content") && { href: "/dashboard/content/new?type=PAGE", label: "Page" },
    perms.includes("content") && { href: "/dashboard/content/new?type=POST", label: "Blog post" },
    role === "ADMIN" &&
      perms.includes("staff") && { href: "/dashboard/staff", label: "Staff member" },
  ].filter(Boolean) as { href: string; label: string }[];
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);
  if (!links.length) return null;
  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-signal px-3 text-sm font-semibold text-white hover:bg-signal-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal"
      >
        <Plus aria-hidden className="h-4 w-4" />
        <span>New</span>
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          className="pp-pop absolute right-0 mt-2 w-52 rounded-xl bg-white p-1.5 text-sm"
        >
          {links.map((l) => (
            <Link
              key={l.href}
              role="menuitem"
              href={l.href}
              onClick={() => setOpen(false)}
              className="flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-sand"
            >
              <Plus aria-hidden className="h-3.5 w-3.5 text-muted" /> {l.label}
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

/**
 * Builds the user menu part of the store administration interface. The caller supplies its current
 * data and options; this function returns the content and controls displayed for that section.
 */
function UserMenu({ user }: { user: ShellUser }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuId = useId();
  const role = ROLE_INFO[asRole(user.role)];
  const initials =
    user.name
      .split(/\s+/)
      .map((w) => w[0])
      .join("")
      .slice(0, 2)
      .toUpperCase() || "?";

  useEffect(() => {
    if (!open) return;
    /**
     * Responds to down in store administration. It connects the user event to the corresponding
     * local update or server request.
     */
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    /**
     * Responds to key in store administration. It connects the user event to the corresponding
     * local update or server request.
     */
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        className="flex items-center gap-2 rounded-full p-1 pr-1 hover:bg-sand focus-visible:outline-2 focus-visible:outline-signal sm:pr-3"
      >
        <span className="grid h-8 w-8 place-items-center rounded-full bg-ink font-display text-xs font-bold text-white">
          {initials}
        </span>
        <span className="hidden text-left leading-tight sm:block">
          <span className="block max-w-[10rem] truncate text-sm font-semibold">{user.name}</span>
          <span className="text-[11px] text-muted">{role.label}</span>
        </span>
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          className="pp-pop absolute right-0 mt-2 w-64 max-w-[calc(100vw-1.5rem)] rounded-xl bg-white p-2 text-sm"
        >
          <div className="px-3 py-2">
            <p className="truncate font-semibold">{user.name}</p>
            <p className="truncate text-xs text-muted">{user.email}</p>
            <Badge tone={role.tone} className="mt-2">
              {role.label}
            </Badge>
          </div>
          <div className="my-1" />
          <Link
            role="menuitem"
            href="/"
            className="flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-sand"
            onClick={() => setOpen(false)}
          >
            <ExternalLink aria-hidden className="h-4 w-4 text-muted" /> View site
          </Link>
          <Link
            role="menuitem"
            href="/account"
            className="flex items-center gap-2 rounded-lg px-3 py-2 hover:bg-sand"
            onClick={() => setOpen(false)}
          >
            <User aria-hidden className="h-4 w-4 text-muted" /> My account
          </Link>
          <form action={logout}>
            <button
              role="menuitem"
              className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-muted hover:bg-sand"
            >
              <LogOut aria-hidden className="h-4 w-4" /> Sign out
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

/**
 * WooCommerce-style tabs across the top of every Settings page (Business profile, Store, Checkout
 * & payments, Emails…), so staff can move between settings without opening the menu.
 */
function SettingsTabs({ role, perms, path }: { role: string; perms: Perm[]; path: string }) {
  const settings = visibleNav(role, perms).find((i) => i.label === "Settings");
  if (!settings?.children || !sectionActive(settings, path)) return null;
  return (
    <nav aria-label="Settings sections" className="-mt-2 mb-6 overflow-x-auto border-b border-line">
      <ul className="flex min-w-max gap-1">
        {settings.children.map((c) => {
          const on = isActive(c, path, settings.children);
          return (
            <li key={c.href}>
              <Link
                href={c.href}
                aria-current={on ? "page" : undefined}
                className={`-mb-px block border-b-2 px-3 py-2.5 text-sm font-semibold transition ${
                  on
                    ? "border-signal text-signal-dark"
                    : "border-transparent text-muted hover:border-line hover:text-ink"
                }`}
              >
                {c.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
