"""Normalize reviewed Smart Source data into the existing multi-supplier catalog."""

from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
import hashlib
import json
import re
import tempfile

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data/truckloads"
CACHE = Path(tempfile.gettempdir()) / "smartsource-audit"


def quantity(value, unit="item"):
    """Convert a published quantity into the catalogue's count structure.

    Keep the unit and any lower or upper bounds rather than inventing an exact count."""
    if not value or re.search(r"not listed|call|ask|details|varies|per gaylord", value, re.I):
        return None
    numbers = [int(n.replace(",", "")) for n in re.findall(r"\d[\d,]*", value)]
    if not numbers:
        return None
    return {
        "min": numbers[0],
        "max": None if "+" in value else numbers[1] if len(numbers) > 1 else numbers[0],
        "unit": unit,
        "approximate": True,
    }


def category_ids(record):
    """Map a supplier record to the website's category identifiers.

    Using the shared identifiers keeps imported inventory in the correct filters."""
    slug = record["id"]
    rules = [
        (r"clothing|apparel|undergarment", "clothing"),
        (r"shoes", "footwear"),
        (r"food|grocery|frito|beverage", "grocery"),
        (r"cvs|hba", "health-beauty"),
        (r"baby", "baby"),
        (r"furniture", "furniture"),
        (r"rug", "housewares"),
        (r"senix", "tools-hardware"),
        (r"lowes|home-depot", "home-improvement"),
        (r"high-piece|hpc|fc|lpn|mystery", "bin-store"),
    ]
    categories = [category for pattern, category in rules if re.search(pattern, slug)]
    return categories or ["general-merchandise"]


