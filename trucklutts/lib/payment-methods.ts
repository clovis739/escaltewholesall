/**
 * @file Shared rules for the manual payment methods (bank wire / ACH, Zelle, Mexico CLABE and
 * WhatsApp-arranged orders). The recipient details themselves are edited by the owner in Admin →
 * Site → Checkout; nothing here holds an account number.
 */

import type { PaymentMethodSetting } from "@/lib/settings-schema";

/** Code of the Mexico SPEI transfer method. */
export const MX_CLABE = "MX_CLABE";

/** Retired built-in method: no credit terms at checkout. */
const NOT_AT_CHECKOUT = ["NET30"];

/**
 * Every enabled method except Net 30 is offered at checkout: bank wire / ACH, Zelle, Mexico CLABE,
 * card, WhatsApp and any manual method the owner adds (Apple Pay, Chime, …). Our team
 * confirms the final total (transport, import) before any of them is paid, so orders shipping
 * outside the United States may use all of them too.
 */
export function isCheckoutPayment(id: string) {
  return !NOT_AT_CHECKOUT.includes(id);
}

/** A CLABE (Mexican interbank account number) is 18 digits. */
export const CLABE_PATTERN = /^\d{18}$/;

/** Shown with the Mexico CLABE method until the owner saves the CLABE in Admin → Site → Checkout. */
export const CLABE_PENDING_NOTE = "Our team will send you the CLABE for this transfer.";

/**
 * Fills in the details a buyer needs: the saved CLABE is added to the Mexico CLABE method's
 * payment instructions. Until one is saved, the method is still offered and says the CLABE will be
 * sent; no account number is ever made up.
 */
export function resolvePaymentMethod(method: PaymentMethodSetting): PaymentMethodSetting {
  if (method.id !== MX_CLABE) return method;
  const clabe = (method.clabe ?? "").trim();
  if (!CLABE_PATTERN.test(clabe))
    return {
      ...method,
      instructions: [method.instructions.trim(), CLABE_PENDING_NOTE].filter(Boolean).join("\n"),
    };
  return {
    ...method,
    instructions: [method.instructions.trim(), `CLABE: ${clabe}`].filter(Boolean).join("\n"),
  };
}
