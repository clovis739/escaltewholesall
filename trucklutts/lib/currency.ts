/**
 * @file Local-currency estimates shown next to USD amounts at checkout and on order pages.
 * Everything a buyer pays, and every order record, stays in USD cents; these amounts are a
 * reference only. Mexican pesos use the site's Banco de México FIX rate (content/mexico-market.json),
 * other currencies the European Central Bank daily reference rates (see lib/fx.ts). Gulf currencies
 * are fixed to the dollar, so their official pegs are used.
 */

import { market } from "./market";

/** Exchange rates: units of each currency per 1 USD, with the date and source they come from. */
export type FxRates = { date: string; source: string; rates: Record<string, number> };

/** Currencies pegged to the US dollar at a fixed official rate. */
export const USD_PEGS: Record<string, number> = {
  AED: 3.6725,
  SAR: 3.75,
  QAR: 3.64,
  BHD: 0.376,
  OMR: 0.3845,
  JOD: 0.709,
};

const EURO =
  "AD AT BE BG BL CY DE EE ES FI FR GF GP GR HR IE IT LT LU LV MC ME MF MQ MT NL PM PT SI SK SM VA XK";

/** Checkout country (ISO code) → the currency its buyers think in, where we have a rate for it. */
export const COUNTRY_CURRENCY: Record<string, string> = {
  ...Object.fromEntries(EURO.split(" ").map((c) => [c, "EUR"])),
  GB: "GBP",
  GG: "GBP",
  JE: "GBP",
  IM: "GBP",
  GI: "GBP",
  FK: "GBP",
  CA: "CAD",
  MX: "MXN",
  JP: "JPY",
  AU: "AUD",
  KI: "AUD",
  TV: "AUD",
  NR: "AUD",
  NZ: "NZD",
  CK: "NZD",
  CH: "CHF",
  LI: "CHF",
  SE: "SEK",
  NO: "NOK",
  DK: "DKK",
  FO: "DKK",
  GL: "DKK",
  IS: "ISK",
  PL: "PLN",
  CZ: "CZK",
  HU: "HUF",
  RO: "RON",
  TR: "TRY",
  IL: "ILS",
  PS: "ILS",
  BR: "BRL",
  CN: "CNY",
  HK: "HKD",
  IN: "INR",
  ID: "IDR",
  KR: "KRW",
  MY: "MYR",
  PH: "PHP",
  SG: "SGD",
  TH: "THB",
  AE: "AED",
  SA: "SAR",
  QA: "QAR",
  BH: "BHD",
  OM: "OMR",
  JO: "JOD",
};

/** Adds the Mexican peso rate the rest of the site uses and the dollar pegs to fetched rates. */
export function withFixedRates(fetched: FxRates | null): FxRates {
  return {
    date: fetched?.date ?? market.rateDate,
    source: fetched?.source ?? "",
    rates: { ...(fetched?.rates ?? {}), ...USD_PEGS, MXN: market.usdToMxn },
  };
}

/** Date and source line for a currency, so the estimate can say where its rate comes from. */
export function rateNote(currency: string, fx: FxRates) {
  if (currency === "MXN") return { date: market.rateDate, source: "Banco de México (FIX)" };
  if (currency in USD_PEGS) return { date: "", source: "official USD peg" };
  return { date: fx.date, source: fx.source };
}

/**
 * The local currency for a shipping country, or null when it is the dollar, has no rate, or the
 * page already shows that currency (Spanish pages show pesos).
 */
export function localCurrency(countryCode: string | undefined, fx: FxRates, pageCurrency: string) {
  const c = countryCode ? COUNTRY_CURRENCY[countryCode] : undefined;
  if (!c || c === "USD" || c === pageCurrency || !fx.rates[c]) return null;
  return c;
}

/** Formats USD cents as an approximate amount in another currency, e.g. "≈ €3,412". */
export function formatLocal(usdCents: number, currency: string, fx: FxRates, locale: "en" | "es") {
  const amount = (usdCents / 100) * fx.rates[currency];
  const whole = amount >= 100;
  return (
    "≈ " +
    new Intl.NumberFormat(locale === "es" ? "es-MX" : "en-US", {
      style: "currency",
      currency,
      currencyDisplay: "symbol",
      minimumFractionDigits: whole ? 0 : 2,
      maximumFractionDigits: whole ? 0 : 2,
    }).format(amount)
  );
}
