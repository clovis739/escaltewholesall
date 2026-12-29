# Truckload catalog

The combined catalog now contains **98 products from two suppliers**: 86 truckloads, 10 pallet lots, one export container and one bulk lot. There are 537 downloaded image associations (536 images displayed after deduplicating one repeated photo within a product), 243 price observations and 150 detail/listing source records. The 51 Smart Source programs include 50 truckloads and one Senix pallet program; their 230 original gallery images are downloaded and visually reviewed.

68 products have a calculable full-order selling price. 22 have published unit or configuration-dependent prices shown with their original basis, with purchasing disabled until an exact order total is available. Eight original products have no current selling price. The website does not display a numeric selling price for those eight.

Supplier identity is stored on each product as `supplier_id`, with the supplier registry in `suppliers`. Similar retailer programs from separate suppliers remain distinct records; local ids and slugs for Smart Source start with `ssw-`. See `docs/SMARTSOURCE-IMPORT.md` for import and validation details.

Use **catalog.json** as the application data source. The older `../truckload-specials.json` is a deprecated snapshot retained for import history and its original descriptions.

Store selling prices are saved separately in **storefront-pricing.json**. The November 28,
2026 update reduced all 68 fixed purchase prices and all published current offer amounts
by 50%, rounding to USD cents. The original supplier amounts, historical quotes, estimated
retail values and freight remain in `catalog.json`. Import `catalog` from this directory's
index for displayed offers and use `catalogPurchasePrice` for seeded/synced purchase totals.
Both retain the saved store prices without applying the reduction twice. Live prices are
stored in `Lot.priceCents` and remain editable through the admin. Existing orders retain
their original recorded prices. The pricing revision also refreshes public database caches
on deployment so old amounts are not carried into the updated site.

The original supplier snapshot was collected on November 22, 2026 from its public sitemap and all recursively discovered same-site links: **99 pages read, 47 distinct products, 192 price observations, 307 sample-image references**. The products comprise 36 truckloads, 1 export container, 9 pallet lots and 1 bulk toy lot. All 90 sitemap URLs were inspected. A second live audit of all 47 product pages on November 22, 2026 found one additional paper-products image below its specification table; it is now downloaded and included. All saved product specifications and prices matched the rechecked pages. The scope is public HTML; unpublished inventory and external embedded services are outside this collection.

Descriptions are original summaries of the product pages. The original 307 gallery references are downloaded into product-specific folders under `public/images/products/` (approximately 76 MiB total). Image URLs in the catalog are local paths, served under the deployed site's own domain. Product contents and availability are supplier claims, not independent inventory verification.

## Structure

| Collection   | Purpose                                                                                                                                                |
| ------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `products`   | One record per resolved product URL, with a stable local id, description, lot type, quantities, condition, shipping, images and source specifications. |
| `categories` | Normalized filter categories and their product ids. Retailer and lot type are separate product fields.                                                 |
| `offers`     | Merchandise prices linked to a product and source page, with an explicit price basis and price type.                                                   |
| `sources`    | All scanned URLs, redirects, retrieval timestamps, HTTP results and page classification.                                                               |
| `issues`     | Conflicting prices, specifications, reused supplier codes and pages with no published product details.                                                 |
| `coverage`   | Scan scope, counts and lot-type breakdown.                                                                                                             |

`image-manifest.json` is the image inventory: each file has its product id, gallery order, original filename, source URL/page, local URL, dimensions, format, byte size, SHA-256 hash, visual description and review status. The 307 local files came from 303 distinct source URLs. None of the source images had a useful caption; source captions remain null instead of being invented.

`catalog.schema.json` describes the JSON format. `types.ts` provides matching TypeScript interfaces. `index.ts` provides typed imports and lookup helpers.

## Product images

Files follow `public/images/products/<product-id>/<product-id>-01.jpg` (or their original PNG/JPEG extension). The corresponding public URL is `/images/products/<product-id>/<product-id>-01.jpg`, which resolves under your own domain after deployment. The original image bytes are preserved.

Every image was visually reviewed. `alt` describes what is visible; `description` adds its sample/example context. Product association comes from the supplier gallery and is stored separately, so a photograph does not become evidence that an item is guaranteed in a lot.

`visual_role` distinguishes `lot_photo`, `product_example`, `illustrative_collage`, `brand_graphic` and `lifestyle`. There are 288 `approved_sample` images and 19 `reference_only` images. Complete product-detail galleries deliberately include source-associated references with visible illustration or lifestyle labels and reviewed descriptions. Identical image bytes are displayed once per product, resulting in 306 gallery images. Covers prefer approved sample photos. `shared_image_ids` and review notes record identical image bytes reused within or across product pages.

```tsx
import Image from "next/image";
import { getPrimaryImage, getProductImages } from "@/data/truckloads";

const hero = getPrimaryImage("amazon-clothing");
const gallery = getProductImages("amazon-clothing");

// Render inside a component:
// {hero && <Image src={hero.url} alt={hero.alt}
//   width={hero.width} height={hero.height} />}
```

`getPrimaryImage` prefers an approved lot photo, then an approved individual product example. `getProductImages(id, true)` includes reference images for deliberate review. Default helpers never select another product's image as a fallback.

