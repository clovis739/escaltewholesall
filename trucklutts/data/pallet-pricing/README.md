# Complete-lot pricing

The latest owner quantity rules are stored in `quantity-overrides.json`: starting counts below
500 become 1,000; starting counts of exactly 1,000 become 1,500; $0.21-per-item products become
1,000 regardless of starting count. The $0.21 rule takes priority and rules do not cascade.
`quantity-update-report.json` records the 69 changed products and their before/after totals.
The one-time update script rejects repeat execution. Registry rebuilds reuse fixed overrides.
Previously priced unrelated products retain their unit-cost ratio when lot quantities change.

Current ordering basis: **one complete lot**. The displayed piece count is pieces per lot; pallet
count and the approximate distribution of pieces per pallet are shown separately. A buyer's order
quantity multiplies the full lot price, not a single item's price.

127 listings use `lot price = pieces per lot x unit price` in integer USD cents. The other 60 retain
their existing positive commercial prices. All 187 catalogue records have positive prices, piece
counts and pallet counts in the local database.

Published counts and owner-provided case/lot quantities are used first. A published whole-lot
count (such as 5,040 hiking-boot pairs) stays a whole-lot count. If no count exists, the planning
estimate is 1,000 pieces per pallet. Where a pallet allocation is missing, lots up to 2,000 pieces
use one estimated pallet; larger lots use ceiling(pieces / 1,500). Explicit existing pallet counts
are preserved. A range is priced using its lower quantity and flagged for review.

Estimates are labelled on storefront cards and details, with evidence saved per product in
`products.json` and `lot-counts.json`. 90 of the recalculated listings have an estimated quantity
or pallet allocation. Nineteen previously unpriced non-fashion products use a provisional $1/item
rate, visibly labelled; the owner should review these in Admin before deployment. Existing
positive prices for unrelated merchandise are retained.

Rates for clothing, footwear and fragrance follow the approved policy: general clothing $0.20,
dress/designer items $0.21, hoodies $1-$1.20, shoes $1.80-$2.50 per pair, and fragrances
$0.25-$1 per bottle. `products.json` contains each product's explicit rate and calculated total.

Run locally:

```powershell
python scripts/build-pallet-pricing.py
node --env-file=.env --import tsx scripts/sync-pallet-pricing.ts
node --env-file=.env --import tsx scripts/verify-pallet-pricing.ts
```

The sync backs up scoped records under ignored `.tmp/pallet-pricing-backups/`, updates calculated
prices and lot counts, and preserves stock and historical orders. Administrator-saved piece counts,
pallet counts and totals take priority in public pricing displays. An explicit reimport replaces
those fields, so review the registry before running it after manual edits.

No production database changes, deployment, commit or push are performed. Images can still contain
historical source advertisements; they do not establish the current selling price.
