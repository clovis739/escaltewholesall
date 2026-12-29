/**
 * @file Creates the sharing-preview image for /lots/[slug]. Social services use this image when a
 * visitor shares the corresponding page link.
 */

import { getPublicLot } from "@/lib/storefront-products";
import { createSocialImage, SOCIAL_SIZE } from "@/lib/social-image";
import { money } from "@/lib/format";
export const alt = "Escalate Wholesale inventory details";
export const size = SOCIAL_SIZE;
export const contentType = "image/png";
/**
 * Builds the opengraph image part of the inventory listings interface. The caller supplies its
 * current data and options; this function returns the content and controls displayed for that
 * section.
 */
export default async function OpengraphImage({ params }: { params: Promise<{ slug: string }> }) {
  const lot = await getPublicLot((await params).slug);
  return createSocialImage({
    title: lot?.title ?? "Wholesale inventory",
    description: lot?.description ?? "Explore Escalate truckloads and pallet lots.",
    label: "Inventory details",
    price: lot && lot.priceCents > 0 ? `${money(lot.priceCents)} per lot` : undefined,
  });
}
