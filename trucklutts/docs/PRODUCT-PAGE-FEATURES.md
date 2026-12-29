# Product page features

The product page at `/lots/[slug]` now connects four existing store features.

- **Favourites:** the heart button saves or removes the product for the signed-in customer.
  Guests sign in and return to that product. Saved products appear at `/account/favorites`.
  Saved state is read per request, outside the shared public product cache.
- **Warehouse visits:** priced, active, available lots show the calendar when bank transfer is
  enabled in Admin → Site settings → Checkout. Other lots link to a visit inquiry. Calendar
  selection continues to the existing visit checkout, with sign-in first for guests. Requests
  remain pending and unpaid until staff verify payment and confirm the warehouse arrangements.
  The appointment address comes only from Admin → Site settings → Business profile →
  **Appointment address**. It starts empty, leaving a styled placeholder until staff fill it in;
  supplier shipping origins are never used as appointment addresses.
  Appointment access is also available in the cart, checkout and footer (`/appointments`).
  Buyers choose one product and quantity; reserved units are removed from their cart while
  other products remain. Every appointment requires a 30% deposit (rounded up to the nearest
  cent) before staff approval. There is no minimum-price threshold for this rule.
  Visits start at least two warehouse calendar dates after the request date: Monday permits
  Wednesday, and Tuesday permits Thursday. Weekdays and times use Eastern Time, shown in the
  calendar. Each non-cancelled request reserves its entire Monday–Sunday warehouse week;
  pending requests also block the week. Cancelling releases that week. The calendar shows a full
  month with all seven weekdays and navigation into the next month when the rolling 30-day
  window crosses a month boundary. Weekends, dates outside the window, and reserved weeks are
  disabled.
  The transaction rechecks the entire week, so an old browser form cannot bypass capacity.
  Staff must verify an actual received bank transfer before using **Deposit received** in the
  order dashboard. That records the deposit and approves the visit; it leaves the remaining
  70% unpaid. Plain confirmation and fulfilment status updates reject unpaid visits.
  Bank transfer remains a manual payment method; no automatic card charge is performed.
- **Customer reviews:** the section shows purchase feedback from delivered orders containing
  that lot, with first names and yellow stars. All ratings are included. The summary covers all
  matching reviews; the latest twenty written reviews are shown. The review button links to
  the customer's orders, where the existing delivered-order submission checks apply. These are
  order-experience reviews, rather than separate item-quality ratings or homepage preview reviews.
- **Merchant feed:** `/merchant-feed.xml` reads live inventory and includes active, available,
  fixed-price lots with a title, description, SKU and assigned product photo. Quote-only,
  unavailable and unpriced products are excluded. Prices are the stored USD minimum-lot totals;
  extra product images are exported, and product links use `?lang=en` to keep English/USD stable.
  Admin inventory changes appear on the next feed fetch. Discounts, freight rates and
  manufacturer identifiers are not inferred from retailer names or old template settings.

## Google Merchant Center setup

After deployment, configure the public domain, verify it in Merchant Center, and add
`https://YOUR-DOMAIN/merchant-feed.xml` as a scheduled-fetch data source using English and USD.
Configure actual shipping services, supported destinations, taxes and return policies in Merchant
Center. Review the imported products in Merchant Center Diagnostics before running ads. The feed
does not submit products to Google automatically or guarantee approval. MXN remains a reference
conversion on the Spanish storefront and is not exported as a confirmed MXN offer.

Google requires the feed price and currency to match the landing page and checkout, including
the minimum purchasable quantity for bulk products:
[product data specification](https://support.google.com/merchants/answer/7052112) and
[landing page requirements](https://support.google.com/merchants/answer/4752265).

## Verification

`scripts/verify-product-features.ts` uses temporary buyer, lot, order and review records to
exercise save/unsave, guest sign-in return, the calendar-to-checkout handoff, delivered-order
review submission and product scoping, Spanish controls, and XML parsing with price checks.
It restores the store's rating and removes its test records. It does not purchase anything or
send email or WhatsApp messages.

`scripts/verify-visit-payment-safety.ts` additionally checks that tampered card requests create
no orders, and that low- and high-priced products both require 30% and save with zero paid and
no paid timestamp. `scripts/verify-appointment-policy.ts` checks calendar-day lead times, DST
boundaries, weekly exclusion and exact deposit thresholds. `scripts/verify-appointment-flow.ts`
checks cart/footer/checkout access, stale-form rejection, payment-gated admin approval,
cancellation release, Spanish presentation and the mobile booked-week calendar.
