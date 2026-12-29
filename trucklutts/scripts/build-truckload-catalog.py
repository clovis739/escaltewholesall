"""Normalize a completed source scan into the application's catalog.

Descriptions are original summaries, not copies of the supplier's prose.
Run scan-truckload-source.py first. This step needs no network access.
"""

from collections import Counter, defaultdict
from datetime import datetime, timezone, timedelta
from pathlib import Path
from urllib.parse import urljoin, urlparse
import hashlib
import json
import re
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "data" / "truckloads"
BASE = "https://www.truckloadliquidations.com"
SCAN = Path(tempfile.gettempdir()) / "truckloadliquidations-source-scan" / "scan.json"

# Editorial overrides for newly found pages and corrected redirect destinations.
SUMMARIES = {
    "amazon-mystery-truckload-liquidation": "Amazon mystery-box general merchandise from Florida, packed in 480 boxes across 24 pallets. The seller describes mostly new overstock spanning toys, housewares, tools, electronics, automotive accessories, baby goods and pet supplies. Intended for bin stores and other high-volume resale businesses.",
    "new-bedding-truckload": "New bedding and home textiles shipped from manufacturers' distribution centers in New York. Possible contents include comforters, sheet sets, bedding sets and bed-in-a-bag products. The seller describes goods sealed in their original packaging, with approximately 864 items on 24 pallets.",
    "bed-bath-beyond-truckload": "Bed Bath & Beyond household goods shipped from Indiana, with bedding, linens, bath items, kitchenware and small appliances among the possible contents. Inventory includes open box goods, returns and shelf pulls, intended for discount retailers and other home-goods resellers.",
    "costco-general-merchandise-truckload": "Mixed medium and large Costco goods, with the specification listing Ohio as the shipping origin. Possible contents include toys, electronics, cookware, appliances, furniture, outdoor products and baby supplies. The seller describes mainly overstock, with open box goods also included in the stated condition.",
    "sams-club-truckload": "Sam's Club merchandise shipped from North Carolina, combining returns and shelf-pulled overstock. Possible contents include televisions, housewares, kitchen appliances, furniture, bedding, toys, seasonal products and pet supplies. The assortment focuses on mid-size and large goods for resale.",
    "walmart-general-merchandise-truckload": "Walmart merchandise shipped from Kentucky across home, garden, toys, tools, sporting goods, baby supplies and other consumer categories. The seller describes returns and shelf pulls, with possible larger goods such as furniture, grills and appliances alongside smaller household products.",
    "paper-products-diapers-truckload": "New overstock paper goods and baby-care essentials shipped from North Carolina. Possible contents include diapers, paper towels, facial tissues, toilet paper and napkins in assorted national brands. Sold as full truckloads, with the specification listing 5,000-8,000 items across 24 pallets.",
    "designer-mens-clothing-overstock-pallet": "New designer men's apparel in mixed brands, sizes and styles, with 500 pieces per pallet. Possible contents include shirts, jeans, shorts, polos and activewear. The seller describes overstock with tags and labels, shipping from California, Connecticut or Ohio.",
    "overstock-housewares-pallets": "New household goods supplied with a three-pallet minimum from New York. Possible contents include cookware, knife sets, food storage, baking equipment, bathroom accessories and kitchen utensils. The page gives conflicting shipping charges, which are recorded separately from the merchandise price.",
    "wholesale-bedding-pallets": "A two-pallet lot of new bedding and household textiles shipped from New York. Mixed brands, sizes and styles may include sheets, comforters, blankets, pillows, towels and shower curtains. Merchandise is described as overstock in original packaging.",
    "wholesale-mens-dress-shirts": "New men's dress shirts with tags, individually bagged, in mixed styles and colors. A pallet contains 300 shirts in sizes medium through 2XL, shipping from New Jersey. The displayed per-piece price is struck through and requires a new quotation.",
    "wholesale-mens-jeans-supplier": "New men's jeans with tags, individually bagged, in mixed styles and colors. A pallet contains 360 pairs in waist sizes 30-42 and ships from New Jersey. The page quotes merchandise by the piece and lists freight separately.",
    "wholesale-mens-polo-shirts-bulk": "New men's polo shirts in mixed colors and sizes medium through 2XL. Each pallet contains 500 individually bagged, tagged shirts shipped from New Jersey. The displayed per-piece price is historical and the seller requests contact for updated pricing.",
    "wholesale-mens-suits-overstock-bulk": "New two-piece men's suits in assorted styles and colors, individually bagged on hangers with tags. Each pallet contains 100 suits in sizes 38S-48R, shipped from New Jersey. The displayed per-suit price is historical and requires an updated quotation.",
    "wholesale-new-toys-overstock": "A bulk lot of approximately 400-500 new toys shipped from New York in roughly 20-25 cartons. Possible contents include dolls, remote-control cars, puzzles, games, craft sets and action figures. The page lists conflicting freight charges, retained as a data-quality issue.",
    "wholesale-sheet-sets-bulk": "New sheet sets in mixed styles, prints and brands, with a minimum order of 240 sets from New York. Buyers may select a size mix across twin, full, queen and king. Sets include fitted and flat sheets plus pillowcases, with fewer pillowcases for twin sets.",
    "wholesale-bed-in-bags-supplier": "New eight-piece bedding sets in mixed styles, prints and brands, with a minimum of 120 sets shipped from New York. Sizes include full, queen and king. Each set combines a comforter, shams, bedskirt, sheets and pillowcases.",
}

