# Palette to NovaStock migration

The `../pallet` project is the source template. Its source was copied into this project's root `app`, `components`, `content`, `i18n` and `lib` directories. The original project has not been modified. `docs/DESIGN-SYSTEM.md` preserves its design specification.

## Transferred

- Navy, orange, gray and white design tokens, global CSS, rounded cards, typography and spacing.
- Responsive header, category mega menus, mobile navigation, footer, search and filter components, pagination and motion components.
- Storefront listing routes, product galleries, account/authentication, cart and checkout source, administration, CMS, uploads and inquiry handling.
- Database models, adapted to an isolated local SQLite database for immediate development.
- Inter and Space Grotesk variable fonts, now self-hosted with their licenses under `public/fonts`.

## NovaStock data integration

`data/truckloads/catalog.json` remains the supplier snapshot and import source. `prisma/seed.ts` imports its 47 unique lots, primary categories, descriptions, current selling prices and complete local gallery associations. The full category memberships, range values, source observations, alternate prices and provenance remain in the JSON and are used on product detail pages.

Product routes use the catalog's published quantity ranges rather than presenting minimum values as exact counts. Photo descriptions and alt text are carried into the gallery. Detail galleries include source-associated `reference_only` assets with explicit illustration or lifestyle labels; covers prefer approved sample photos. Individual product examples are identified as examples in their captions.

Brand: **NovaStock Wholesale**, from `../domain-brand.md`. The other text in that file was not treated as a domain, credential or public tagline. No Palette `.env`, account records, payment credentials, customer data, analytics keys or private database connections were copied.

Imported lots have `quoteOnly: false`. The 39 lots with a current source price use Add to cart; the 8 without a current price display Price unavailable and are blocked by server cart actions. Per-item prices are multiplied by the published minimum order to obtain the cart price. Historical offers are preserved in the source JSON and are not used as current selling prices.

The homepage, product details, shipping, buying guide, contact settings, FAQs and published help/information pages have been adapted to the new catalog. Template sample posts and guides are not published. Additional inherited program screens and draft policy/content files remain as reusable template source and need owner-specific content before they are promoted in navigation.

## Local operation

From `trucklutts`:

```powershell
npm.cmd install
npm.cmd run setup
npm.cmd run dev
```

The local `.env` already contains a generated session secret and a file-based SQLite `DATABASE_URL`; it is ignored by Git. The SQLite file under `prisma/` is also ignored. Do not commit either. `npm run setup` imports the catalog and replaces the seeded site settings; do not run it over owner-edited settings without reviewing that behavior.

The storefront uses real database tables for accounts and inquiries. No administrator account is created with a hardcoded password. Assign a staff account using a secure owner provisioning flow before administering the site.

Inquiries are saved locally. Email delivery is optional and is not configured. Configure the sender and recipient using the transferred email module before relying on notifications. No live payments or deployment have been configured.

For a persistent Node host, SQLite needs a persistent disk and backups. For a serverless deployment, choose a production database first; `schema.postgresql.prisma` retains the original template model reference but must receive the NovaStock fields and provider-specific transaction adaptations before use. Do not point this project at Palette's database.

Set `APP_URL` to the actual HTTPS domain and remove the local `FORCE_HTTPS=0` override when hosting. Product images are in `public/images/products` and use the host's domain automatically.

## Verification

- Production build and TypeScript pass.
- Catalog validator passes for 47 products and all 307 downloaded image files and associations.
- `scripts/verify-storefront.mjs` checks all 47 product routes, public listing and account routes, local image delivery, unknown-product 404s, logged-out admin protection, and actual quote-form submission into the local database. Its temporary inquiry is removed after verification.
- Run the verification against a running local server with `node --env-file=.env scripts/verify-storefront.mjs`.
- Repository-wide ESLint exposes inherited React compiler-readiness findings in the copied template. Those have not been disabled or represented as passing checks. The non-hook upload helper has been renamed to avoid a false Hooks-rule error, and unescaped JSX apostrophes have been corrected.
- Browser visual and mobile interaction QA remains unverified: the browser host was unavailable, and selecting an unrelated account window was rejected by automatic approval review. HTTP checks do not prove visual equivalence or mobile layout quality.

The one-time `scripts/adapt-pallet-template.py` records the original migration transformation. Do not rerun it over the adapted project; use the catalog import/validation scripts for ongoing work.

Gallery refresh: all 47 product pages were rechecked. The storefront now displays 306 images after deduplicating one repeated photo within a product, including clearly labeled source illustrations and lifestyle references. Category browsing matches every catalog category tag, alongside editable primary categories. See `data/truckloads/source-gallery-audit.json` and `data/truckloads/README.md`.
