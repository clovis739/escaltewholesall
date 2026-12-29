/**
 * @file Updates legacy return-policy wording when saved content is read. Only text and ordinary
 * content containers are changed; dates and other special values must remain intact.
 */

import { PURCHASE_POLICY } from "@/content/purchase-policy";

/** Align older saved marketing copy with the owner's current purchasing policy. */
export function currentReturnText(text: string): string {
  if (
    /15.day returns|60.day return|within 15 days of pickup or delivery|cancelled until we confirm|Pending orders can be cancelled from your Orders page|While an order is Pending, open it from Orders/i.test(
      text,
    )
  )
    return PURCHASE_POLICY.finalSales;
  return text.replace("Pay by card, wire/ACH or Net 30.", "Pay by bank transfer / ACH or Zelle.");
}
/**
 * Walks through ordinary content containers and updates legacy return wording. Dates and other
 * special objects are preserved so content sorting and formatting keep working.
 */
export function currentReturnCopy<T>(value: T): T {
  if (typeof value === "string") return currentReturnText(value) as T;
  if (Array.isArray(value)) return value.map(currentReturnCopy) as T;
  if (value && typeof value === "object" && Object.getPrototypeOf(value) === Object.prototype)
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, currentReturnCopy(item)]),
    ) as T;
  return value;
}