CATEGORY_NAMES = {
    "general-merchandise": "General merchandise",
    "bin-store": "Bin store inventory",
    "clothing": "Clothing",
    "footwear": "Footwear",
    "electronics": "Electronics and small appliances",
    "tools-hardware": "Tools and hardware",
    "home-improvement": "Home improvement",
    "baby": "Baby gear",
    "toys": "Toys",
    "bedding": "Bedding and textiles",
    "housewares": "Housewares",
    "furniture": "Furniture",
    "grocery": "Grocery",
    "health-beauty": "Health and beauty",
    "sporting-goods": "Sporting goods",
    "paper-diapers": "Paper products and diapers",
    "export": "Export containers",
}
STATES = {
    "ALABAMA": "AL",
    "ARKANSAS": "AR",
    "ARIZONA": "AZ",
    "CALIFORNIA": "CA",
    "CONNECTICUT": "CT",
    "FLORIDA": "FL",
    "GEORGIA": "GA",
    "INDIANA": "IN",
    "KENTUCKY": "KY",
    "MISSISSIPPI": "MS",
    "NEBRASKA": "NE",
    "NEW JERSEY": "NJ",
    "NEW YORK": "NY",
    "NORTH CAROLINA": "NC",
    "OHIO": "OH",
    "OKLAHOMA": "OK",
    "PENNSYLVANIA": "PA",
    "SOUTH CAROLINA": "SC",
    "TENNESSEE": "TN",
    "TEXAS": "TX",
    "WYOMING": "WY",
}
LABEL = re.compile(
    r"(PRODUCT CODE|PRICE(?: PER (?:PALLET|PIECE|SUIT|LOT|SET))?|PALLET COUNT|EST\. ORIG\. RETAIL|EST\. WHOLESALE|PIECE COUNT|CONDITION|SHIPS DIRECT FROM|SHIPS FROM|BOX COUNT|MINIMUM ORDER|SIZES|SHIPPING CHARGE IN USA|40' CONTAINER)\s*:",
    re.I,
)


def clean(text):
    """Collapse repeated whitespace into readable source text.

    This normalizes formatting without adding product facts that were not published."""
    return re.sub(r"\s+", " ", text).strip(" |\ufeff\u200b")


def url(value):
    """Build the absolute supplier address for a saved link or path.

    A consistent base address makes records from different source pages comparable."""
    parsed = urlparse(urljoin(BASE, value))
    return (
        BASE + parsed.path.rstrip("/")
        if parsed.hostname in {"truckloadliquidations.com", "www.truckloadliquidations.com"}
        else None
    )


