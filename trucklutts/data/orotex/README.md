# Orotex apparel and footwear source snapshot

This folder preserves the original supplier research. `storefront.json` is the separate,
normalized registry now used by the application's existing cards, galleries and detail pages.
The original snapshot and raw evidence remain unchanged.

## Storefront integration

- Build the application registry with `python scripts/build-orotex-storefront.py`.
- Import into the local database with
  `node --env-file=.env --import tsx scripts/sync-orotex-products.ts`.
- This import adds only missing Orotex records; reruns preserve administrator edits and prices.
- Product routes use `/lots/orotex-<supplier-slug>`. Clothing and footwear use existing categories.
- `detail_blocks` preserves product headings, paragraphs, lists and tables for the shared
  content renderer. Run the local import with `--update-details` to deliberately replace imported
  descriptions and quantity/condition fields; prices and stock are preserved. Ordinary imports
  retain administrator edits. A description changed in admin takes priority over imported blocks.
- The hiking boots' 5,040 pairs and 840 cartons describe the total source lot, not a single pallet.
  The per-pallet count remains unspecified. Supplier-wide checkout/visit policies are not adopted;
  this site's existing payment and fulfillment panels remain in use.
- All 64 products are available following the owner's restock confirmation. This is recorded in
  `availability-overrides.json`; the original supplier snapshot remains unchanged. Run the local
  import with `--restock` to apply that confirmation to existing database listings.
- No current checkout prices were supplied by the HTML price fields. Zero is an internal sentinel
  shown as unavailable pricing, never a free checkout offer. Historical promotional images can
  contain supplier advertisements; these do not set the store's current selling price.
- Galleries show distinct original photos and manifest photos, with resized copies omitted.
- The two PDFs are served from `/downloads/orotex/` and linked from the corresponding product.
- Manage imported listings through the existing admin inventory screens. No production database
  sync, deployment or Git push is performed by this local import.

## Start here

- `index.html`: searchable offline product index, linking to individual gallery/detail previews.
- `catalog.json`: complete machine-readable collection.
- `products/<slug>.json`: the same data split into one file per product.
- `products.csv`: compact spreadsheet-friendly product list.
- `collection-report.json`: discovery coverage, downloaded file counts and any failures.
- `discovery.json` and `category-discovery.json`: sitemap URLs and category/pagination coverage.
- `raw/`: original public HTML, sitemap and parsed evidence for audit/reprocessing.
- `manifests/<product>/`: publicly linked original PDFs and extracted text/table JSON.
- `../../public/images/products/orotex/<product>/`: locally saved product image files.

## Data rules

Supplier wording is preserved in descriptions, specifications, tabs, image captions and source
metadata. Normalized fields never substitute an inferred brand, invented stock or estimated price.

- `price.amount` is null when no numeric selling price is publicly displayed. `price.status`
  explains that supplier pricing must be requested. Manifest retail values are not selling prices.
- `availability.status = sold_out` records the supplier's out-of-stock markup. Other listings remain
  `not_confirmed`: a visible page is not a guarantee of stock.
- `manifest.status` distinguishes downloaded documents from a general mention or a pricing request.
  No fabricated SKU manifests are generated. Extracted tables are a reading aid; the original PDF
  remains authoritative, including any product-specific size/quantity and retail-value columns.
- `lot_format` distinguishes pallets, truckloads and other wholesale lots. Truckloads are included
  as related apparel/footwear inventory; they are not relabelled as pallets.
- `quantity.text_published` preserves the supplier's unit/pair wording. Missing quantities stay null.
- `images[].local_path` is the workspace file path; `public_url` is the path a future web import can
  serve from your own domain. `source_url` always identifies the supplier original.
- Image metadata includes role, original alt/title/caption, order, file hash and byte size. Where
  no alt text exists, the fallback is generated from the product name and explicitly labelled.
- `original_family` groups differently sized versions of the same photo. Every published reference
  is retained in JSON; offline previews show the primary image in each family to avoid repeats.
- `source.alternate_languages` preserves linked translations. English listings are collected once;
  translated URLs are not counted as additional inventory.

The supplier's sales/warehouse/contact text in raw evidence describes Orotex. It has not been
adopted as NovaStock's policies, contact details, stock, brand authorization or delivery promises.

## Reproduce

The scripts use public pages and linked files only. No account, API key, form submission or supplier
contact is required. The public WooCommerce Store API is restricted, so the collector uses HTML.

```powershell
python -m pip install --target .tmp/orotex-python beautifulsoup4
python -m pip install --target .tmp/orotex-python --no-deps PyMuPDF==1.26.7
python -X utf8 scripts/collect-orotex.py
python -X utf8 scripts/prepare-orotex-local.py
```

Downloads are cached and repeatable. Review `collection-report.json` after each run. Downloaded
availability, descriptions and supplier terms may change after this snapshot.
