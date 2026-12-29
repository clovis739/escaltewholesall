import guides from "@/content/lot-guides.json";
import descriptions from "@/content/lot-descriptions.json";
import type { Product } from "@/data/truckloads/types";

const summaries: Record<string, string> = descriptions;

// Never replace a seller's edits with the initial catalog copy.
export function lotSummary(product: Product | null, description: string) {
  if (!product || description !== product.description) return null;
  return summaries[product.id] ?? null;
}

export function lotDetails(product: Product | null, title: string, units: number) {
  const titleCount = title.match(/([\d,]+)[ -](?:pairs?|pieces?|units?|two-pack)\b/i);
  const reported = product?.specification_observations[0]?.fields?.Quantity?.match(
    /^([\d,]+)\s+(?:units?|pairs?) per pallet$/i,
  );
  const palletCount = product?.quantities.pallets?.min;
  const conflict = Boolean(
    (titleCount && units && Number(titleCount[1].replaceAll(",", "")) !== units) ||
    (reported &&
      palletCount &&
      units &&
      Number(reported[1].replaceAll(",", "")) * palletCount !== units),
  );
  const estimated = product?.quantity_estimated || product?.quantities.items?.approximate;
  const unit = product?.pallet_pricing?.unit;
  const label =
    unit === "pair" || /\bpairs?\b/i.test(title)
      ? "Pairs"
      : unit === "bottle"
        ? "Bottles"
        : "Pieces";
  const range = title.match(/(\d+) to (\d+) (?:new-in-box )?(?:tools|items|pieces)/i);
  const count = units > 0 ? units.toLocaleString("en-US") : "";
  return {
    conflict,
    estimated,
    label: label + " per lot",
    quantity: conflict
      ? "Confirm quantity"
      : range
        ? range[1] + " to " + range[2]
        : count
          ? (estimated ? "About " : "") + count
          : null,
  };
}

const guideById: Record<string, { topic: string; photo: string; order?: string }> = guides;

export function lotGuide(product: Product | null, description: string) {
  if (!product) return null;
  const summary = lotSummary(product, description);
  const guide = guideById[product.id];
  if (!summary || !guide) return null;
  const [intro, ...rest] = summary.split(/(?<=\.) /);
  return {
    ...guide,
    intro,
    use: rest.join(" "),
    description: [summary, guide.photo, guide.order].filter(Boolean).join(" "),
  };
}

export function buyerQuestion(product: Product) {
  if (product.export_only)
    return "Share the destination country and port so we can check export arrangements for this container.";
  if (product.manifests?.length)
    return "Compare the item list below with your preferred sizes and quantities. Ask us to confirm the manifest for the shipment you want.";
  if (product.category_ids.includes("footwear"))
    return "Ask for the current mix of sizes, styles and colors. The pairs pictured may vary by shipment.";
  if (/handbags/i.test(product.name))
    return "Ask which colors and designs are in the current assortment and whether each bag comes with tags.";
  if (product.category_ids.includes("clothing"))
    return "Check the available sizes, colors and number of pieces per style. The assortment can change between shipments.";
  if (product.category_ids.includes("grocery"))
    return "Ask for the current case list, date codes and storage requirements so you can plan your selling window.";
  if (product.category_ids.includes("tools-hardware") || /tools/i.test(product.name))
    return "Check the model numbers and ask which accessories, batteries or chargers come with the tools.";
  if (product.category_ids.includes("health-beauty"))
    return "Request the current product list and check packaging, seals and any date codes before ordering.";
  if (product.category_ids.includes("furniture"))
    return "Ask for measurements, carton counts and assembly details to plan your floor space and delivery.";
  if (product.category_ids.includes("bin-store"))
    return "Ask about repeat items and the range of product sizes to plan how many bin refills the load will cover.";
  return "Ask for recent photos and a breakdown of the current load. Contents and packaging can vary from the examples shown.";
}
