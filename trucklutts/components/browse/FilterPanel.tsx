"use client";

/**
 * @file Provides the filter panel interface used for filter panel. Parent pages pass in the
 * information to display; this file groups the related presentation and interaction code.
 */

import { useState } from "react";
import Link from "next/link";
import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { useT } from "@/i18n/client";

/**
 * Collapsible wrapper for the browse filters. Below lg the filters sit behind a toggle so results
 * show first; from lg up they are always visible as a sidebar.
 */
export function FilterPanel({
  activeCount,
  children,
  resetHref,
}: {
  activeCount: number;
  children: React.ReactNode;
  resetHref: string;
}) {
  const t = useT();
  const [open, setOpen] = useState(false);
  return (
    <aside aria-label={t("Inventory filters")} className="min-w-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-controls="lot-filters"
        className="flex min-h-12 w-full items-center justify-between gap-3 rounded-xl border border-line bg-sand px-4 py-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-signal lg:hidden"
      >
        <span className="inline-flex items-center gap-2">
          <SlidersHorizontal aria-hidden className="h-4 w-4" />
          {t("Filters")}
          {activeCount > 0 && (
            <span className="grid h-5 min-w-5 place-items-center rounded-full bg-ink px-1.5 text-[11px] font-bold text-white">
              {activeCount}
            </span>
          )}
        </span>
        <ChevronDown
          aria-hidden
          className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`}
        />
      </button>
      <div
        id="lot-filters"
        className={`${open ? "mt-4 block" : "hidden"} space-y-4 lg:mt-0 lg:block`}
      >
        <div className="flex items-center justify-between gap-3 px-1 py-1">
          <h2 className="inline-flex items-center gap-2 font-display text-lg font-bold">
            <SlidersHorizontal aria-hidden className="h-4 w-4 text-signal" />
            {t("Filters")}
          </h2>
          {activeCount > 0 && (
            <Link
              href={resetHref}
              className="text-xs font-semibold text-signal-dark underline underline-offset-4"
            >
              {t("Clear all")}
            </Link>
          )}
        </div>
        {children}
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="btn-dark min-h-11 w-full lg:hidden"
        >
          {t("Show results")}
        </button>
      </div>
    </aside>
  );
}
