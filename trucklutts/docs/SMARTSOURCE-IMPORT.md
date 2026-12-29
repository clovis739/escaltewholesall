# Smart Source inventory and card design

The November 22, 2026 import covers all 51 public inventory programs at https://smartsourcewholesale.com/inventory/: 50 truckload programs and one Senix pallet program. Each of the 51 detail pages was read, and all 230 gallery references were downloaded into `public/images/products/ssw-<source-slug>/`. No supplier accounts, private inventory or checkout services were accessed. The 21 active manifest download links are outside this product-program import; manifests were not represented as separately confirmed loads.

The resulting combined catalog has 98 products, 537 image associations, 243 price observations and 150 source records. Images are deduplicated by their bytes within a product for 536 displayed gallery images. Source records and `supplier_id` preserve each supplier's identity. Different suppliers' similarly named retailer programs are not merged or treated as identical inventory.

`data/truckloads/catalog.json` stores the combined structured data. `smartsource-image-reviews.json` records reviewed image descriptions, roles and dimensions. The shared image manifest stores product association, source page, original URL, local URL, dimensions, hash and captions. The Ashley furniture lifestyle reference is explicitly labeled. No unrelated product image is used as its substitute.

Program, shipping origin, availability text, pallet height and published quantities come from the detail-page tables. Descriptions are original summaries. The full table is retained in `specification_observations`, including the published headline price. Raw page prose, source HTML and API responses are cached only under the operating system temp directory at `smartsource-audit`.

## Pricing

The site displays exact cents for fractional USD amounts. Fixed published load prices support the existing cart flow. Per-piece and per-pair amounts remain per-unit amounts unless an exact published minimum order allows a full-order total. For example, Target FC clothing is $0.89 × 15,000 = $13,350; Target undergarments are $2,283 × 24 pallets = $54,792. Counts described as `23,000+` are not treated as an exact 23,000-piece shipment. Per-pair shoe prices are never displayed as whole-truckload selling prices.

Programs with location, manifest, order-size or configuration-dependent pricing retain their published headline amount alongside an explicit note that options vary. They do not receive a fabricated fixed checkout price. The custom Florida program's $304.16 headline has no clear unit basis and conflicts with its component pallet menu; its basis is marked unknown and checkout is disabled. Descriptions retain the component price facts. Eight original supplier products still have no current price; no numeric selling price is displayed for them. Products without a calculable order price are excluded from the merchant feed.

68 products have a calculable full-order price. 22 have unit or variable program pricing, and 8 lack a current selling price. Supplier-reported availability is not independent stock verification.

## Card layout

The shared `LotCard` follows the reference's 4:3 photo, availability badge, retailer label, prominent title, program subtitle, compact facts grid, description preview and price/details footer. Forest-green surfaces and mint accents preserve NovaStock's palette. Cart buttons remain available on priced lots. Illustration/lifestyle covers carry a visible label. Links and buttons retain native keyboard access and visible focus states.

## Refresh and verify

```powershell
python scripts/collect-smartsource.py
python scripts/import-smartsource.py
npm run catalog:sync
python scripts/validate-truckload-catalog.py
npm run build
```

The collector reuses cached pages and downloaded original image files. New or changed images must be visually reviewed and added to `smartsource-image-reviews.json` before import. The importer requires a reviewed record for each image; it never invents a visual description. The importer is idempotent for Smart Source ids and preserves the original supplier's products. The sync preserves accounts, site settings, stock quantities and orders while upserting imported catalog records.

The original-supplier builder stops before replacing a combined catalog unless `--original-supplier-only` is explicitly supplied. Preserve the other supplier's snapshot before an intentional original-only rebuild.

Validation checks every local file and hash, source relationships, prices, categories and descriptions. `verify-storefront.mjs` checks all 98 detail routes, every category across pagination, galleries, missing-price states and public routes. `verify-inventory-cards.mjs` checks desktop/mobile card layout, detail navigation, pricing units, cart eligibility, gallery controls and browser decoding of all 230 imported images. Screenshots remain in the operating system temp directory.
