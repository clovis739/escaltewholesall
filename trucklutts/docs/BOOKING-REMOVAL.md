# Warehouse booking removal

Warehouse booking is retired. The calendar pages, server action, slot/week calculations,
booking components, checkout/cart/footer/product entry points and appointment-specific
admin controls have been removed. The former /appointments and /checkout/visit routes
return 404. No new booking can reserve stock or create an order.

Orders use ordinary payment approval. There is no 30% booking-deposit calculation or
deposit-based visit approval. Staff record full cleared payment, while previously recorded
partial payments remain visible as partial payments. Full-payment shipping checks remain.

Legacy visitAt and dueNowCents database columns are retained solely as historical metadata;
there is no active scheduling code reading or writing them. No customer/order records are
deleted, no existing payment amounts are changed, and no database migration is required.

Saved CMS content and navigation are cleaned when loaded, so old booking links and deposit
promises cannot reappear from database settings. Admin contact forms and email receipts no
longer have a special booking mode. Normal delivery and optional warehouse collection remain.

Verification: scripts/verify-no-bookings.ts, ordinary order-email and purchase-policy checks,
and browser checks of the removed routes and public/customer/admin surfaces.
