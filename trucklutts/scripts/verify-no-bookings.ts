/** Prevent the retired scheduling feature from reappearing while preserving ordinary commerce. */
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { currentFulfillmentCopy } from "../lib/fulfillment-copy";
import { DEFAULTS, businessSchema, contactSchema } from "../lib/settings-schema";
import { shipmentPaymentPending, withPurchasePolicy } from "../content/purchase-policy";

for (const path of [
  "app/appointments/page.tsx",
  "app/checkout/visit/page.tsx",
  "app/actions/visits.ts",
  "lib/visits.ts",
  "lib/visits-server.ts",
  "components/lot/VisitBooking.tsx",
])
  assert(!existsSync(path), `Retired booking entry still exists: ${path}`);
for (const path of [
  "app/cart/page.tsx",
  "app/checkout/page.tsx",
  "app/lots/[slug]/page.tsx",
  "components/Footer.tsx",
  "lib/order-email.ts",
  "app/actions/orderAdmin.ts",
  "app/actions/seller.ts",
])
  assert(
    !/bookVisit|VisitBooking|AppointmentOptions|visitAt|visitDepositReceived|amountDueNow/.test(
      readFileSync(path, "utf8"),
    ),
    path,
  );
const date = new Date();
const saved = {
  date,
  links: [
    { label: "Book", href: "/appointments" },
    { label: "Cart", href: "/cart" },
  ],
  description:
    "Warehouse appointments require a verified 30% deposit and confirmation from our team.",
};
const cleaned = currentFulfillmentCopy(saved);
assert.equal(cleaned.date, date);
assert.deepEqual(cleaned.links, [{ label: "Cart", href: "/cart" }]);
assert(!/appointment|30%|deposit/i.test(cleaned.description));
assert(
  !/35%|deposit/i.test(
    currentFulfillmentCopy(
      "Pickup is by appointment. Orders of $600 or more pay a refundable 35% deposit to confirm.",
    ),
  ),
);
assert.equal(saved.links.length, 2, "Do not mutate stored CMS objects");
assert(businessSchema.safeParse(DEFAULTS.business).success);
assert(contactSchema.safeParse(DEFAULTS.contact).success);
assert(!("appointmentAddress" in DEFAULTS.business));
assert(!("pickupNotice" in DEFAULTS.contact));
assert(!/appointment|book.{0,35}visit/i.test(JSON.stringify(DEFAULTS)));
const notes = withPurchasePolicy("");
assert(shipmentPaymentPending({ notes, paidAt: null, amountPaidCents: 3000, totalCents: 10000 }));
assert(
  !shipmentPaymentPending({ notes, paidAt: new Date(), amountPaidCents: 10000, totalCents: 10000 }),
);
console.log(
  "Verified booking routes/actions/components removed, CMS links/text cleaned, settings valid, historical objects preserved and full-payment shipping checks retained.",
);
