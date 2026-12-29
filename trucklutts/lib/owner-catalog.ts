/** Adapt owner inventory to the existing product detail, category and gallery interfaces. */
import { ownerProducts } from "@/data/owner-products";
import type { Offer, Product, Quantity } from "@/data/truckloads/types";
import type { OwnerProduct } from "@/data/owner-products/types";
import type { Block } from "@/lib/blocks";

/** Show every owner-supplied fact without inventing supplier details for these private listings. */
function ownerDetails(product: OwnerProduct): Block[] {
  const rows = [
    ["Brand", product.brand],
    ["Condition", product.condition_detail],
    ["Units per order", String(product.units)],
    ["Minimum order", String(product.minimum_order_units ?? product.units)],
    ...(product.sizes ? [["Sizes", product.sizes]] : []),
    ...(product.price_basis ? [["Order basis", product.price_basis]] : []),
    ...(product.unit_counting
      ? [
          [
            "How units are counted",
            product.unit_counting.replace("One garment or item", "One item"),
          ],
        ]
      : []),
    ...(product.set_counts_as_one_unit ? [["Sets", "Each complete set counts as one unit"]] : []),
    ...(product.total_available_units
      ? [["Reported total stock", String(product.total_available_units)]]
      : []),
    ...Object.entries(product.specifications ?? {}),
  ];
  return [
    { type: "heading", level: 2, text: "Product details" },
    ...product.description
      .split(/\n\s*\n/)
      .filter(Boolean)
      .map((text): Block => ({ type: "paragraph", text })),
    { type: "heading", level: 2, text: "Order contents and specifications" },
    { type: "table", head: ["Specification", "Details"], rows },
  ];
}

/** An order quantity is not a promise of the supplier's total stock or pallet count. */
function quantity(value: number): Quantity {
  return { min: value, max: value, unit: "item", approximate: false };
}

export const ownerOffers: Offer[] = ownerProducts.map((product) => ({
  id: `${product.id}-order-price`,
  product_id: product.id,
  source_id: `${product.id}-owner`,
  amount_minor: product.price_cents,
  currency: "USD",
  kind: "listed",
  basis: "lot",
  role: "detail",
  requires_contact: false,
  locator: "Owner-supplied order price",
}));

/** The owner registry supplies all details without inventing shipping origins or package counts. */
export const ownerCatalogProducts: Product[] = ownerProducts.map((product) => ({
  supplier_id: "owner",
  id: product.id,
  slug: product.slug,
  name: product.title,
  supplier_product_code: product.id,
  supplier_code_aliases: [],
  retailer: product.brand,
  lot_type: product.lot_size === "PALLET" ? "pallet_lot" : "bulk_lot",
  category_ids: [product.category_slug],
  description: product.description,
  description_type: "original_summary",
  detail_blocks: ownerDetails(product),
  availability: {
    status: "reported_in_stock",
    independently_verified: false,
    source_id: `${product.id}-owner`,
  },
  condition: {
    codes: product.condition === "NEW" ? ["new"] : [],
    source_text: product.condition_detail,
  },
  quantities: {
    pallets: product.pallet_count ? { ...quantity(product.pallet_count), unit: "pallet" } : null,
    items: quantity(product.units),
    boxes: null,
    minimum_order: quantity(product.minimum_order_units ?? product.units),
    sizes: product.sizes ?? null,
    source_pallet_count: product.pallet_count ? String(product.pallet_count) : null,
    source_piece_count: String(product.units),
  },
  estimated_values: { retail_minor: null, wholesale_minor: null, currency: "USD" },
  shipping: {
    origin_country: null,
    origin_states: [],
    source_origin: "Location to be confirmed",
    lead_time_business_days: null,
    published_freight_minor: null,
    freight_currency: "USD",
    freight_scope: null,
  },
  export_only: false,
  excluded_contents: [],
  images: product.photos.map((photo) => ({
    id: `${product.id}-photo-${photo.gallery_order}`,
    ...photo,
    source_url: photo.url,
    source_alt: photo.alt,
    description_source: "visual_review",
    visual_review_status: "reviewed",
    usage_status: "approved_sample",
    visual_role: "lot_photo",
    shared_image_ids: [],
    review_notes: [],
    is_sample: true,
    source_id: `${product.id}-owner`,
    format: photo.filename.split(".").at(-1) ?? "jpg",
  })),
  primary_offer_id: `${product.id}-order-price`,
  offer_ids: [`${product.id}-order-price`],
  issue_ids: [],
  canonical_url: `/lots/${product.slug}`,
  url_aliases: [],
  detail_source_id: `${product.id}-owner`,
  observed_at: product.provided_on,
  specification_observations: [
    {
      source_id: `${product.id}-owner`,
      section: "primary_table",
      fields: product.specifications ?? {},
    },
  ],
  listing_source_ids: [],
}));
