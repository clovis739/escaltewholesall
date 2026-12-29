/**
 * @file Defines how English/USD and Mexican Spanish/MXN amounts are displayed. Currency conversion
 * is for presentation; source prices and order calculations remain in integer USD cents.
 */

import market from "../content/mexico-market.json";
export { market };
/**
 * Source catalog, carts and existing orders remain USD cents; MXN is a reference display.
 */
export function toMxnCents(usdCents: number) {
  return Math.round(usdCents * market.usdToMxn);
}
/**
 * Converts a displayed MXN amount back to source USD cents using the configured reference rate.
 * Filters use this conversion to compare a visitor's MXN price range with stored inventory prices.
 */
export function fromMxnCents(mxnCents: number) {
  return Math.round(mxnCents / market.usdToMxn);
}
/**
 * Formats the original USD amount without converting currency. The product page can show this
 * reference alongside its approximate Mexican-peso display.
 */
export function sourceMoney(usdCents: number) {
  return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(
    usdCents / 100,
  );
}
export const MEXICO_STATES = [
  "Aguascalientes",
  "Baja California",
  "Baja California Sur",
  "Campeche",
  "Chiapas",
  "Chihuahua",
  "Ciudad de México",
  "Coahuila",
  "Colima",
  "Durango",
  "Estado de México",
  "Guanajuato",
  "Guerrero",
  "Hidalgo",
  "Jalisco",
  "Michoacán",
  "Morelos",
  "Nayarit",
  "Nuevo León",
  "Oaxaca",
  "Puebla",
  "Querétaro",
  "Quintana Roo",
  "San Luis Potosí",
  "Sinaloa",
  "Sonora",
  "Tabasco",
  "Tamaulipas",
  "Tlaxcala",
  "Veracruz",
  "Yucatán",
  "Zacatecas",
];
