# Complete product detail sections

All 187 catalogue products use the shared product description renderer:

- 98 earlier supplier listings: refreshed public product pages, preserving headings, paragraphs,
  merchandise lists, load breakdowns, size information and non-price specification tables.
- 64 Orotex listings: structured sections in `data/orotex/storefront.json`.
- 25 owner-supplied listings: original descriptions and all supplied specification fields,
  minimum orders, unit counts, sizes and reported total quantities where provided.

`storefront.json` overlays descriptions on the original 98-product snapshot. Original raw evidence,
current store prices, availability, galleries and customer records are not replaced. Public-facing
sections contain no outbound supplier links. Supplier prices are excluded to preserve the owner's
current selling prices. Counts and ranges remain qualified; missing values stay unspecified.

Rebuild locally:

```powershell
python scripts/collect-product-details.py
python scripts/build-product-details.py
node --env-file=.env --import tsx scripts/sync-product-details.ts
```

The collector saves HTML to the ignored `.tmp/product-detail-pages` cache, with URL and retrieval
coverage recorded in `collection-report.json`. `detail-report.json` records extraction coverage for
each of the 98 supplier pages. This collection completed with zero failures and zero fallbacks.
There were no publicly linked PDF or spreadsheet manifests on these 98 pages at collection time.
The two available Orotex manifests remain linked on their respective listings.

The sync is local only and changes descriptive text for those 98 supplier products. It verifies all
187 structured records and checks that database prices, stock and statuses remain unchanged. A
public-product description backup is saved to ignored `.tmp/product-detail-backups/` before writing.
Admin description edits take priority over the imported blocks on the product page; rerunning the
explicit detail sync replaces the descriptions of the 98 imported supplier products.

No deployment, production database change, Git commit or push is performed by these scripts.