SUMMARIES = {
    "amazon-casepack": "New Amazon case-packed inventory in original packaging rather than returns. The program offers 19–26-pallet configurations; the listed standard configuration has 22 pallets.",
    "amazon-cha1-lpn": "Amazon CHA1 LPN inventory for bin-store and online resale, offered from Florida at $18,495 and Texas at $18,700 for the published load configuration.",
    "amazon-food-loads": "Amazon food inventory offered in full-truckload and half-load configurations from Florida and Alabama. The published full-load configuration has 24 pallets.",
    "amazon-high-piece-count": "Amazon LPN and fulfillment-center merchandise from Houston, Texas, available in configurations of 24–52 pallets. The supplier describes double-stacking options and customer-arranged or supplier-arranged freight.",
    "amazon-lpn-3": "Raw Amazon LPN merchandise supplied as 24 five-foot pallets from Los Angeles, California.",
    "amazon-lpn-clothing": "Amazon SDF9 apparel in individual poly bags, with a published count of at least 23,000 pieces across 26 pallets. The merchandise is priced at $1.30 per piece, so the final truckload total depends on its confirmed item count.",
    "amazon-lpn": "Amazon LPN inventory offered as a standard load of 24 four-foot pallets. Additional pallets are advertised at $493.54 each.",
    "amazon-monster-mediums": "Amazon medium-size merchandise supplied as 28 pallets with heights of approximately six to seven feet, shipping from Ohio.",
    "amazon-mystery-boxes": "Amazon mystery-box merchandise supplied as 480 boxes across 24 pallets. The published prices are $14,995 from Rhode Island and $14,650 from Texas.",
    "amazon-sdf9-lpn": "Amazon SDF9 LPN merchandise intended for bin stores and discount retailers. The published North Carolina configuration has 24 four-foot pallets and at least 7,000 pieces.",
    "baby-truck-load": "Baby merchandise supplied as a 26-pallet truckload from North Carolina, with pallet heights of approximately five to six feet. An item count is not published.",
    "beverage-load": "Mixed beverage truckloads may include soft drinks, sports drinks, teas and energy drinks. Contents are supplied for each available shipment; the published load price range is $6,725–$7,500.",
    "cvs-hba": "CVS health and beauty merchandise in assorted national brands, shipping from Pennsylvania. The program lists four-foot pallets but does not publish a full-load item count.",
    "dollar-general": "Dollar General merchandise offered from 17 distribution locations in the United States. The listed configuration has 26 pallets, with published load prices of $8,995–$9,995 according to shipping origin.",
    "frito-truckload": "Frito-Lay snack merchandise offered as a 24-pallet truckload shipping from Texas. Detailed item counts and pallet heights are not published.",
    "grocery-mixed-truckloads": "Mixed grocery inventory supplied as 1,248 boxes across 25 pallets, shipping from Missouri or Minnesota. The supplier positions the assortment for stores reselling food.",
    "home-depot-turbo": "Home Depot general merchandise supplied on 24 pallets from Ohio, Indiana or Pennsylvania, intended for auctions, discount retail and pallet resale.",
    "mail-truck-loads": "Mail-load inventory combines general merchandise and clothing. The published options are six-foot loads at $14,200 and two-foot loads at $5,400, with a standard count of 24 pallets shipping from Pennsylvania.",
    "online-returns": "Mixed online-return inventory for auctions, discount retail and online resale. Published load and shipping specifications are listed separately from sample photographs.",
    "target-casepack": "New Target case-packed merchandise in original packaging, offered in 24-, 26- or 28-pallet loads at $375 per pallet. The published $9,000 load price corresponds to 24 pallets.",
    "target-hpc": "Target high-piece merchandise in branded retail packaging, offered in configurations of 24–60 pallets. The published standard 24-pallet load is $12,680; the supplier also lists a $528.33 per-pallet rate.",
    "target-raw-gm-2": "Unprocessed Target general merchandise combining small, medium and large products sourced directly from the retailer.",
    "target-raw-gm": "Raw Target inventory combining general merchandise and high-piece assortments for bin-store and discount-retail resale.",
    "trget-case-pack-apparel": "Target case-packed apparel offered as a wholesale load. The program's published specifications and sample photographs describe the available configuration.",
    "trget-mix-apparel": "Mixed Target apparel priced at $1.29 per piece, with truckload configurations of 24–60 pallets. A fixed full-load item count is not published.",
    "trget-mix-shoes": "Mixed Target footwear priced at $2.20 per piece, offered in 24–60-pallet configurations. The final total depends on the confirmed piece count.",
    "trget-mix-undergarments": "Mixed Target undergarments offered at $2,283 per pallet, with 24–60 pallets per truckload. The minimum published configuration totals $54,792 for 24 pallets.",
    "walmart-gm": "Walmart general merchandise offered in 24–30-pallet configurations for discount stores, auctions and pallet resale. Customers may arrange shipping for their selected loads.",
    "walmart-high-piece-count": "Walmart high-piece merchandise from Kentucky, intended for bin stores, discount retail and pallet resale, with some items potentially suited to online resale.",
    "online-returns-truckload": "Mixed online returns from Amazon and other retailers, offered from Georgia and California. Georgia options are 24 pallets for $6,850 or 26 for $7,350; the California option is 26 pallets for $7,800.",
    "amazon-coffinbox": "Amazon coffin-box merchandise supplied as a 204-box load from the northeastern United States.",
    "amazon-fc-2": "New Amazon fulfillment-center inventory rather than customer returns, intended for bin stores, online resellers and pallet sales.",
    "amazon-fc-ft-payne-alabama": "Mixed Amazon fulfillment-center inventory from Fort Payne, Alabama, intended for bin-store resale. Food and clothing are excluded from this program.",
    "amazon-fc": "Raw Amazon fulfillment-center inventory on seven-foot pallets, with unit counts marked on the pallets. Five tiers run from 8,000–10,000 pieces at $8,995 to 16,000–18,000 pieces at $16,995; the food proportion decreases across the tiers.",
    "amazon-lpn-shoes": "Amazon LPN footwear priced at $8.56 per pair, including new merchandise, shelf pulls and returns. Each Gaylord has at least 300 pairs; 24–48-pallet loads are offered and the exact pair count is supplied for the selected shipment.",
    "high-value-shoes": "Mixed footwear priced at $13 per pair, with approximately 40–80 pairs per pallet. Load options contain 24 or 26 pallets, with the final pair count supplied for the shipment.",
    "shein-clothing": "SHEIN apparel for retail and clothing-store resale, priced at $1.99–$2.10 per piece according to order size.",
    "target-fc-clothing": "New Target apparel in individual poly bags, with repeated SKUs across an assortment of merchandise. The published minimum is 15,000 pieces at $0.89 each; pallet count depends on the ordered quantity.",
    "clothing-truckloads": "Mixed apparel in Gaylord pallets from Sam’s Club, Amazon and Target, with QVC and Kohl’s combinations also available. Published unit pricing ranges from $1.95 to $2.30 depending on the assortment.",
    "build-a-custom-load-florida": "Custom mixed truckloads assembled in Florida from LPN, fulfillment-center, mixed-retailer, toy, Walmart high-piece, electronics and food pallet programs. Selection and quantities determine the total; published component prices range from $395 for food pallets to $1,250 for electronics pallets.",
    "raw-lex1-lpn-raw-fc": "An adjustable bin-store assortment combining 12 raw Amazon LEX1 LPN pallets and 12 fulfillment-center pallets in the standard configuration.",
    "kohls-manifested-general-merchandise": "Manifested Kohl’s general merchandise, with individual loads ranging from 22 to 30 pallets. Published load pricing varies with the manifest, typically from $10,000 to $15,000.",
    "manifested-amazon-lpn": "Amazon LPN inventory sold against weekly manifests and priced as a percentage of original retail value. The published load range is $21,000–$26,000.",
    "cvs-manifested": "Manifested CVS merchandise from distribution locations in Georgia, California, Indiana, Texas and Pennsylvania. Contents and selling price depend on the selected manifest.",
    "lowes-truckloads": "Manifested Lowe’s inventory from Florida, California, Indiana, North Carolina and Texas. Typical pallet heights are four to five feet; the selected manifest determines the merchandise and price.",
    "grocery-truckloads": "Manifested grocery assortments available from Florida, Georgia, Indiana, Ohio and Nebraska, intended for discount food resale. Contents and pricing depend on the available load.",
    "rug-truckloads": "Manifested rug merchandise supplied by the truckload. Pallet and item counts vary with the individual manifest.",
    "senix-tools": "New Senix tools in original boxes, offered for retail-store and online resale.",
    "target-general-merchandise": "Target general merchandise on six-foot pallets, described as boxed inventory suited to auctions, discount retail and pallet resale.",
    "ashley-furniture": "Ashley furniture offered in truckloads containing approximately 18–22 pallets.",
    "cvs-and-amazon-hba": "CVS and Amazon health and beauty merchandise sold by the pallet or truckload, including 5-, 10-, 24- and 40-pallet configurations. Per-piece pricing and Gaylord size determine the final load total.",
}