def key(value):
    """Create a repeatable identifier from the supplied text.

    The catalogue uses stable identifiers to join related records across rebuilds."""
    return "src-" + hashlib.sha256(value.encode()).hexdigest()[:12]


def money(text):
    """Read a published monetary amount and convert it to integer cents.

    Integer amounts avoid rounding differences when prices are used later."""
    match = re.search(r"\$\s*([\d,]+(?:\.\d{1,2})?)", text or "")
    return round(float(match[1].replace(",", "")) * 100) if match else None


def quantity(text, unit="item"):
    """Convert a published quantity into the catalogue's count structure.

    Keep the unit and any lower or upper bounds rather than inventing an exact count."""
    if not text or re.search(r"N/A|FULL\s+53", text, re.I):
        return None
    match = re.search(r"(\d[\d,]*)(?:\s*[-–]\s*(\d[\d,]*))?", text)
    if not match:
        return None
    lower = int(match[1].replace(",", ""))
    upper = int(match[2].replace(",", "")) if match[2] else lower
    if "+" in text or re.search(r"\bOVER\b", text, re.I):
        upper = None
    return {"min": lower, "max": upper, "unit": unit, "approximate": True}


def specifications(lines):
    """Organize the supplier's readable lines into product specifications.

    These extracted details form the starting point for the structured catalogue."""
    text = " ".join(lines)
    start = re.search(r"PRODUCT CODE\s*:", text, re.I)
    if not start:
        return None
    text = text[start.start() :]
    text = re.split(
        r"Truckload Details|Container Load Details|\bDETAILS:", text, maxsplit=1, flags=re.I
    )[0]
    matches = list(LABEL.finditer(text))
    result = {}
    for i, match in enumerate(matches):
        value = text[match.end() : matches[i + 1].start() if i + 1 < len(matches) else len(text)]
        value = re.split(
            r"CALL FOR NEW PRICE|REQUEST CALL BACK|GET A SHIPPING QUOTE|\bCALL\b",
            value,
            maxsplit=1,
            flags=re.I,
        )[0]
        result.setdefault(match[1].upper(), clean(value))
    return result


def categories(slug):
    """Choose the catalogue categories associated with a source product.

    The mapping keeps related listings together in browsing and filtering."""
    cats = []
    rules = [
        ("clothing|mens-|dress-shirts|jeans|polo-|suits", "clothing"),
        ("shoes", "footwear"),
        ("electronic", "electronics"),
        ("tools|harbor-freight", "tools-hardware"),
        ("home-depot|lowes", "home-improvement"),
        ("baby", "baby"),
        ("toys", "toys"),
        ("bedding|sheet-sets|bed-in-bags", "bedding"),
        ("houseware|bed-bath", "housewares"),
        ("furniture|wayfair", "furniture"),
        ("grocery", "grocery"),
        ("cvs-hba", "health-beauty"),
        ("sporting", "sporting-goods"),
        ("paper-products", "paper-diapers"),
        ("export", "export"),
        ("high-piece|bin-store|mystery|dollar-general", "bin-store"),
        (
            "merchandise|medium|case-pack-truckload|blue-wrap|bulk-returns|mystery|bin-store|dollar-general|turbo|export|sams-club",
            "general-merchandise",
        ),
    ]
    for pattern, category in rules:
        if re.search(pattern, slug):
            cats.append(category)
    return cats or ["general-merchandise"]


