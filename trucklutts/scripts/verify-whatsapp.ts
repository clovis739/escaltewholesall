/**
 * @file Checks whatsapp during local maintenance. Read the setup and cleanup steps before running
 * it; these scripts are not executed when customers browse the site.
 */

import assert from "node:assert/strict";
import { money } from "../lib/format";
import {
  whatsappCustomerFromForm,
  whatsappNumber,
  whatsappOrderMessage,
  whatsappOrderUrl,
  whatsappPaymentMethods,
} from "../lib/whatsapp-order";

assert.equal(whatsappNumber(undefined), null);
assert.equal(whatsappNumber("123"), null);
assert.equal(whatsappNumber("+1 (202) 555-0142"), "12025550142");
assert.equal(whatsappNumber("0012025550142"), "12025550142");
assert.deepEqual(whatsappPaymentMethods([], ""), []);
const enabled = whatsappPaymentMethods([], "+1 202 555 0142");
assert.equal(enabled[0].id, "WHATSAPP");
assert.equal(whatsappPaymentMethods(enabled, "+1 202 555 0142").length, 1);
assert.deepEqual(whatsappPaymentMethods(enabled, ""), []);
const text = whatsappOrderMessage({
  business: "Escalate Wholesale",
  base: "https://example.invalid",
  orderNumber: "NS-TEST",
  items: [{ title: "Sample lot & goods", quantity: 2, slug: "sample-lot", unitCents: 123456 }],
});
assert(
  text.includes("NS-TEST") &&
    text.includes("2 x Sample lot & goods") &&
    text.includes(money(123456)),
);
assert(text.includes("https://example.invalid/lots/sample-lot"));
assert(text.includes("not a payment confirmation"));
assert.equal(whatsappOrderUrl(undefined, text), null);
const url = new URL(whatsappOrderUrl("+1 202 555 0142", text)!);
assert.equal(url.host, "wa.me");
assert.equal(url.searchParams.get("text"), text);
const form = new FormData();
for (const [key, value] of Object.entries({
  shipName: "Warehouse receiver",
  phone: "+52 5551234567",
  shipAddress: "123 New address",
  shipCity: "Monterrey",
  shipRegion: "Nuevo Leon",
  shipPostal: "64000",
  shipCountry: "Mexico",
  notes: "Call before delivery",
  poNumber: "PO-TEST",
  deliveryMethod: "FREIGHT",
  paymentMethod: "WHATSAPP",
  dockAccess: "on",
  password: "NEVER-SHARE",
  token: "NEVER-SHARE",
}))
  form.set(key, value);
const customer = whatsappCustomerFromForm(
  { name: "Buyer Test", email: "buyer@example.invalid", address: "Old address" },
  form,
);
assert(customer.address?.includes("123 New address") && !customer.address.includes("Old address"));
assert.equal(customer.dockAccess, true);
assert.equal(customer.residential, false);
const request = whatsappOrderMessage({
  business: "Escalate",
  base: "https://example.invalid",
  customer,
  discountCents: 1000,
  items: [{ title: "Test lot", slug: "test-lot", quantity: 2, unitCents: 10000 }],
});
for (const value of [
  "Buyer Test",
  "buyer@example.invalid",
  "+52 5551234567",
  "Warehouse receiver",
  "PO-TEST",
  "Call before delivery",
  "$190",
])
  assert(request.includes(value), value);
assert(!request.includes("NEVER-SHARE"));
assert.equal(new URL(whatsappOrderUrl("+237650489446", request)!).pathname, "/237650489446");
const spanish = whatsappOrderMessage({
  business: "Escalate",
  base: "https://example.invalid",
  customer,
  locale: "es",
  items: [{ title: "Lote", slug: "lote", quantity: 1, unitCents: 10000 }],
});
assert(
  spanish.includes("/es/lots/lote") && spanish.includes("MXN") && spanish.includes("Buyer Test"),
);
for (const key of ["shipAddress", "shipCity", "shipRegion", "shipPostal", "shipCountry"])
  form.set(key, "");
assert.equal(whatsappCustomerFromForm({ address: "Old address" }, form).address, "");
console.log(
  "Verified number validation, message encoding, pending-order wording and payment-method availability. No messages sent.",
);