VARIABLE = {
    "online-returns-truckload",
    "amazon-cha1-lpn",
    "amazon-mystery-boxes",
    "amazon-fc",
    "build-a-custom-load-florida",
    "clothing-truckloads",
    "cvs-manifested",
    "dollar-general",
    "grocery-truckloads",
    "kohls-manifested-general-merchandise",
    "lowes-truckloads",
    "manifested-amazon-lpn",
    "rug-truckloads",
    "shein-clothing",
    "beverage-load",
    "mail-truck-loads",
}
PER_ITEM = {
    "amazon-lpn-clothing",
    "cvs-and-amazon-hba",
    "shein-clothing",
    "target-fc-clothing",
    "trget-mix-apparel",
    "trget-mix-shoes",
}
PER_PAIR = {"amazon-lpn-shoes", "high-value-shoes"}


def main():
    """Merge inspected supplier records into the local structured catalogue.

    Preserve source references and price units while connecting the new products
    to the website's existing categories."""
    records = json.loads((CACHE / "records.json").read_text(encoding="utf-8"))
    reviews = json.loads((DATA / "smartsource-image-reviews.json").read_text(encoding="utf-8"))
    catalog = json.loads((DATA / "catalog.json").read_text(encoding="utf-8"))
    manifest = json.loads((DATA / "image-manifest.json").read_text(encoding="utf-8"))
    now = datetime.now(timezone.utc).isoformat()
    catalog["products"] = [p for p in catalog["products"] if not p["id"].startswith("ssw-")]
    for product in catalog["products"]:
        product.setdefault("supplier_id", catalog["supplier"]["id"])
    catalog["offers"] = [o for o in catalog["offers"] if not o["product_id"].startswith("ssw-")]
    catalog["sources"] = [s for s in catalog["sources"] if not s["id"].startswith("ssw-")]
    manifest["images"] = [i for i in manifest["images"] if not i["product_id"].startswith("ssw-")]
    inventory_html = (CACHE / "inventory.html").read_text(encoding="utf-8")
    brands = {}
    from html import unescape

    for card in re.findall(
        r'<article class="ssw-inventory-browser__card">(.*?)</article>', inventory_html, re.S
    ):
        slug = re.search(r'href="([^"]+)"', card)[1].rstrip("/").rsplit("/", 1)[-1]
        match = re.search(r'<p class="ssw-inventory-browser__card-brand">(.*?)</p>', card, re.S)
        brands[slug] = unescape(match[1]).strip(" \ufeff") if match else None
    for record in records:
        pid = record["id"]
        slug = pid.removeprefix("ssw-")
        fields = record["fields"]
        source_id = pid + "-source"
        catalog["sources"].append(
            {
                "id": source_id,
                "url": record["canonical_url"],
                "resolved_url": record["canonical_url"],
                "http_status": 200,
                "retrieved_at": now,
                "page_type": "product",
                "title": record["name"],
                "in_sitemap": False,
                "error": None,
            }
        )
        source_text = " ".join(record["source_description"])
        description = SUMMARIES.get(slug)
        if not description:
            program = fields.get("Program", record["name"])
            origin = fields.get("Ships From", "an unspecified origin")
            description = (
                f"{record['name']} is a {program.lower()} inventory program shipping from {origin}."
            )
            if quantity(fields.get("Pallet Count")):
                description += (
                    f" The published configuration contains {fields['Pallet Count']} pallets."
                )
            if quantity(fields.get("Piece per Load")):
                description += f" The supplier reports {fields['Piece per Load']} pieces per load."
            description += " Review the sample gallery and published specifications for this program; actual shipment contents may vary."
        amount = re.search(r"\$([\d,]+(?:\.\d{1,2})?)", record["source_price"])
        amount = round(float(amount[1].replace(",", "")) * 100) if amount else None
        basis = (
            "pair"
            if slug in PER_PAIR
            else (
                "item"
                if slug in PER_ITEM
                else (
                    "pallet"
                    if slug in {"trget-mix-undergarments", "senix-tools"}
                    else "unknown" if slug == "build-a-custom-load-florida" else "truckload"
                )
            )
        )
        kind = "starting_at" if slug in VARIABLE else "listed" if amount else "quote_required"
        if not amount:
            kind = "quote_required"
        oid = pid + "-price"
        catalog["offers"].append(
            {
                "id": oid,
                "product_id": pid,
                "source_id": source_id,
                "amount_minor": amount,
                "currency": "USD",
                "kind": kind,
                "basis": basis,
                "role": "detail",
                "requires_contact": kind != "listed",
                "locator": "Published detail-page headline price; see program pricing notes",
            }
        )
        images = []
        for index, image in enumerate(record["images"], 1):
            iid = f"{pid}-image-{index:02}"
            reviewed = reviews[iid]
            assert reviewed["description"] and reviewed["alt"]
            local = {
                **image,
                **reviewed,
                "id": iid,
                "source_id": source_id,
                "source_alt": None,
                "description_source": "visual_review",
                "visual_review_status": "reviewed",
                "shared_image_ids": [],
                "review_notes": [],
                "is_sample": True,
            }
            images.append(local)
            entry = {
                **local,
                "product_id": pid,
                "local_url": image["url"],
                "source_page_url": record["canonical_url"],
                "original_filename": image["source_url"].rsplit("/", 1)[-1],
            }
            entry.pop("url")
            manifest["images"].append(entry)
        items = quantity(fields.get("Piece per Load"))
        minimum = None
        if slug == "target-fc-clothing":
            minimum = {"min": 15000, "max": 15000, "unit": "item", "approximate": False}
        if slug == "trget-mix-undergarments":
            minimum = {"min": 24, "max": 24, "unit": "pallet", "approximate": False}
        if slug == "senix-tools":
            minimum = {"min": 1, "max": 1, "unit": "pallet", "approximate": False}
        # Ranges and per-Gaylord counts are not exact full-order quantities.
        if basis in {"item", "pair"} and minimum is None:
            minimum = None
        condition = (
            "New" if re.search(r"brand new|new product|not returns", source_text, re.I) else None
        )
        states = []
        state_names = {
            "Georgia": "GA",
            "California": "CA",
            "North Carolina": "NC",
            "South Carolina": "SC",
            "Florida": "FL",
            "Texas": "TX",
            "Alabama": "AL",
            "Kentucky": "KY",
            "Ohio": "OH",
            "Pennsylvania": "PA",
            "Indiana": "IN",
            "Indy": "IN",
            "Missouri": "MO",
            "Minnesota": "MN",
            "Nebraska": "NE",
            "Rhode Island": "RI",
            "Tennessee": "TN",
        }
        for name, abbreviation in state_names.items():
            if name.lower() in fields.get("Ships From", "").lower():
                states.append(abbreviation)
        product = {
            "id": pid,
            "slug": pid,
            "supplier_id": "smartsource",
            "name": record["name"],
            "supplier_product_code": record["source_code"] or str(record["supplier_post_id"]),
            "supplier_code_aliases": [],
            "retailer": brands.get(slug),
            "program": fields.get("Program") or record["name"],
            "pallet_height": fields.get("Pallet Height") or None,
            "availability_label": fields.get("Availability") or "Contact for availability",
            "price_note": description,
            "lot_type": "pallet_lot" if fields.get("Load Type") == "Pallet" else "truckload",
            "category_ids": category_ids(record),
            "description": description,
            "description_type": "original_summary",
            "availability": {
                "status": "unknown",
                "independently_verified": False,
                "source_id": source_id,
            },
            "condition": {"codes": ["new"] if condition else [], "source_text": condition},
            "quantities": {
                "pallets": quantity(fields.get("Pallet Count"), "pallet"),
                "items": items,
                "boxes": (
                    quantity("204", "box")
                    if slug == "amazon-coffinbox"
                    else quantity("1248", "box") if slug == "grocery-mixed-truckloads" else None
                ),
                "minimum_order": minimum,
                "sizes": None,
                "source_pallet_count": fields.get("Pallet Count"),
                "source_piece_count": fields.get("Piece per Load"),
            },
            "estimated_values": {"retail_minor": None, "wholesale_minor": None, "currency": "USD"},
            "shipping": {
                "origin_country": "US",
                "origin_states": states,
                "source_origin": fields.get("Ships From"),
                "lead_time_business_days": None,
                "published_freight_minor": None,
                "freight_currency": "USD",
                "freight_scope": None,
            },
            "export_only": False,
            "excluded_contents": (
                ["food", "clothing"] if slug == "amazon-fc-ft-payne-alabama" else []
            ),
            "images": images,
            "primary_offer_id": oid if kind == "listed" else None,
            "offer_ids": [oid],
            "issue_ids": [],
            "canonical_url": record["canonical_url"],
            "url_aliases": [],
            "detail_source_id": source_id,
            "observed_at": now,
            "specification_observations": [
                {
                    "source_id": source_id,
                    "section": "primary_table",
                    "fields": {**fields, "Headline price": record["source_price"]},
                }
            ],
            "listing_source_ids": [],
        }
        catalog["products"].append(product)
    for category in catalog["categories"]:
        category["product_ids"] = [
            p["id"] for p in catalog["products"] if category["id"] in p["category_ids"]
        ]
    catalog["suppliers"] = [
        catalog["supplier"],
        {
            "id": "smartsource",
            "name": "Smart Source Wholesale",
            "website": "https://smartsourcewholesale.com",
        },
    ]
    catalog["generated_at"] = now
    catalog["coverage"].update(
        unique_product_count=len(catalog["products"]),
        discovered_page_count=len(catalog["sources"]),
        successful_page_count=sum(s["http_status"] == 200 for s in catalog["sources"]),
        failed_page_count=sum(s["http_status"] != 200 for s in catalog["sources"]),
        lot_type_counts=dict(Counter(p["lot_type"] for p in catalog["products"])),
        scope="Original supplier crawl plus all 51 public Smart Source inventory detail pages; supplier-specific source identities are retained.",
    )
    by_hash = {}
    for image in manifest["images"]:
        by_hash.setdefault(image["sha256"], []).append(image["id"])
    for image in manifest["images"]:
        image["shared_image_ids"] = [iid for iid in by_hash[image["sha256"]] if iid != image["id"]]
    by_id = {image["id"]: image for image in manifest["images"]}
    for product in catalog["products"]:
        for image in product["images"]:
            image["shared_image_ids"] = by_id[image["id"]]["shared_image_ids"]
    manifest.update(
        image_count=len(manifest["images"]),
        unique_source_url_count=len({i["source_url"] for i in manifest["images"]}),
        reviewed_image_count=len(manifest["images"]),
        reviewed_at=now,
    )
    (DATA / "catalog.json").write_text(
        json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    (DATA / "image-manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(
        f"Imported {len(records)} Smart Source programs. Combined catalog: {len(catalog['products'])} products."
    )


if __name__ == "__main__":
    main()
