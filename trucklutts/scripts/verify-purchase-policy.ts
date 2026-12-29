/** Exercise final-sale acceptance, cleared-funds gates and approval emails without sending mail. */
import assert from "node:assert/strict";
import {
  PURCHASE_POLICY,
  customerPurchaseNotes,
  acceptsFinalSales,
  shipmentPaymentPending,
  withPurchasePolicy,
} from "../content/purchase-policy";
import { orderApprovedEmail, type StatusOrder } from "../lib/email-templates";
import { currentReturnCopy } from "../lib/return-policy";
import { DEFAULTS } from "../lib/settings-schema";
import spanish from "../i18n/es-complete.json";
import { resolvePaymentMethod } from "../lib/payment-methods";

const notes = withPurchasePolicy("Buyer delivery note");
assert(acceptsFinalSales(notes));
assert(notes.includes("Buyer delivery note"));
assert.equal(customerPurchaseNotes(notes), "Buyer delivery note");
assert(!acceptsFinalSales("Earlier order"));
const unpaid = { notes, totalCents: 10000, amountPaidCents: 0, paidAt: null };
assert(shipmentPaymentPending(unpaid));
assert(shipmentPaymentPending({ ...unpaid, amountPaidCents: 3000 }));
assert(shipmentPaymentPending({ ...unpaid, amountPaidCents: 10000 }));
assert(!shipmentPaymentPending({ ...unpaid, amountPaidCents: 10000, paidAt: new Date() }));
assert(!shipmentPaymentPending({ ...unpaid, notes: "Earlier order" }));
assert(
  DEFAULTS.checkout.paymentMethods
    .map(resolvePaymentMethod)
    .filter((method) => method.enabled)
    .every((method) => ["WIRE", "ZELLE"].includes(method.id)),
);
const date = new Date();
const converted = currentReturnCopy({ text: "15-day returns", date });
assert.equal(converted.text, PURCHASE_POLICY.finalSales);
assert.equal(converted.date, date);
const order: StatusOrder = {
  id: "policy-check",
  number: "TEST-POLICY",
  totalCents: 10000,
  amountPaidCents: 0,
  deliveryMethod: "FREIGHT",
  paymentMethod: "WIRE",
  shipName: "Test buyer",
  shipAddress: "",
  shipCity: "",
  shipRegion: "",
  shipPostal: "",
  user: { name: "Test buyer", email: "policy-check@example.invalid" },
  items: [],
};
const mail = orderApprovedEmail(order, "Pay using reference <TEST>");
assert(mail.html.includes("&lt;TEST&gt;"));
assert(mail.text.includes("TEST-POLICY"));
assert(!mail.text.includes("Your payment has been recorded"));
assert(
  orderApprovedEmail({ ...order, amountPaidCents: 10000 }, "").text.includes(
    "Your payment has been recorded",
  ),
);
const translated = orderApprovedEmail(
  order,
  "",
  (text) => (spanish as Record<string, string>)[text] ?? text,
  "es",
);
assert(translated.html.includes('lang="es"'));
assert(translated.text.includes("Tu pedido ha sido aprobado"));
console.log(
  "Verified acceptance snapshots, old-order preservation, unpaid/deposit shipping blocks, cleared-payment release, email escaping and Spanish copy. No messages sent.",
);
