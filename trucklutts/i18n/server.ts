/**
 * @file Language support for server. This module supplies translated wording or translation
 * helpers so pages can present the same feature in the selected language.
 */

import "server-only";
import { cache } from "react";
import { db } from "@/lib/db";
import { cachedPublic } from "@/lib/public-cache";
import {
  DEFAULT_LOCALE,
  localizeHref,
  makeT,
  type Dictionary,
  type Locale,
  type TFunction,
} from "./config";
import { ES } from "./es";
import { ES_MX } from "./es-mx";
import ES_COMPLETE from "./es-complete.json";
import { money as formatMoney } from "@/lib/format";

/**
 * Saved Spanish translations from Admin → Site settings → Translations (key "i18n.es"): English
 * text → Spanish.
 */
export const TRANSLATIONS_KEY = "i18n.es";

// The public site uses English regardless of saved preferences and request headers.
export const getLocale = cache(async (): Promise<Locale> => DEFAULT_LOCALE);

/**
 * Owner-edited translations stored in the database (override the built-in ones).
 */
export const getSavedTranslations = cache(async (): Promise<Dictionary> => {
  try {
    const row = await db.siteSetting.findUnique({
      where: { key: TRANSLATIONS_KEY },
      select: { value: true },
    });
    if (!row) return {};
    const v = typeof row.value === "string" ? JSON.parse(row.value) : row.value;
    return v && typeof v === "object" ? (v as Dictionary) : {};
  } catch {
    return {};
  }
});

const getPublicTranslations = cachedPublic(async () => {
  const row = await db.siteSetting.findUnique({
    where: { key: TRANSLATIONS_KEY },
    select: { value: true },
  });
  const value = row ? JSON.parse(row.value) : {};
  return value && typeof value === "object" ? (value as Dictionary) : {};
}, "spanish-translations");

/**
 * Spanish dictionary: built-in translations + the owner's own (owner wins).
 */
export const getSpanishDictionary = cache(async (): Promise<Dictionary> => {
  const saved = await getPublicTranslations().catch(() => ({}) as Dictionary);
  const clean = Object.fromEntries(
    Object.entries(saved).filter(([, v]) => typeof v === "string" && v.trim()),
  );
  // Old imported source-link translations must not be serialized into public page data.
  const supplierLink =
    /https?:\/\/(?:www\.)?(?:truckloadliquidations\.com|smartsourcewholesale\.com)(?:[/?#]|$)/i;
  const merged: Dictionary = Object.fromEntries(
    Object.entries({ ...ES, ...ES_MX, ...ES_COMPLETE, ...clean }).filter(
      ([key, value]) => !supplierLink.test(key) && !supplierLink.test(value),
    ),
  );
  // Follow a business rename: "About Escalate Wholesale" → "About <new name>" in both the English key and the Spanish text.
  try {
    const { getPublicStoredSettings, rebrandText } = await import("@/lib/settings");
    const brand = (await getPublicStoredSettings()).business.name;
    return Object.fromEntries(
      Object.entries(merged).map(([k, v]) => [rebrandText(k, brand), rebrandText(v, brand)]),
    );
  } catch {
    return merged;
  }
});

/**
 * Dictionary for the current request (null in English).
 */
const getEnglishDictionary = cache(async (): Promise<Dictionary> => {
  const row = await db.siteSetting.findUnique({
    where: { key: "i18n.en" },
    select: { value: true },
  });
  try {
    const value = row ? JSON.parse(row.value) : {};
    return Object.fromEntries(
      Object.entries(value).filter(
        (entry): entry is [string, string] => typeof entry[1] === "string",
      ),
    );
  } catch {
    return {};
  }
});
export const getDictionary = cache(async (): Promise<Dictionary | null> =>
  (await getLocale()) === "es" ? getSpanishDictionary() : getEnglishDictionary(),
);

/**
 * t("English text", { vars }) for server components, plus lh("/path") for locale-aware links.
 */
export const getI18n = cache(async () => {
  const locale = await getLocale();
  const dict = await getDictionary();
  return {
    locale,
    t: makeT(dict),
    lh: (href: string) => localizeHref(href, locale),
    money: (cents: number, opts: { cents?: boolean } = {}) =>
      formatMoney(cents, { ...opts, locale }),
  };
});

/**
 * Public controls, shared status copy and accessible labels use the same dictionary as SSR.
 */
export const getClientDictionary = cache(async (): Promise<Dictionary | null> => {
  return getDictionary();
});

/**
 * t() for a given language outside the current request (e.g. emails to a customer who uses
 * Spanish).
 */
export async function getTFor(locale: Locale): Promise<TFunction> {
  return makeT(locale === "es" ? await getSpanishDictionary() : await getEnglishDictionary());
}

/**
 * Retrieves t for server. Callers use the returned information to prepare the next screen or
 * operation.
 */
export async function getT(): Promise<TFunction> {
  return (await getI18n()).t;
}
