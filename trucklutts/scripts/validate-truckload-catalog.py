"""Validate the local JSON Schema and catalog relationships without dependencies."""

from collections import Counter
from pathlib import Path
import json
import re
import hashlib

ROOT = Path(__file__).resolve().parents[1] / "data" / "truckloads"
catalog = json.loads((ROOT / "catalog.json").read_text(encoding="utf-8"))
schema = json.loads((ROOT / "catalog.schema.json").read_text(encoding="utf-8"))


def validate(value, rule, path="catalog"):
    """Check a catalogue value against the relevant JSON Schema rule.

    Nested objects and lists are checked recursively, and any failure includes
    the field path so the underlying record can be corrected."""
    if "$ref" in rule:
        return validate(value, schema["$defs"][rule["$ref"].rsplit("/", 1)[-1]], path)
    if "anyOf" in rule:
        for option in rule["anyOf"]:
            try:
                validate(value, option, path)
                return
            except AssertionError:
                pass
        raise AssertionError(f"{path}: does not match any permitted type")
    if "const" in rule:
        assert value == rule["const"], f"{path}: incorrect constant"
    if "enum" in rule:
        assert value in rule["enum"], f"{path}: invalid enum {value!r}"
    kind = rule.get("type")
    checks = {
        "object": isinstance(value, dict),
        "array": isinstance(value, list),
        "string": isinstance(value, str),
        "integer": isinstance(value, int) and not isinstance(value, bool),
        "boolean": isinstance(value, bool),
        "null": value is None,
    }
    if kind:
        assert checks[kind], f"{path}: expected {kind}"
    if kind == "object":
        properties = rule.get("properties", {})
        assert set(rule.get("required", [])).issubset(value), f"{path}: missing fields"
        for name, child in value.items():
            child_rule = properties.get(name, rule.get("additionalProperties", {}))
            assert child_rule is not False, f"{path}.{name}: unexpected field"
            if isinstance(child_rule, dict):
                validate(child, child_rule, f"{path}.{name}")
    if kind == "array":
        for index, child in enumerate(value):
            validate(child, rule.get("items", {}), f"{path}[{index}]")
    if kind == "integer" and "minimum" in rule:
        assert value >= rule["minimum"], f"{path}: below minimum"
    if kind == "string":
        assert len(value) >= rule.get("minLength", 0), f"{path}: string too short"
        if "pattern" in rule:
            assert re.search(rule["pattern"], value), f"{path}: pattern mismatch"


validate(catalog, schema)
for collection in ["products", "offers", "sources", "issues", "categories"]:
    ids = [item["id"] for item in catalog[collection]]
    assert len(ids) == len(set(ids)), f"Duplicate {collection} ids"
products = {p["id"]: p for p in catalog["products"]}
offers = {o["id"]: o for o in catalog["offers"]}
sources = {s["id"] for s in catalog["sources"]}
issues = {i["id"]: i for i in catalog["issues"]}
categories = {c["id"]: c for c in catalog["categories"]}
manifest_path = ROOT / "image-manifest.json"
manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else None
manifest_images = {image["id"]: image for image in manifest["images"]} if manifest else {}
checked_images = set()
assert len({p["canonical_url"] for p in products.values()}) == len(products)
for product in products.values():
    assert product["detail_source_id"] in sources
    assert product["shipping"]["origin_states"] or product["shipping"]["source_origin"], product[
        "id"
    ]
    assert product["availability"]["source_id"] in sources
    assert product["offer_ids"]
    assert set(product["listing_source_ids"]) <= sources
    for image in product["images"]:
        assert image["source_id"] in sources
        assert image["id"] not in checked_images
        checked_images.add(image["id"])
        assert image["url"].startswith(f"/images/products/{product['id']}/")
        image_file = ROOT.parents[1] / "public" / image["url"].lstrip("/")
        assert image_file.is_file(), f"Missing image file: {image_file}"
        content = image_file.read_bytes()
        assert len(content) == image["byte_size"]
        assert hashlib.sha256(content).hexdigest() == image["sha256"]
        entry = manifest_images[image["id"]]
        assert entry["product_id"] == product["id"]
        assert entry["local_url"] == image["url"] and entry["source_url"] == image["source_url"]
        assert entry["alt"] == image["alt"] and entry["description"] == image["description"]
        assert (
            image["visual_review_status"] == "reviewed"
            and image["description_source"] == "visual_review"
        )
    for observation in product["specification_observations"]:
        assert observation["source_id"] in sources
    for category_id in product["category_ids"]:
        assert product["id"] in categories[category_id]["product_ids"]
    for offer_id in product["offer_ids"]:
        assert offers[offer_id]["product_id"] == product["id"]
    for issue_id in product["issue_ids"]:
        assert issues[issue_id]["product_id"] == product["id"]
    for quantity in product["quantities"].values():
        if isinstance(quantity, dict):
            assert quantity["max"] is None or quantity["min"] <= quantity["max"]
    if product["primary_offer_id"]:
        primary = offers[product["primary_offer_id"]]
        assert primary["id"] in product["offer_ids"]
        assert primary["kind"] == "listed" and primary["role"] == "detail"
        assert primary["amount_minor"] is not None and primary["basis"] != "unknown"
for offer in offers.values():
    assert offer["product_id"] in products and offer["source_id"] in sources
    assert offer["id"] in products[offer["product_id"]]["offer_ids"]
    assert (offer["amount_minor"] is None) == (offer["kind"] == "quote_required")
for issue in issues.values():
    assert set(issue["source_ids"]) <= sources
    assert issue["product_id"] is None or issue["product_id"] in products
for category in categories.values():
    for product_id in category["product_ids"]:
        assert category["id"] in products[product_id]["category_ids"]
assert catalog["coverage"]["unique_product_count"] == len(products)
assert catalog["coverage"]["discovered_page_count"] == len(sources)
assert catalog["coverage"]["lot_type_counts"] == dict(
    Counter(p["lot_type"] for p in products.values())
)
assert catalog["coverage"]["successful_page_count"] + catalog["coverage"][
    "failed_page_count"
] == len(sources)
if manifest:
    assert manifest["image_count"] == len(checked_images) == len(manifest_images)
    assert checked_images == set(manifest_images)
print(
    f"Validated schema and relationships: {len(products)} products, {len(offers)} offers, {len(sources)} sources."
)
print(
    f"Validated {len(checked_images)} local image files, hashes, descriptions and product associations."
)
