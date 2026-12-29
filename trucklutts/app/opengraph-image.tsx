/**
 * @file Creates the sharing-preview image for /. Social services use this image when a visitor
 * shares the corresponding page link.
 */

import { createSocialImage, SOCIAL_SIZE } from "@/lib/social-image";
export const alt = "Escalate Wholesale - truckloads, pallets and wholesale inventory";
export const size = SOCIAL_SIZE;
export const contentType = "image/png";
/**
 * Builds the opengraph image part of the opengraph image interface. The caller supplies its
 * current data and options; this function returns the content and controls displayed for that
 * section.
 */
export default function OpengraphImage() {
  return createSocialImage({
    title: "Your next truckload starts here.",
    description: "Compare truckloads, pallets and bulk merchandise. Published prices in USD.",
  });
}
