import type { Block } from "@/lib/blocks";

// Clean the imported copy only. Preserve editable text, specifications and quantities.
function editorialText(value: string) {
  return value
    .replace(/^\s*DETAILS:\s*/i, "")
    .replace(/T@rget/gi, "Target")
    .replace(/\s+([,.!?])/g, "$1")
    .replace(/,\s*at\s+per unit for a total of\s*/gi, ". ")
    .replace(/Priced at\s+per piece with a\s*$/i, "")
    .replace(/The owner reports retail ticket values of [^;]+;\s*the actual/i, "The actual")
    .replace(/ and retail prices around . per unit/i, "")
    .replace(/Shipping Charge for [^.]*?anywhere in the USA\.?/gi, "")
    .replace(/Great Money Makers and Are All /gi, "")
    .replace(/a all Brand New/gi, "all new")
    .replace(/Perfect for bishops/gi, "Suitable for boutiques")
    .replace(/hello@our team\S*/gi, "our team")
    .replace(/our team Liquidators?/gi, "the distributor")
    .replace(/an our team representative/gi, "our team")
    .replace(/our team brings you an incredible opportunity:\s*/gi, "")
    .replace(/^\s*Price per Unit:\s*$/i, "")
    .replace(/^\s*(?:click here|download the manifest below)\s*$/i, "")
    .replace(/(?:\s*\p{Extended_Pictographic}\uFE0F?)+/gu, " ")
    .replace(/(?:At just\s+per piece, |at an unbeatable price of just\s+per piece, )/gi, "")
    .replace(/ at just\s+per piece!/gi, ".")
    .replace(
      /(?:Unbeatable wholesale price|Low Wholesale Price|Competitive Pricing)[^.!?]*?per piece[^.!?]*(?:[!.]|$)/gi,
      "",
    )
    .replace(/,?\s*guaranteeing (?:a fast turnover|high rotation).*$/i, ".")
    .replace(/clean and profitable|clean,\s*profitable|profitable/gi, "assorted")
    .replace(
      / while maintaining healthy profit margins| with strong profit margins| for high-profit margins| looking to maximize profits/gi,
      "",
    )
    .replace(/we guarantee all products are/i, "The supplier describes the products as")
    .replace(
      /,? including the original manufacturer.s tags,? is guaranteed/gi,
      ", including the original manufacturer's tags, is reported by the supplier",
    )
    .replace(/our team is your trusted source for sourcing/gi, "the distributor supplies")
    .replace(/^\s*At our team we/gi, "We")
    .replace(
      /^\s*These Target Toys truckloads are overstock the supplier shipped/i,
      "These Target toy truckloads contain overstock shipped",
    )
    .replace(/^\s*the distributor\b/, "The distributor")
    .replace(/\.n y satisfacci.*$/i, ".")
    .replace(/ at unbeatable prices/gi, "")
    .replace(/\.{2,}/g, ".")
    .replace(/\s{2,}/g, " ")
    .replace(/^\s*this (?:collection|wholesale bundle)\b/, (sentence) =>
      sentence.trimStart().replace(/^this/, "This"),
    )
    .replace(/Hight End/g, "High-end")

    .replace(/our team offers/gi, "This program offers")
    .replace(/Mon.{0,3}Fri,\s*8:00 AM.*$/i, "")
    .replace(/Want to Know Which Brand This Is\?/i, "")
    .replace(/both guaranteed by you/gi, "across your range")
    .replace(
      /we guarantee the authenticity of every item, including their/gi,
      "the supplier reports that the garments carry their",
    )
    .replace(/colours/gi, "colors")
    .replace(/recognised/gi, "recognized")
    .replace(/^\s*(?:Yes|No)\.\s+/, "")
    .split(/(?<=[.!?])\s+/)
    .filter(
      (sentence) =>
        !/\$\s*\d|guarantee(?:s|d)? (?:authenticity|a steady supply)|authenticity is guaranteed|guaranteed profit|resale margin|(?:maximize|boost|double) your profits|click (?:here|the video)|message us on whatsapp|limited.time deal|www\.|https?:\/\/|@|selling fast|limited (?:availability|supply)|always in stock|we guarantee that the garments|our team is the largest|(?:maximize|boost) profit margins|(?:only|just) per piece|price per piece: contact|call now|first come, first served|contact us today|email us to reserve|we sell designer clothing wholesale lots at the best prices/i.test(
          sentence,
        ),
    )
    .join(" ")
    .trim();
}

export function productSections(blocks: Block[], revisedOrder: boolean): Block[] {
  const sections: Block[] = [];
  for (const block of blocks) {
    if (block.type === "paragraph" || block.type === "heading") {
      if (revisedOrder) continue;
      const text = editorialText(block.text);
      if (
        !text ||
        /^(?:product details|price per unit|price per piece|unit|unit price|transaction price):?$/i.test(
          text,
        )
      )
        continue;
      if (block.type === "heading") {
        sections.push({ ...block, level: 3, text });
      } else {
        const parts = block.text.split(/\s{2,}(?=[A-Z][^.!?]{2,48}\s[\u2013\u2014-]\s)/);
        if (parts.length > 2 && parts.every((part) => part.length < 180)) {
          const items = parts.map(editorialText).filter(Boolean);
          if (items.length) sections.push({ type: "list", items });
        } else if (
          text.length < 80 &&
          /^(?:what.s included|why buy this lot|lot details|ideal for|packing options|product highlights|important information|lot features|reseller tip|what items are on the name brand pallets)[?:]?$/i.test(
            text,
          )
        ) {
          sections.push({ type: "heading", level: 3, text });
        } else {
          sections.push({ ...block, text });
        }
      }
    } else if (block.type === "list") {
      sections.push({ ...block, items: block.items.map(editorialText).filter(Boolean) });
    } else if (block.type === "table") {
      sections.push({
        ...block,
        rows: block.rows.map((row) =>
          row.map((cell) => cell.replace(/T@rget/g, "Target").replace(/\s*\|\s*IN STOCK$/i, "")),
        ),
      });
    } else sections.push(block);
  }
  return sections.filter(
    (block, i) =>
      block.type !== "heading" || (sections[i + 1] && sections[i + 1].type !== "heading"),
  );
}
