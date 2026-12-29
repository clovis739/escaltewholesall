/**
 * @file Catalogue support for types. These definitions connect imported inventory data to the
 * application without changing the original image files or source prices.
 */

export type LotType = "truckload" | "export_container" | "pallet_lot" | "bulk_lot";
export type PriceBasis =
  "truckload" | "container" | "pallet" | "item" | "pair" | "suit" | "set" | "lot" | "unknown";

export interface Quantity {
  min: number;
  /**
   * null means that no upper bound was published.
   */
  max: number | null;
  unit: "item" | "set" | "pallet" | "pallet_space" | "box" | "lot";
  approximate: boolean;
}

export interface Offer {
  id: string;
  product_id: string;
  source_id: string;
  /**
   * Integer USD cents; null means no published amount.
   */
  amount_minor: number | null;
  currency: "USD";
  kind: "listed" | "historical" | "starting_at" | "quote_required";
  basis: PriceBasis;
  role: "detail" | "alternate_detail" | "listing";
  requires_contact: boolean;
  locator: string;
}

export interface Source {
  id: string;
  url: string;
  resolved_url: string | null;
  http_status: number | null;
  retrieved_at: string;
  page_type: "product" | "listing" | "other";
  title: string | null;
  in_sitemap: boolean;
  error: string | null;
}

export interface CatalogIssue {
  id: string;
  product_id: string | null;
  code: string;
  message: string;
  source_ids: string[];
}

export interface ProductImage {
  id: string;
  /**
   * Relative public path, served under the deployed site's domain.
   */
  url: string;
  source_url: string;
  alt: string;
  description: string;
  source_alt: string | null;
  description_source: "visual_review" | "supplier_metadata";
  visual_review_status: "reviewed" | "not_reviewed";
  usage_status: "approved_sample" | "reference_only";
  visual_role:
    "lot_photo" | "product_example" | "illustrative_collage" | "brand_graphic" | "lifestyle";
  shared_image_ids: string[];
  review_notes: string[];
  gallery_order: number;
  is_sample: true;
  source_id: string;
  width: number;
  height: number;
  format: string;
  byte_size: number;
  sha256: string;
}

export interface Product {
  supplier_id?: string;
  program?: string;
  pallet_height?: string | null;
  availability_label?: string;
  price_note?: string;
  /**
   * Stable local key; supplier_product_code is not unique.
   */
  id: string;
  slug: string;
  name: string;
  supplier_product_code: string;
  supplier_code_aliases: string[];
  retailer: string | null;
  lot_type: LotType;
  category_ids: string[];
  description: string;
  description_type: "original_summary";
  /** Ordered product detail sections, rendered with the shared content component. */
  detail_blocks?: import("../../lib/blocks").Block[];
  pallet_pricing?: import("../../lib/pallet-pricing").PalletPricing;
  quantity_estimated?: boolean;
  availability: {
    status: "reported_in_stock" | "unknown" | "sold_out";
    independently_verified: false;
    source_id: string;
  };
  condition: {
    codes: ("new" | "overstock" | "open_box" | "customer_returns" | "shelf_pulls")[];
    source_text: string | null;
  };
  quantities: {
    pallets: Quantity | null;
    items: Quantity | null;
    boxes: Quantity | null;
    minimum_order: Quantity | null;
    sizes: string | null;
    source_pallet_count: string | null;
    source_piece_count: string | null;
  };
  estimated_values: {
    retail_minor: number | null;
    wholesale_minor: number | null;
    currency: "USD";
  };
  shipping: {
    origin_country: "US" | null;
    origin_states: string[];
    source_origin: string | null;
    lead_time_business_days: { min: number; max: number; starts_after: "payment" } | null;
    published_freight_minor: number | null;
    freight_currency: "USD";
    freight_scope: string | null;
  };
  export_only: boolean;
  excluded_contents: string[];
  images: ProductImage[];
  /**
   * An unstruck detail-page quote; still subject to supplier confirmation.
   */
  primary_offer_id: string | null;
  offer_ids: string[];
  issue_ids: string[];
  canonical_url: string;
  url_aliases: string[];
  detail_source_id: string;
  observed_at: string;
  specification_observations: {
    source_id: string;
    section: "primary_table" | "alternate_table";
    fields: Record<string, string>;
  }[];
  listing_source_ids: string[];
  /** Public, locally hosted documents attached to this specific lot. */
  manifests?: { url: string; label: string }[];
}

export interface Catalog {
  $schema: string;
  schema_version: "1.0.0";
  supplier: { id: string; name: string; website: string };
  suppliers?: { id: string; name: string; website: string }[];
  collected_on: string;
  generated_at: string;
  coverage: {
    sitemap_url: string;
    sitemap_page_count: number;
    discovered_page_count: number;
    successful_page_count: number;
    failed_page_count: number;
    unique_product_count: number;
    lot_type_counts: Partial<Record<LotType, number>>;
    scope: string;
  };
  usage_rules: string[];
  products: Product[];
  categories: { id: string; name: string; product_ids: string[] }[];
  offers: Offer[];
  sources: Source[];
  issues: CatalogIssue[];
}
