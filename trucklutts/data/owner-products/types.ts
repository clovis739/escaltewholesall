/** Owner inventory is kept separately from supplier observations and historical discounts. */
export interface OwnerProduct {
  id: string;
  slug: string;
  title: string;
  brand: string;
  category_slug: string;
  condition: string;
  condition_detail: string;
  units: number;
  minimum_order_units?: number;
  total_available_units?: number | null;
  unit_price_cents: number;
  price_cents: number;
  currency: string;
  price_basis?: string;
  unit_counting?: string;
  set_counts_as_one_unit?: boolean;
  available_lots: number | null;
  status: string;
  gallery_status: string;
  lot_size?: string;
  pallet_count?: number;
  sizes?: string | null;
  description: string;
  spanish_title: string;
  spanish_description: string;
  provided_on: string;
  specifications?: Record<string, string>;
  review_notes?: string[];
  photos: {
    filename: string;
    url: string;
    alt: string;
    description: string;
    sha256: string;
    width: number;
    height: number;
    byte_size: number;
    gallery_order: number;
  }[];
}
