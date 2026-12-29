"use client";

/**
 * @file Provides the filter choices interface used for filter choices. Parent pages pass in the
 * information to display; this file groups the related presentation and interaction code.
 */

import Link from "next/link";
import { useT } from "@/i18n/client";
import { useId, useState } from "react";
import { Check, ChevronDown, Search, X } from "lucide-react";

export type FilterChoice = {
  label: string;
  href: string;
  selected: boolean;
  count?: number;
  note?: string;
  children?: FilterChoice[];
};
type Group = { label: string; options: FilterChoice[] };

/**
 * Builds the choice part of the filter choices interface. The caller supplies its current data and
 * options; this function returns the content and controls displayed for that section.
 */
function Choice({ option }: { option: FilterChoice }) {
  const t = useT();
  return (
    <li>
      <Link
        prefetch={false}
        href={option.href}
        aria-current={option.selected ? "true" : undefined}
        className={`flex min-h-11 items-center gap-2 rounded-lg px-2.5 py-2 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal ${option.selected ? "bg-ink font-semibold text-white" : "text-ink hover:bg-sand"}`}
      >
        <span
          aria-hidden
          className={`grid h-4 w-4 shrink-0 place-items-center rounded-full border ${option.selected ? "border-leaf bg-leaf text-ink" : "border-muted/40"}`}
        >
          {option.selected && <Check className="h-3 w-3" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block leading-snug">{t(option.label)}</span>
          {option.note && (
            <span
              className={`mt-1 block text-[11px] font-normal leading-relaxed ${option.selected ? "text-white/80" : "text-muted"}`}
            >
              {option.note}
            </span>
          )}
        </span>
        {option.count !== undefined && (
          <span
            className={`grid h-6 min-w-7 shrink-0 place-items-center rounded-md px-1.5 text-[11px] font-semibold tabular-nums ${option.selected ? "bg-white/15 text-white" : "bg-sand text-muted"}`}
          >
            <span className="sr-only">{t("Matching lots: ")}</span>
            {option.count}
          </span>
        )}
      </Link>
      {option.selected && !!option.children?.length && (
        <ul className="ml-4 mt-1 space-y-1 border-l border-line pl-2">
          {option.children.map((child) => (
            <Choice key={child.href} option={child} />
          ))}
        </ul>
      )}
    </li>
  );
}

/**
 * Search narrows the choices locally; navigation applies one facet and preserves other filters.
 */
export function FilterChoices({
  title,
  options = [],
  groups,
  searchLabel,
  reset,
  hint,
}: {
  title: string;
  options?: FilterChoice[];
  groups?: Group[];
  searchLabel?: string;
  reset?: FilterChoice;
  hint?: string;
}) {
  const t = useT();
  const id = useId();
  const [query, setQuery] = useState("");
  const normalized = query.trim().toLocaleLowerCase();
  /**
   * Provides the matches step used by filter choices.
   */
  const matches = (option: FilterChoice) => option.label.toLocaleLowerCase().includes(normalized);
  const visible = options.filter(matches);
  const filteredGroups = groups
    ?.map((group) => ({
      ...group,
      options: group.options.filter(
        (option) => group.label.toLocaleLowerCase().includes(normalized) || matches(option),
      ),
    }))
    .filter((group) => group.options.length);
  const selected = [...options, ...(groups?.flatMap((group) => group.options) ?? [])].some(
    (option) => option.selected,
  );
  return (
    <section
      aria-labelledby={id}
      className="overflow-hidden rounded-2xl border border-line bg-white shadow-sm"
    >
      <div className="border-b border-line px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <h3 id={id} className="font-display text-[15px] font-bold">
            {title}
          </h3>
          {selected && reset && (
            <Link
              prefetch={false}
              href={reset.href}
              className="py-1 text-xs font-semibold text-signal-dark underline underline-offset-4"
            >
              {t("Clear")}
            </Link>
          )}
        </div>
        {hint && <p className="mt-1 text-[11px] leading-relaxed text-muted">{t(hint)}</p>}
      </div>
      <div className="space-y-3 p-3">
        {searchLabel && (
          <div className="relative">
            <Search
              aria-hidden
              className="pointer-events-none absolute left-3 top-3.5 h-4 w-4 text-muted"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              aria-label={searchLabel}
              placeholder={searchLabel}
              className="input min-h-11 pl-9 pr-10 text-sm"
            />
            {query && (
              <button
                type="button"
                aria-label={`Clear ${title.toLowerCase()} search`}
                onClick={() => setQuery("")}
                className="absolute right-0 top-0 grid h-11 w-10 place-items-center text-muted"
              >
                <X aria-hidden className="h-4 w-4" />
              </button>
            )}
          </div>
        )}
        {reset && (
          <ul>
            <Choice option={reset} />
          </ul>
        )}
        {filteredGroups ? (
          <div className="space-y-1">
            {filteredGroups.map((group) => (
              <details
                key={`${group.label}-${normalized ? "search" : "browse"}`}
                open={
                  Boolean(normalized) ||
                  group.options.some((option) => option.selected) ||
                  undefined
                }
                className="group/filter rounded-lg border border-line/70"
              >
                <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-lg px-2.5 py-2 text-[12px] font-semibold focus-visible:outline-2 focus-visible:outline-signal [&::-webkit-details-marker]:hidden">
                  <span className="min-w-0 flex-1">{group.label}</span>
                  <span className="text-[10px] tabular-nums text-muted">
                    {group.options.length}
                  </span>
                  <ChevronDown
                    aria-hidden
                    className="h-3.5 w-3.5 shrink-0 text-muted transition-transform group-open/filter:rotate-180"
                  />
                </summary>
                <ul className="space-y-1 px-1.5 pb-1.5">
                  {group.options.map((option) => (
                    <Choice key={option.href} option={option} />
                  ))}
                </ul>
              </details>
            ))}
          </div>
        ) : (
          <ul
            className={`space-y-1 ${searchLabel ? "max-h-72 overflow-y-auto overscroll-contain pr-1" : ""}`}
          >
            {visible.map((option) => (
              <Choice key={option.href} option={option} />
            ))}
          </ul>
        )}
        {(filteredGroups ? !filteredGroups.length : !visible.length) && (
          <p role="status" className="rounded-lg bg-sand p-3 text-sm text-muted">
            {t("No matching options. Try a different search.")}
          </p>
        )}
      </div>
    </section>
  );
}
