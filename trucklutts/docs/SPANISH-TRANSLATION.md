# Spanish customer site

English/USD remains the default. Choosing Español (México) switches public and buyer pages to Mexican Spanish and reference MXN prices. The preference survives navigation; background prefetches do not change it.

## Coverage and data integrity

- Full descriptions for all 98 catalog products, including quantity limits, exclusions and condition qualifications.
- Descriptive alt text and captions for all 537 source image records, preserving gallery associations and the distinction between photographs, examples and illustrations.
- All six published original journal articles, including tables, FAQs, source labels, metadata and internal links.
- Published help/legal content, public site settings, navigation, forms, buyer account/cart/checkout copy, loading/error labels and prepared WhatsApp messages.

Brand names, product codes, SKUs, U.S. location abbreviations and external source URLs remain identifiable. Original source JSON, image files and USD accounting values are preserved. USD prices explicitly quoted within supplier descriptions or worked editorial examples remain labeled USD; the shopping price display follows the language selection.

`i18n/es-complete.json` contains the additional source-keyed translations. `i18n/es-complete-ui.json` is the focused interface subset also used by the root error boundary. Built-in dictionaries merge with these entries before owner-edited translations. Server and client render the same locale; no browser text replacement service is used.

Content is localized after reading the language-neutral public cache. Source records are not overwritten with Spanish, so English pages and admin editing keep their original content. The staff dashboard remains its existing English operational interface and is not routed under `/es`.

## Maintenance

When adding or editing public English copy, add the corresponding Spanish key/value and run `npm run translations:audit`. The audit records untranslated source text in `.tmp/es-missing.json`; proper names, source codes and CSS values in broader scans need human classification.

Run a production build and local preview, then `npm run verify:spanish`. Set `VERIFY_BASE_URL`, `PLAYWRIGHT_MODULE_PATH` and `PLAYWRIGHT_EXECUTABLE_PATH` when needed. Verification checks every description/image entry, rendered public/buyer pages and article metadata. Temporary buyer/cart records are removed; no order, payment, email or WhatsApp message is submitted.

Verified on 2026-11-23: production build and TypeScript passed; the browser audit checked the main public pages, all six articles, buyer account sections, cart and checkout with no known untranslated visible strings. All 98 full product descriptions and 537 image records have Spanish text. English/USD and Spanish/MXN switching, currency filters and responsive checkout also passed. Source brand names, identification codes and text printed inside photographs are preserved.
