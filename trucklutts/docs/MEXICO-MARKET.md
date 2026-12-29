# Mexico storefront

New visitors use English with original **USD** prices. Selecting **Español (México) · MXN** switches the content to Mexican Spanish (`es-MX`) and prices to estimated pesos. Switching back restores English/USD. The selection is remembered in `escalatewholesale_locale`; the previous automatically assigned Spanish cookie is ignored. Product names, original supplier descriptions, photographs and published U.S. origins remain attached to their original catalog records.

## Currency

`content/mexico-market.json` controls the MXN reference display. The initial rate is Banco de México FIX for **2026-11-20: 19.0228 MXN per USD**, verified on 2026-11-23. This is a dated reference, not a live rate. Update the rate and dates together after verifying the linked Banco de México table.

Catalog JSON, database prices, cart calculations and existing order amounts remain **USD cents**. `money()` defaults to USD; locale-bound formatters from `getI18n()` and `useI18n()` convert Spanish displays and label them `MXN aprox.`. Fixed-price details and checkout also show the original USD merchandise amount. Search limits use the selected currency; switching language converts existing limits. Missing prices stay missing. No cryptocurrency checkout or USDT conversion is configured.

## Requests and delivery

Checkout accepts Mexican addresses, the 32 states, and five-digit postal codes. It saves a **PENDING** request through enabled wire/WhatsApp options. It does not charge a card or confirm payment. WhatsApp appears only once a valid business number is configured.

Transport and import costs remain **por confirmar**. Zero stored shipping on these pending requests means unknown, not free shipping. Displayed merchandise estimates exclude those costs. Final delivery, availability, import arrangements, payment currency and total must be agreed before collecting payment. No Mexican warehouse, nationwide delivery promise or customs service is asserted.

Merchant feed items and structured product offers are withheld while MXN prices and international fulfillment are estimates. Product facts, images, breadcrumbs and localized metadata remain available. Product descriptions, image captions and the six original journal articles have full Spanish translations. Spanish articles use their own canonical URLs and `es-MX` language metadata.

## Setup and checks

The normal database seed applies `seedMexico` after importing the catalog/editorial content. For an existing database, apply only market copy and translations:

```powershell
node --env-file=.env --import tsx scripts/seed-mexico.ts
```

Run the production build, start the site, then run `scripts/verify-mexico.ts` with `--env-file=.env --import tsx`. The browser check requires `PLAYWRIGHT_MODULE_PATH` and optionally `PLAYWRIGHT_EXECUTABLE_PATH` when Playwright is supplied outside this project. It creates and removes a temporary buyer/cart; it does not submit orders, send messages or collect payments.