def main():
    """Build the structured catalogue from inspected supplier information.

    Assemble products, prices, categories and issues while keeping references
    back to the source evidence."""
    sys.stdout.reconfigure(encoding="utf-8")
    existing_path = OUT / "catalog.json"
    if existing_path.exists() and "--original-supplier-only" not in sys.argv:
        existing = json.loads(existing_path.read_text(encoding="utf-8"))
        if any(product.get("supplier_id") == "smartsource" for product in existing["products"]):
            raise RuntimeError(
                "The catalog contains multiple suppliers. This builder only exports Truckload Liquidations. Preserve/refresh Smart Source separately before explicitly using --original-supplier-only; see docs/SMARTSOURCE-IMPORT.md."
            )
    OUT.mkdir(exist_ok=True)
    scan = json.loads(SCAN.read_text(encoding="utf-8"))
    legacy = json.loads((ROOT / "data" / "truckload-specials.json").read_text(encoding="utf-8"))
    old_by_url = {url(p["source_url"]): p for p in legacy["products"]}
    pages = scan["pages"]
    aliases = {p["requested_url"]: p.get("url", p["requested_url"]) for p in pages}
    for old_url, canonical in aliases.items():
        if old_url in old_by_url and canonical not in old_by_url:
            old_by_url[canonical] = old_by_url[old_url]
    primary = {}
    for page in pages:
        if specifications(page.get("lines", [])):
            primary.setdefault(page["url"], page)
    products, offers, issues = [], [], []
    source_map = {p["requested_url"]: key(p["requested_url"]) for p in pages}

    def issue(product, code, message, source_ids=None):
        """Record a catalogue detail that needs attention or clarification.

        The issue stays linked to the affected product and its source references."""
        item = {
            "id": f"issue-{len(issues)+1:04d}",
            "product_id": product["id"] if product else None,
            "code": code,
            "message": message,
            "source_ids": source_ids or ([product["detail_source_id"]] if product else []),
        }
        issues.append(item)
        if product:
            product["issue_ids"].append(item["id"])

    def offer(product, source_id, amount, kind, basis, role, requires_contact, locator):
        """Create a structured price offer for the current product.

        Keep the price basis and source reference so a per-item price is not mistaken
        for the cost of a complete truckload."""
        item = {
            "id": f"offer-{len(offers)+1:04d}",
            "product_id": product["id"],
            "source_id": source_id,
            "amount_minor": amount,
            "currency": "USD",
            "kind": kind,
            "basis": basis,
            "role": role,
            "requires_contact": requires_contact,
            "locator": locator,
        }
        offers.append(item)
        product["offer_ids"].append(item["id"])
        return item["id"]

    for canonical, page in sorted(primary.items()):
        slug = canonical.rsplit("/", 1)[-1]
        old = old_by_url.get(canonical, {})
        specs = specifications(page["lines"])
        source_id = source_map[page["requested_url"]]
        heading = next((clean(h["text"]) for h in page["headings"] if h["level"] == "h1"), slug)
        title = (
            heading.title()
            .replace("Gm ", "General Merchandise ")
            .replace("Perchandise", "Merchandise")
        )
        description = SUMMARIES.get(slug) or old.get("description")
        if not description:
            raise ValueError("An original description must be written for " + canonical)
        lot_type = (
            "export_container"
            if "export-container" in slug
            else (
                "bulk_lot"
                if "wholesale-new-toys" in slug
                else (
                    "pallet_lot"
                    if "PALLET" in heading.upper() and "TRUCKLOAD" not in heading.upper()
                    else "truckload"
                )
            )
        )
        code = re.match(r"[A-Z0-9]+", specs["PRODUCT CODE"])[0]
        origin_text = specs.get("SHIPS DIRECT FROM", specs.get("SHIPS FROM", ""))
        state_text = origin_text.upper()
        for full, abbreviation in sorted(STATES.items(), key=lambda x: -len(x[0])):
            state_text = state_text.replace(full, abbreviation)
        states = list(
            dict.fromkeys(re.findall(r"\b(?:" + "|".join(STATES.values()) + r")\b", state_text))
        )
        full_text = " ".join(line for line in page["lines"] if not line.startswith("&amp;"))
        primary_text = re.split(
            r"CUSTOMERS ALSO|Secure Your Next", full_text, maxsplit=1, flags=re.I
        )[0]
        second_code = list(re.finditer(r"PRODUCT CODE\s*:", primary_text))
        primary_text = (
            primary_text[: second_code[1].start()] if len(second_code) > 1 else primary_text
        )
        shipping = re.search(
            r"(?:shipping time|ship within)\s*(?:is\s*)?(?:typically\s*)?(?:about\s*)?(\d+)(?:\s*[-–]\s*(\d+))?\s*business days",
            primary_text,
            re.I,
        )
        retailer = next(
            (
                name
                for fragment, name in [
                    ("amazon", "Amazon"),
                    ("target", "Target"),
                    ("home-depot", "Home Depot"),
                    ("lowes", "Lowe's"),
                    ("walmart", "Walmart"),
                    ("costco", "Costco"),
                    ("sams-club", "Sam's Club"),
                    ("wayfair", "Wayfair"),
                    ("kohls", "Kohl's"),
                    ("bed-bath", "Bed Bath & Beyond"),
                    ("dollar-general", "Dollar General"),
                    ("harbor-freight", "Harbor Freight"),
                ]
                if fragment in slug
            ),
            None,
        )
        condition = specs.get("CONDITION", "")
        condition_codes = [
            tag
            for pattern, tag in [
                ("BRAND NEW|NEW OVERSTOCK", "new"),
                ("OVERSTOCK", "overstock"),
                ("OPEN BOX", "open_box"),
                ("RETURNS", "customer_returns"),
                ("SHELF PULL", "shelf_pulls"),
            ]
            if re.search(pattern, condition, re.I)
        ]
        min_raw = specs.get("MINIMUM ORDER")
        min_unit = (
            "pallet"
            if min_raw and re.match(r"\d+ PALLETS", min_raw)
            else (
                "lot"
                if min_raw and "LOT" in min_raw
                else "set" if min_raw and "SETS" in min_raw else "item"
            )
        )
        min_order = quantity(min_raw, min_unit)
        if min_order:
            min_order["approximate"] = False
        pallet_qty = quantity(
            specs.get("PALLET COUNT"),
            "pallet_space" if "SPACES" in specs.get("PALLET COUNT", "") else "pallet",
        )
        if not pallet_qty and min_raw and "2 PALLETS" in min_raw:
            pallet_qty = {"min": 2, "max": 2, "unit": "pallet", "approximate": False}
        if not pallet_qty and lot_type == "pallet_lot" and min_unit == "pallet":
            pallet_qty = min_order.copy()
        item_qty = quantity(specs.get("PIECE COUNT"))
        if not item_qty and min_order and min_unit in {"item", "set"}:
            item_qty = min_order.copy()
        excluded = []
        if slug == "target-mediums-truckload":
            excluded = ["clothing", "small items"]
        if slug == "home-depot-general-merchandise-truckload":
            excluded = ["bathtubs", "toilets", "tools", "paint", "lumber", "building materials"]
        if slug in {"home-depot-tools-hardware-truckload", "home-depot-turbo-truckload"}:
            excluded = (
                ["paint", "lumber", "building materials"]
                if "tools-hardware" in slug
                else ["building materials"]
            )
        images = list(
            {
                im["url"]: {
                    "url": im["url"],
                    "alt": clean(im["alt"]),
                    "is_sample": True,
                    "source_id": source_id,
                }
                for im in page.get("images", [])
                if im.get("in_primary_gallery")
            }.values()
        )
        product = {
            "id": old.get("id", slug),
            "slug": slug,
            "name": title,
            "supplier_product_code": code,
            "supplier_code_aliases": [],
            "retailer": retailer,
            "lot_type": lot_type,
            "category_ids": categories(slug),
            "description": description,
            "description_type": "original_summary",
            "availability": {
                "status": "reported_in_stock" if "IN STOCK" in specs["PRODUCT CODE"] else "unknown",
                "independently_verified": False,
                "source_id": source_id,
            },
            "condition": {"codes": condition_codes, "source_text": condition or None},
            "quantities": {
                "pallets": pallet_qty,
                "items": item_qty,
                "boxes": quantity(specs.get("BOX COUNT"), "box"),
                "minimum_order": min_order,
                "sizes": specs.get("SIZES"),
                "source_pallet_count": specs.get("PALLET COUNT"),
                "source_piece_count": specs.get("PIECE COUNT"),
            },
            "estimated_values": {
                "retail_minor": money(specs.get("EST. ORIG. RETAIL")),
                "wholesale_minor": money(specs.get("EST. WHOLESALE")),
                "currency": "USD",
            },
            "shipping": {
                "origin_country": "US",
                "origin_states": states,
                "source_origin": origin_text or None,
                "lead_time_business_days": (
                    {
                        "min": int(shipping[1]),
                        "max": int(shipping[2] or shipping[1]),
                        "starts_after": "payment",
                    }
                    if shipping
                    else None
                ),
                "published_freight_minor": money(specs.get("SHIPPING CHARGE IN USA")),
                "freight_currency": "USD",
                "freight_scope": (
                    "USA, as stated by supplier" if "SHIPPING CHARGE IN USA" in specs else None
                ),
            },
            "export_only": lot_type == "export_container",
            "excluded_contents": excluded,
            "images": images,
            "primary_offer_id": None,
            "offer_ids": [],
            "issue_ids": [],
            "canonical_url": canonical,
            "url_aliases": sorted(
                k for k, v in aliases.items() if v == canonical and k != canonical
            ),
            "detail_source_id": source_id,
            "observed_at": page["retrieved_at"],
            "specification_observations": [
                {"source_id": source_id, "section": "primary_table", "fields": specs}
            ],
        }
        price_label = next((label for label in specs if label.startswith("PRICE")), "PRICE")
        price_text = specs.get(price_label, "")
        basis = {
            "PRICE PER PIECE": "item",
            "PRICE PER SUIT": "suit",
            "PRICE PER SET": "set",
            "PRICE PER PALLET": "pallet",
            "PRICE PER LOT": "lot",
        }.get(price_label, "container" if lot_type == "export_container" else "truckload")
        amount = money(price_text)
        kind = (
            "historical"
            if "[struck]" in price_text
            else "listed" if amount is not None else "quote_required"
        )
        offer_id = offer(
            product,
            source_id,
            amount,
            kind,
            basis,
            "detail",
            "CALL" in full_text.upper(),
            price_label,
        )
        if kind == "listed":
            product["primary_offer_id"] = offer_id
        if len(second_code) > 1:
            code_line_indexes = [
                i for i, line in enumerate(page["lines"]) if "PRODUCT CODE" in line
            ]
            for alternate_index in code_line_indexes[1:]:
                other = specifications(page["lines"][alternate_index:])
                product["specification_observations"].append(
                    {"source_id": source_id, "section": "alternate_table", "fields": other}
                )
                alternate_price = other.get("PRICE", "")
                if money(alternate_price) is not None:
                    offer(
                        product,
                        source_id,
                        money(alternate_price),
                        "historical" if "[struck]" in alternate_price else "listed",
                        basis,
                        "alternate_detail",
                        True,
                        "alternate specification PRICE",
                    )
            all_codes = re.findall(r"PRODUCT CODE\s*:\s*([A-Z0-9]+)", full_text)
            product["supplier_code_aliases"] = list(
                dict.fromkeys(c for c in all_codes if c != code)
            )
            issue(
                product,
                "duplicate_detail_sections",
                "This page repeats the lot with another supplier code and conflicting specifications; the first specification table is primary.",
            )
        # Keep prior manually reviewed discrepancies that remain applicable.
        for note in old.get("data_notes", []):
            if any(
                fragment in note
                for fragment in [
                    "could not be retrieved",
                    "older indexed",
                    "struck-through historical",
                    "same linked URL",
                    "source reuses",
                    "source also uses",
                    "The source also uses",
                    "No numeric piece",
                ]
            ):
                continue
            issue(product, "source_discrepancy", note)
        if code == "NEWBEDTK":
            issue(
                product,
                "recovered_detail",
                "Previously unavailable detail page is now verified: 864 items, 24 pallets, $16,900 listed merchandise price.",
            )
        if slug == "overstock-housewares-pallets":
            issue(
                product,
                "freight_conflict",
                "Specification gives $700 USA freight; narrative gives $600 for all three pallets. Confirm before use.",
            )
        if slug == "wholesale-new-toys-overstock":
            issue(
                product,
                "freight_conflict",
                "Specification gives $450 USA freight; narrative gives $250. Confirm before use.",
            )
        products.append(product)

    by_url = {p["canonical_url"]: p for p in products}
    by_id = {p["id"]: p for p in products}
    # Capture only links in main listing pages; product recommendations are not offers.
    category_sources = defaultdict(set)
    listing_seen = set()
    for page in pages:
        if page.get("url") in by_url:
            continue
        source_id = source_map[page["requested_url"]]
        for index, link in enumerate(page.get("links", [])):
            linked = url(link["href"])
            product = by_url.get(aliases.get(linked, linked))
            if not product:
                continue
            anchor = clean(link["text"])
            if not re.search(
                r"VIEW|CLICK|TRUCK|PALLET|LOT|SHIRT|JEANS|SUITS|BEDDING|SHEET", anchor, re.I
            ):
                continue
            # Inline editorial links are not individual listing offers.
            context = link.get("context", "")
            if re.search(r"VIEW|CLICK", anchor, re.I):
                # Price/contact links and image anchors can sit between the card
                # text and its details button. Recover that same card's context.
                prior = index - 1
                while prior >= 0:
                    previous = page["links"][prior]
                    previous_text = clean(previous["text"])
                    if previous_text and not re.search(
                        r"CALL FOR.*PRICE|CALL FOR NEW|REQUEST CALL|SHIPPING QUOTE",
                        previous_text,
                        re.I,
                    ):
                        break
                    context = previous.get("context", "") + "\n" + context
                    prior -= 1
            else:
                # Some cards link their title before the specification/price.
                # The context before the following anchor belongs to this card.
                following = []
                for next_link in page["links"][index + 1 :]:
                    following.append(next_link.get("context", ""))
                    if clean(next_link["text"]):
                        break
                context = "\n".join(following)
            if len(clean(context)) > 1400:
                continue
            category_sources[product["id"]].add(source_id)
            block = context + "\n" + anchor
            prices = list(re.finditer(r"\$\s*[\d,]+(?:\.\d{1,2})?", block))
            if not prices and not re.search(r"CALL FOR (?:NEW )?PRICE", block, re.I):
                continue
            last = prices[-1] if prices else None
            amount = money(last[0]) if last else None
            prefix = block[max(0, last.start() - 25) : last.start()] if last else ""
            kind = (
                "historical"
                if re.search(r"WAS\s*:\s*$|\[struck\]", prefix, re.I)
                else (
                    "starting_at"
                    if re.search(r"STARTS? (?:AT)?\s*:?\s*$", prefix, re.I)
                    else "listed" if last else "quote_required"
                )
            )
            identity = (source_id, product["id"], amount, kind)
            if identity in listing_seen:
                continue
            listing_seen.add(identity)
            basis = (
                "container"
                if product["lot_type"] == "export_container"
                else "truckload" if product["lot_type"] == "truckload" else "unknown"
            )
            offer(
                product,
                source_id,
                amount,
                kind,
                basis,
                "listing",
                "CALL FOR" in block.upper(),
                f"product link {index + 1}",
            )

    code_groups = defaultdict(list)
    for product in products:
        product["listing_source_ids"] = sorted(category_sources[product["id"]])
        code_groups[product["supplier_product_code"]].append(product)
    for code, group in code_groups.items():
        if len(group) > 1:
            for product in group:
                issue(
                    product,
                    "supplier_code_collision",
                    f"Supplier code {code} is reused by {len(group)} distinct product URLs. Use the local id as the unique key.",
                )
    for product in products:
        linked_offers = [
            o
            for o in offers
            if o["product_id"] == product["id"]
            and o["kind"] == "listed"
            and o["basis"] in {"truckload", "container"}
        ]
        if len({o["amount_minor"] for o in linked_offers}) > 1:
            issue(
                product,
                "price_conflict",
                "Live listing pages and the detail page publish different merchandise prices. No lowest-price or latest-price assumption has been made.",
                sorted({o["source_id"] for o in linked_offers}),
            )

    sources = []
    for page in pages:
        is_product = page.get("url") in by_url
        heading = next(
            (clean(h["text"]) for h in page.get("headings", []) if h["level"] == "h1"), None
        )
        sources.append(
            {
                "id": source_map[page["requested_url"]],
                "url": page["requested_url"],
                "resolved_url": page.get("url"),
                "http_status": page.get("status"),
                "retrieved_at": page["retrieved_at"],
                "page_type": (
                    "product"
                    if is_product
                    else (
                        "listing"
                        if any(
                            p["id"] in category_sources
                            and source_map[page["requested_url"]] in category_sources[p["id"]]
                            for p in products
                        )
                        else "other"
                    )
                ),
                "title": heading,
                "in_sitemap": page["requested_url"] in scan["sitemap_urls"],
                "error": page.get("error"),
            }
        )
    for empty in ["pet-products-truckloads", "toys-pallets", "store"]:
        issue(
            None,
            "no_published_product_details",
            f"The public HTML at /{empty} contains no product specification table; no lot was invented from the page name.",
            [source_map[BASE + "/" + empty]],
        )
    cats = [
        {
            "id": cat,
            "name": name,
            "product_ids": sorted(p["id"] for p in products if cat in p["category_ids"]),
        }
        for cat, name in CATEGORY_NAMES.items()
    ]
    catalog = {
        "$schema": "./catalog.schema.json",
        "schema_version": "1.0.0",
        "supplier": {
            "id": "truckload-liquidations",
            "name": "Truckload Liquidations",
            "website": BASE,
        },
        "collected_on": max(
            datetime.fromisoformat(p["retrieved_at"])
            .astimezone(timezone(timedelta(hours=1)))
            .date()
            .isoformat()
            for p in pages
        ),
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "coverage": {
            "sitemap_url": BASE + "/sitemap.xml",
            "sitemap_page_count": len(scan["sitemap_urls"]),
            "discovered_page_count": len(pages),
            "successful_page_count": sum(p.get("status") == 200 for p in pages),
            "failed_page_count": sum("error" in p for p in pages),
            "unique_product_count": len(products),
            "lot_type_counts": dict(Counter(p["lot_type"] for p in products)),
            "scope": "Every product specification page found in the public sitemap and recursively linked same-site HTML pages. Includes truckloads, export containers, pallet lots and bulk lots. Does not infer inventory from empty pages or external embedded services.",
        },
        "usage_rules": [
            "Use product.id for identity; supplier codes are not unique.",
            "All monetary amounts are integer USD cents. Always display the offer basis (truckload, container, pallet, item, suit, set or lot).",
            "primary_offer_id selects the unstruck detail-page price, not a verified transaction price. A null primary_offer_id means request a quote.",
            "Never show historical or starting-at prices as a fixed current selling price. Freight and estimated retail values are separate from merchandise offers.",
            "Product detail tables supply primary specifications; conflicting source observations are retained as issues and separate offers.",
            "Availability is supplier-reported. Possible contents are described in original summaries; sample images do not guarantee actual contents.",
            "Null means unknown or unpublished, never zero. Quantity max=null means no published upper bound.",
        ],
        "products": products,
        "categories": cats,
        "offers": offers,
        "sources": sources,
        "issues": issues,
    }
    if (OUT / "image-manifest.json").exists() and "--remote-images" not in sys.argv:
        from product_images import apply_local_images

        catalog = apply_local_images(catalog)
    (OUT / "catalog.json").write_text(
        json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(
        json.dumps(
            {
                "products": len(products),
                "offers": len(offers),
                "sources": len(sources),
                "issues": len(issues),
                "lot_types": catalog["coverage"]["lot_type_counts"],
            },
            indent=2,
        )
    )


if __name__ == "__main__":
    main()
