# NovaStock Wholesale

Next.js storefront adapted from the workspace's `pallet` template, using the 47-lot truckload catalog and reviewed local product photography.

```powershell
npm.cmd install
npm.cmd run setup
npm.cmd run dev
```

Local preview: http://localhost:3000. The local database and session configuration are already initialized in this workspace. `setup` reseeds imported products and site settings; review before running it over customized settings.

```powershell
npm.cmd run build
npm.cmd run catalog:validate
# With the local server running:
npm.cmd run verify:storefront
```

- [Migration, behavior and deployment notes](docs/PALETTE-MIGRATION.md)
- [Supabase migration and production activation](docs/SUPABASE-FRESH-SETUP.md)
- [Original template design system](docs/DESIGN-SYSTEM.md)
- [Catalog data structure and image review workflow](data/truckloads/README.md)
- [Canonical product data](data/truckloads/catalog.json)
- [Image descriptions and associations](data/truckloads/image-manifest.json)

Priced imported listings use Add to cart. Current source prices are converted to full minimum-order totals where needed. Listings without a current price display Price unavailable and cannot be purchased. The template's account, admin, CMS, cart and checkout modules are retained. Live payment, email notification, production database and hosting configuration remain deployment work.

Build and catalog/HTTP checks pass. The copied template still has repository-wide React lint findings. Browser visual/mobile QA is not yet verified; see the migration notes for details.

Latest inventory update: 98 products across two suppliers, including 50 additional Smart Source truckload programs and one pallet program. The inventory cards follow the Smart Source reference layout in NovaStock greens. All 230 new gallery images are local and reviewed. See `docs/SMARTSOURCE-IMPORT.md` for source coverage, pricing behavior and validation.

Brand and search update: original NovaStock vector logo, favicon and app icons; per-page SEO and social previews; Product/Article structured data; six original sourced journal articles; RSS and factual AI-readable catalog information. See `docs/BRAND-SEO-EDITORIAL.md`. Regenerate assets with `npm run brand:assets`, publish local editorial updates with `npm run content:seed`, and check the running site with `npm run verify:seo`.

Language and currency: English/USD is the default. Selecting Mexican Spanish changes content and prices to Spanish/MXN, using a dated Banco de México reference. Source prices and order arithmetic remain USD cents. Mexican checkout requests stay pending with transport/import costs to confirm. See [market configuration and verification](docs/MEXICO-MARKET.md).

The Spanish customer site includes full product descriptions, all source gallery alt text/captions, journal articles, help/legal content and buyer pages. See [translation coverage and maintenance](docs/SPANISH-TRANSLATION.md); run `npm run translations:audit` and `npm run verify:spanish` when updating public copy.

## Code readability and formatting

Start with [the codebase guide](docs/CODEBASE-GUIDE.md) for a plain-language map of the pages, components, order flow and maintenance commands. Source files include file-purpose notes and function documentation. Use `npm run format` to apply the shared style and `npm run format:check` to check it; Python and Prisma formatting commands are documented in the guide.
