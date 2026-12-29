/** Current complete-lot prices, with published counts and explicit planning estimates. */
import rates from "@/data/pallet-pricing/products.json";
import counts from "@/data/pallet-pricing/lot-counts.json";
import type { Product } from "@/data/truckloads/types";

export type PalletPricing = {
  unit_cents: number;
  unit: "item" | "pair" | "bottle";
  items_per_pallet: number | null;
  /** Compatibility alias: this now contains the full lot total, not a single pallet price. */
  pallet_price_cents: number | null;
  minimum_pallets: number;
  quantity_evidence: string;
  status: string;
  pieces_per_lot: number;
  pallet_count: number;
  items_per_pallet_max: number;
  lot_price_cents: number;
  estimated: boolean;
  rate_estimated: boolean;
  order_basis: "lot";
};

export const palletRates = rates as Record<string, PalletPricing>;
export const PALLET_PRICING_REVISION = "owner-lot-quantity-rules-20261208-v4";

/** Saved admin counts and totals take priority over the initial calculated import. */
export function liveLotPricing(
  rate: PalletPricing,
  lot: { units: number; palletCount: number; priceCents: number },
): PalletPricing {
  const count = lot.units > 0 ? lot.units : rate.pieces_per_lot;
  const pallets = lot.palletCount > 0 ? lot.palletCount : rate.pallet_count;
  const changed = count !== rate.pieces_per_lot || lot.priceCents !== rate.lot_price_cents;
  return {
    ...rate,
    pieces_per_lot: count,
    pallet_count: pallets,
    lot_price_cents: lot.priceCents,
    pallet_price_cents: lot.priceCents,
    unit_cents: changed ? Math.round(lot.priceCents / count) : rate.unit_cents,
    items_per_pallet: Math.floor(count / pallets),
    items_per_pallet_max: Math.ceil(count / pallets),
    estimated:
      count !== rate.pieces_per_lot || pallets !== rate.pallet_count ? false : rate.estimated,
    rate_estimated: changed ? lot.priceCents % count !== 0 : rate.rate_estimated,
  };
}

/** Remove obsolete owner prices from descriptive copy; prices are rendered from current records. */
function currentCopy(text: string) {
  return text
    .replace(/\s*Price:\s*\$[\s\S]*$/i, "")
    .replace(/\$[\d,.]+(?:\s*USD)?/g, "")
    .replace(/(?:the )?minimum (?:order|purchase)(?: is| of|:)?[^.!?]*(?:[.!?]|$)/gi, "")
    .trim();
}

/** One order unit is the complete offered lot; original observations remain archived. */
export function applyPalletPricing(product: Product): Product {
  const rate = palletRates[product.id];
  if (!rate) {
    const saved = (
      counts as Record<string, { pieces_per_lot: number; pallet_count: number; estimated: boolean }>
    )[product.id];
    if (!saved) return product;
    return {
      ...product,
      quantity_estimated: saved.estimated,
      quantities: {
        ...product.quantities,
        pallets: {
          min: saved.pallet_count,
          max: saved.pallet_count,
          unit: "pallet",
          approximate: saved.estimated,
        },
        items: {
          min: saved.pieces_per_lot,
          max: saved.pieces_per_lot,
          unit: "item",
          approximate: saved.estimated,
        },
      },
    };
  }
  const items = rate.pieces_per_lot;
  return {
    ...product,
    lot_type: rate.pallet_count > 1 ? "truckload" : "pallet_lot",
    pallet_pricing: rate,
    quantity_estimated: rate.estimated,
    primary_offer_id: null,
    offer_ids: [],
    description: currentCopy(product.description),
    detail_blocks: product.detail_blocks?.map((block) => {
      if ("text" in block) return { ...block, text: currentCopy(block.text) };
      if (block.type === "table")
        return {
          ...block,
          rows: block.rows.filter(
            ([label]) => !/minimum order|minimum purchase|units per order|order basis/i.test(label),
          ),
        };
      if (block.type === "list")
        return { ...block, items: block.items.map(currentCopy).filter(Boolean) };
      return block;
    }),
    quantities: {
      ...product.quantities,
      pallets: {
        min: rate.pallet_count,
        max: rate.pallet_count,
        unit: "pallet",
        approximate: rate.estimated,
      },
      items: { min: items, max: items, unit: "item", approximate: rate.estimated },
      minimum_order: { min: 1, max: 1, unit: "lot", approximate: false },
      source_pallet_count: `${rate.pallet_count} pallets per lot`,
      source_piece_count: `${items} ${rate.unit}s per lot`,
    },
  };
}
