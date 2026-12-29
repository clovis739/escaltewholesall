import { productSections } from "@/lib/product-sections";
/** Render imported lot sections using the same safe blocks as the site's editable articles. */
import type { Product } from "@/data/truckloads/types";
import type { Block } from "@/lib/blocks";
import { Blocks } from "@/components/content/Blocks";

/** Translate text without introducing supplier HTML, scripts or outbound links. */
function translateBlock(block: Block, t: (text: string) => string): Block {
  switch (block.type) {
    case "paragraph":
    case "heading":
      return { ...block, text: t(block.text) };
    case "list":
      return { ...block, items: block.items.map((text) => t(text)) };
    case "table":
      return {
        ...block,
        head: block.head.map((text) => t(text)),
        rows: block.rows.map((row) => row.map((text) => t(text))),
      };
    default:
      return block;
  }
}

/** Administrator-edited descriptions take priority over the originally imported sections. */
export function ProductDescription({
  product,
  description,
  t,
  revisedOrder = false,
}: {
  product: Product | null;
  description: string;
  t: (text: string) => string;
  revisedOrder?: boolean;
}) {
  const useSections =
    product?.detail_blocks?.length &&
    (description === product.description || description === t(product.description));
  const sections = useSections ? productSections(product.detail_blocks!, revisedOrder) : [];
  // The page already renders the rewritten order narrative, even when there is no table.
  if (useSections && revisedOrder && !sections.length) return null;
  return (
    <Blocks
      blocks={
        sections.length
          ? sections.map((block) => translateBlock(block, t))
          : description
              .split(/\n\s*\n/)
              .filter(Boolean)
              .map((text) => ({ type: "paragraph", text: t(text) }))
      }
    />
  );
}
