/**
 * @file Provides shared price, condition and inventory display helpers. Centralizing these rules
 * keeps cards, product pages and checkout from describing the same lot differently.
 */

import { toMxnCents } from "./market";
/**
 * Turns an amount stored in USD cents into the price a visitor reads. English uses a dollar sign;
 * Spanish converts the display to approximate MXN without changing the stored amount.
 *
 * For example, 10000 cents displays as $100 in English. The optional cents flag controls whether
 * decimal places are shown.
 */
export function money(cents: number, opts: { cents?: boolean; locale?: "en" | "es" } = {}) {
  const mexico = opts.locale === "es";
  if (mexico) cents = toMxnCents(cents);
  const showCents = opts.cents ?? cents % 100 !== 0;
  return (
    new Intl.NumberFormat(mexico ? "es-MX" : "en-US", {
      style: "currency",
      currency: mexico ? "MXN" : "USD",
      minimumFractionDigits: showCents ? 2 : 0,
      maximumFractionDigits: showCents ? 2 : 0,
    }).format(cents / 100) + (mexico ? " MXN aprox." : "")
  );
}

/**
 * Calculates the lot price as a percentage of its stated original retail value. A missing retail
 * value returns zero rather than dividing by zero.
 */
export function pctOfRetail(priceCents: number, msrpCents: number) {
  if (!msrpCents) return 0;
  return Math.round((priceCents / msrpCents) * 100);
}

export const CONDITIONS: Record<string, { label: string; tone: string; note: string }> = {
  NEW: {
    label: "New / Overstock",
    tone: "bg-moss/10 text-moss",
    note: "Unopened retail overstock in original packaging.",
  },
  SHELF_PULL: {
    label: "Shelf Pull",
    tone: "bg-sky-100 text-sky-800",
    note: "Pulled from store shelves; may have price stickers or light box wear.",
  },
  CUSTOMER_RETURN: {
    label: "Customer Return",
    tone: "bg-amber-100 text-amber-800",
    note: "Returned by shoppers. Untested; expect a mix of working, cosmetic and defective.",
  },
  MIXED: {
    label: "Mixed Condition",
    tone: "bg-violet-100 text-violet-800",
    note: "A blend of new, shelf-pull and returned goods.",
  },
  SALVAGE: {
    label: "Salvage",
    tone: "bg-rust/10 text-rust",
    note: "Damaged or for parts. Sold as-is for repair and resale professionals.",
  },
};

/**
 * Converts a saved condition code into its readable label. Unknown codes are returned unchanged so
 * a newly added value is not silently hidden.
 */
export function conditionLabel(c: string) {
  return CONDITIONS[c]?.label ?? c;
}

/**
 * Turns a title into a lowercase, hyphen-separated piece of a website address. Punctuation and
 * repeated separators are removed so links remain predictable.
 */
export function slugify(s: string) {
  return s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export const BADGES: Record<string, { label: string; short: string }> = {
  WOMEN_OWNED: { label: "Women-owned", short: "Women-owned" },
  VETERAN_OWNED: { label: "Veteran-owned", short: "Veteran-owned" },
  SMALL_BIZ: { label: "Small business", short: "Small biz" },
  LOCAL_PICKUP: { label: "Warehouse pickup", short: "Pickup" },
  FAST_SHIP: { label: "Ships within 48 hours", short: "Ships in 48h" },
  TRUCKLOADS: { label: "Sells full truckloads", short: "Truckloads" },
};

/**
 * Reads the comma-separated store badges and keeps only recognized values. Empty or unknown badge
 * names do not create blank labels in the interface.
 */
export function parseBadges(s: string | null | undefined) {
  return (s ?? "")
    .split(",")
    .map((b) => b.trim())
    .filter((b) => BADGES[b]);
}

export const BUSINESS_TYPES = [
  "Bin store",
  "Discount / dollar store",
  "Online reseller",
  "Flea market vendor",
  "Pawn / thrift shop",
  "Auction house",
  "Refurbisher / repair shop",
  "Exporter",
  "Other",
];

/**
 * Creates a short name badge from the first letters of up to two words. This is used when a person
 * or store has no portrait to display.
 */
export function initials(name: string) {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .filter(Boolean)
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

/**
 * Describes how recently a saved event happened, such as 'just now' or '2h ago'. Older dates use a
 * normal date label instead of an increasingly large hour count.
 */
export function timeAgo(d: Date) {
  const s = Math.floor((Date.now() - d.getTime()) / 1000);
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const days = Math.floor(h / 24);
  if (days < 30) return `${days}d ago`;
  return d.toLocaleDateString();
}

// ---------- Liquidation store: lot sizes and sources ----------

export const LOT_SIZES: Record<string, { label: string; plural: string; note: string }> = {
  CASE: {
    label: "Case pack",
    plural: "Case packs",
    note: "Boxes shipped by parcel — the easiest way to start.",
  },
  PALLET: {
    label: "Pallet",
    plural: "Pallets",
    note: "One or a few pallets shipped by LTL freight.",
  },
  TRUCKLOAD: {
    label: "Truckload",
    plural: "Truckloads",
    note: "18–26 pallets on a full trailer for volume buyers.",
  },
};

export const SOURCES = [
  "Big-box retailer returns",
  "Online marketplace returns",
  "Department store overstock",
  "Home improvement retailer",
  "Warehouse club",
  "Specialty retailer",
  "Manufacturer overstock",
  "Closeout / store closure",
];

export const US_STATES = ["AZ", "MN", "NJ", "OH", "TX", "WA"];

/**
 * Provides the state of step used by format.
 */
export function stateOf(shipsFrom: string) {
  return (
    shipsFrom.match(/,\s*([A-Z]{2})(?:\s+\d{5}(?:-\d{4})?)?(?:\s*,|\s*$)/i)?.[1].toUpperCase() ??
    shipsFrom.split(",").pop()?.trim() ??
    ""
  );
}

/**
 * Returns the fixed price that can be used to purchase this lot, or no purchasable price when the
 * listing cannot provide a valid full-lot amount. This prevents a missing or unit-only quote from
 * becoming a made-up checkout total.
 */
export function purchasePrice(lot: {
  status: string;
  priceCents: number;
  quoteOnly?: boolean;
}): number | null {
  return lot.status === "ACTIVE" && !lot.quoteOnly && lot.priceCents > 0 ? lot.priceCents : null;
}