## Application use

Import the data in a server module, then send only the fields required by a page to client components.

```ts
import { getProductsByLotType, getPrimaryOffer } from "@/data/truckloads";

const truckloads = getProductsByLotType("truckload");
const product = truckloads[0];
const offer = product ? getPrimaryOffer(product.id) : null;

const price =
  offer && offer.amount_minor !== null
    ? `${new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: offer.currency,
      }).format(offer.amount_minor / 100)} per ${offer.basis}`
    : "No current price published";
```

- Use `product.id` for joins, URLs and keys. The supplier reuses `ELCTK1` across three different products. Redirect aliases are stored separately.
- All monetary values are **integer USD cents**: `1690000` means `$16,900.00`. `basis` distinguishes truckload, container, pallet, lot, item, suit and set prices. An unknown basis must be confirmed before displaying a per-unit label.
- `primary_offer_id` references the unstruck detail-page quote. It is null when that page provides only historical pricing. It does not imply that the supplier confirmed today's transaction price.
- `historical` means a price marked WAS or struck through. `starting_at` is a minimum advertised amount. Neither is a fixed current price. `quote_required` has no published amount.
- Freight, estimated original retail and estimated wholesale values are separate fields. Do not add them to merchandise prices automatically.
- `availability.status = reported_in_stock` means the supplier page says in stock. `independently_verified` remains false.
- `null` means unknown or unpublished. For a quantity, `max: null` means the source gives no upper bound. A trailer length in feet is never an item count.
- Primary specifications come from the first product detail table. `specification_observations` preserves alternate tables, including the conflicting paper-products section. Listing and narrative disagreements are recorded in `issues`.
- The pet-products, toys-pallets and store pages have no product specification tables in their public HTML. Their scan records remain in `sources`; no products were invented from their titles.

## Refresh and verify

Run from the `trucklutts` directory with Python 3.10 or newer. No Python packages or credentials are required.

```powershell
python scripts/scan-truckload-source.py --refresh
python scripts/build-truckload-catalog.py
python scripts/validate-truckload-catalog.py
node node_modules/typescript/bin/tsc --noEmit
```

The scanner reads public pages with four concurrent requests. Its temporary inspection cache is under the operating system's temp directory at `truckloadliquidations-source-scan`; raw supplier prose is not part of the delivered catalog. Omit `--refresh` to reuse that cache while debugging normalization.

The builder requires an original description for each newly discovered product and stops if one is missing. Add reviewed summaries to `SUMMARIES` in the builder before regenerating. Existing stable ids and original descriptions are reused from the deprecated snapshot; live prices and specifications are rebuilt from the scan. Refresh the editorial summaries and discrepancy notes whenever the supplier changes a product's identity or contents.

For new or changed source images, build with `--remote-images`, run `python scripts/download-product-images.py`, then run `node scripts/prepare-image-review.mjs`. The downloader reuses its temporary binary cache and preserves existing reviewed descriptions. The review script decodes every image, records dimensions and creates numbered contact sheets in the operating system's temp directory under `truckload-image-review`.

Visually review all pending images in `image-manifest.json`, write their actual descriptions and roles, and mark `visual_review_status` as `reviewed`. Use `reference_only` for generic or ambiguous associations. Then run `python scripts/product_images.py` and the validator to sync the reviewed local assets. The normal builder preserves these local associations on subsequent runs and stops if a new source image has not been downloaded and reviewed.

The validator checks the local schema, unique ids and canonical URLs, foreign-key relationships, monetary types, quantity ranges, primary price selection, category membership and coverage counts. It also checks every local image file, its size and hash, its product association and its reviewed descriptions. It uses Python's standard library.

## Gallery audit and storefront sync

`source-gallery-audit.json` records every product page checked, the complete source gallery, current source specifications and missing-image comparisons. The current report covers all 47 products with zero missing source images or specification changes. Raw HTML stays in the operating system temporary directory.

46 products have multiple distinct images. The Amazon shoes source page currently provides one sample image; no extra images are borrowed or invented. Reference images remain associated with the exact source product even when the supplier reuses a photograph across pages.

```powershell
python scripts/audit-product-sources.py
# Recompare the just-fetched temporary HTML after local changes:
python scripts/audit-product-sources.py --cached
node --env-file=.env --import tsx scripts/sync-catalog-storefront.ts
```

The sync updates catalog-owned descriptions, galleries and selling prices without resetting site settings, accounts, stock quantities or orders. 39 products have a current listed price; 8 have no current selling price and remain unavailable to purchase. No historical price is promoted to a current price. Per-item prices are converted to the published minimum-order total for the cart, with the original per-item basis also shown on the detail page.

Product pages provide all assigned category links, published quantities, minimum order, condition, shipping origin and descriptions. The gallery supports every distinct image, captions, previous/next controls, arrow keys, selectable thumbnails and full-size local image links. Main gallery images fit within the frame without cropping.

The original-supplier refresh builder stops when a combined catalog is present unless explicitly asked to produce an original-only export. Refresh the two suppliers separately and merge intentionally; do not replace the combined catalog with a single-supplier snapshot.
