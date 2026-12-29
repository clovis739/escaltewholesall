import "server-only";

/**
 * @file Fetches the European Central Bank's daily reference rates (via frankfurter.app, no key)
 * for the local-currency estimates at checkout. The response is cached for twelve hours; if the
 * service cannot be reached, estimates fall back to the fixed rates in lib/currency.ts only
 * (Mexican pesos and the Gulf pegs) and other buyers simply see USD.
 */

import { withFixedRates, type FxRates } from "./currency";

const ECB_URL = "https://api.frankfurter.app/latest?from=USD";

/** Today's rates per 1 USD, never throwing. */
export async function getFxRates(): Promise<FxRates> {
  try {
    const res = await fetch(ECB_URL, {
      next: { revalidate: 43200 },
      signal: AbortSignal.timeout(4000),
    });
    if (!res.ok) return withFixedRates(null);
    const data = (await res.json()) as { date?: unknown; rates?: unknown };
    if (typeof data.date !== "string" || !data.rates || typeof data.rates !== "object")
      return withFixedRates(null);
    const rates: Record<string, number> = {};
    for (const [code, value] of Object.entries(data.rates as Record<string, unknown>))
      if (/^[A-Z]{3}$/.test(code) && typeof value === "number" && value > 0) rates[code] = value;
    return withFixedRates({ date: data.date, source: "European Central Bank", rates });
  } catch {
    return withFixedRates(null);
  }
}
