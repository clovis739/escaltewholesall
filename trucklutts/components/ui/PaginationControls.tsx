"use client";

/**
 * @file Provides the pagination controls interface used for pagination controls. Parent pages pass
 * in the information to display; this file groups the related presentation and interaction code.
 */

import Link from "next/link";
import { NextIcon, PrevIcon } from "@/components/Icons";
import { useI18n } from "@/i18n/client";
import {
  pageCount,
  pageHref,
  pageParam,
  pageWindow,
  type PaginationParams,
} from "@/lib/pagination";

export type PagerProps = {
  page: number;
  perPage: number;
  total: number;
  params?: PaginationParams;
  param?: string;
  hash?: string;
  noun?: string;
  showSummary?: boolean;
  className?: string;
} & (
  { base: string; onPageChange?: never } | { base?: never; onPageChange: (page: number) => void }
);

/**
 * One pagination UI for storefront, articles, buyer/admin lists and local editor state.
 */
export function PaginationControls({
  base,
  params = {},
  param = "page",
  hash,
  page: requestedPage,
  perPage,
  total,
  noun = "items",
  showSummary = false,
  className = "mt-8",
  onPageChange,
}: PagerProps) {
  const { t, lh, locale } = useI18n();
  const pages = pageCount(total, perPage);
  const page = pageParam(requestedPage, pages);
  if (pages <= 1) return null;
  /**
   * Provides the href step used by pagination controls.
   */
  const href = (number: number) => pageHref(lh(base ?? "/"), params, number, param, hash);
  const numberFormat = new Intl.NumberFormat(locale === "es" ? "es-MX" : "en-US");
  const common =
    "inline-flex min-h-11 min-w-11 items-center justify-center rounded-full border px-3 text-sm font-semibold tabular-nums transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-signal";
  const normal = `${common} border-line bg-white text-ink hover:border-signal hover:bg-sand`;
  const disabled = `${common} border-transparent bg-sand/60 text-muted/60`;
  /**
   * Provides the control step used by pagination controls.
   */
  const control = (
    number: number,
    label: string,
    content: React.ReactNode,
    off: boolean,
    rel: "prev" | "next",
  ) =>
    off ? (
      <span className={disabled} aria-label={label} aria-disabled="true">
        {content}
      </span>
    ) : onPageChange ? (
      <button
        type="button"
        onClick={() => onPageChange(number)}
        className={normal}
        aria-label={label}
      >
        {content}
      </button>
    ) : (
      <Link prefetch={false} href={href(number)} rel={rel} className={normal} aria-label={label}>
        {content}
      </Link>
    );
  return (
    <nav
      aria-label={t("Pagination")}
      data-pagination="shared"
      className={`flex min-w-0 flex-col items-center gap-3 ${className}`}
    >
      <div className="flex max-w-full items-center justify-center gap-1 sm:gap-1.5">
        {control(
          page - 1,
          t("Previous page"),
          <>
            <PrevIcon />
            <span>{t("Prev")}</span>
          </>,
          page === 1,
          "prev",
        )}
        <span
          aria-live={onPageChange ? "polite" : undefined}
          aria-atomic="true"
          className="px-2 text-xs font-semibold tabular-nums sm:hidden"
        >
          {t("Page {page} of {pages}", { page, pages })}
        </span>
        <div className="hidden items-center gap-1.5 sm:flex">
          {pageWindow(page, pages).map((number, index) =>
            number === null ? (
              <span key={`gap-${index}`} aria-hidden="true" className="px-1 text-muted">
                …
              </span>
            ) : number === page ? (
              <span
                key={number}
                aria-current="page"
                aria-label={t("Page {n}", { n: number })}
                className={`${common} border-ink bg-ink text-white`}
              >
                {number}
              </span>
            ) : onPageChange ? (
              <button
                key={number}
                type="button"
                onClick={() => onPageChange(number)}
                aria-label={t("Page {n}", { n: number })}
                className={normal}
              >
                {number}
              </button>
            ) : (
              <Link
                key={number}
                prefetch={false}
                href={href(number)}
                aria-label={t("Page {n}", { n: number })}
                className={normal}
              >
                {number}
              </Link>
            ),
          )}
        </div>
        {control(
          page + 1,
          t("Next page"),
          <>
            <span>{t("Next")}</span>
            <NextIcon />
          </>,
          page === pages,
          "next",
        )}
      </div>
      {showSummary && (
        <p className="text-xs text-muted">
          {t("Showing {from}–{to} of {total} {noun}", {
            from: numberFormat.format((page - 1) * perPage + 1),
            to: numberFormat.format(Math.min(total, page * perPage)),
            total: numberFormat.format(total),
            noun: t(noun),
          })}
        </p>
      )}
    </nav>
  );
}
