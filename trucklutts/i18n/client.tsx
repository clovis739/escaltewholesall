"use client";

/**
 * @file Language support for client. This module supplies translated wording or translation
 * helpers so pages can present the same feature in the selected language.
 */

import { createContext, useContext, useMemo, type ReactNode } from "react";
import {
  DEFAULT_LOCALE,
  localizeHref,
  makeT,
  type Dictionary,
  type Locale,
  type TFunction,
} from "./config";
import { money as formatMoney } from "@/lib/format";

type Ctx = {
  locale: Locale;
  t: TFunction;
  lh: (href: string) => string;
  money: typeof formatMoney;
};
const I18nContext = createContext<Ctx>({
  locale: DEFAULT_LOCALE,
  t: makeT(null),
  lh: (h) => h,
  money: formatMoney,
});

/**
 * Set once in the root layout with the request's language and dictionary.
 */
export function I18nProvider({
  locale,
  dict,
  children,
}: {
  locale: Locale;
  dict: Dictionary | null;
  children: ReactNode;
}) {
  const value = useMemo<Ctx>(
    () => ({
      locale,
      t: makeT(dict),
      lh: (h: string) => localizeHref(h, locale),
      money: (cents, opts = {}) => formatMoney(cents, { ...opts, locale }),
    }),
    [locale, dict],
  );
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

/**
 * { locale, t, lh } for client components.
 */
export const useI18n = () => useContext(I18nContext);
/**
 * Provides the shared t state or behavior to an interface component. Components call this helper
 * to reuse the same interaction rules.
 */
export const useT = () => useContext(I18nContext).t;
