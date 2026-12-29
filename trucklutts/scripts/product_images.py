"""Join reviewed local image records to the product catalog by product and URL."""

from pathlib import Path
import json

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data" / "truckloads"


def apply_local_images(catalog):
    """Attach reviewed local photos to their matching catalogue products.

    Reject missing files and unreviewed images before replacing remote URLs, so a
    product cannot silently receive the wrong photograph."""
    manifest = json.loads((DATA / "image-manifest.json").read_text(encoding="utf-8"))
    images = {(record["product_id"], record["source_url"]): record for record in manifest["images"]}
    for product in catalog["products"]:
        local_images = []
        for original in product["images"]:
            source_url = original.get("source_url", original["url"])
            record = images.get((product["id"], source_url))
            if not record:
                raise ValueError(
                    f"Download and review the new image first: {product['id']} {source_url}. Use --remote-images when rebuilding the remote scan before downloading."
                )
            if record["visual_review_status"] != "reviewed":
                raise ValueError(f"Image still requires visual review: {record['id']}")
            if not (ROOT / "public" / record["local_url"].lstrip("/")).is_file():
                raise ValueError(f"Local image file is missing: {record['local_url']}")
            local_images.append(
                {
                    "id": record["id"],
                    "url": record["local_url"],
                    "source_url": source_url,
                    "alt": record["alt"],
                    "description": record["description"],
                    "source_alt": record["source_alt"],
                    "description_source": record["description_source"],
                    "visual_review_status": record["visual_review_status"],
                    "usage_status": record["usage_status"],
                    "visual_role": record["visual_role"],
                    "shared_image_ids": record.get("shared_image_ids", []),
                    "review_notes": record.get("review_notes", []),
                    "gallery_order": record["gallery_order"],
                    "is_sample": True,
                    "source_id": original["source_id"],
                    "width": record["width"],
                    "height": record["height"],
                    "format": record["format"],
                    "byte_size": record["byte_size"],
                    "sha256": record["sha256"],
                }
            )
        product["images"] = local_images
    catalog["usage_rules"] = [
        rule for rule in catalog["usage_rules"] if not rule.startswith("Image URLs beginning")
    ]
    catalog["usage_rules"].append(
        "Image URLs beginning /images/products/ are local public assets. Use only approved_sample images in automatic product galleries; reference_only assets are retained for traceability and need deliberate selection."
    )
    return catalog


if __name__ == "__main__":
    path = DATA / "catalog.json"
    catalog = apply_local_images(json.loads(path.read_text(encoding="utf-8")))
    path.write_text(json.dumps(catalog, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(
        f"Linked {sum(len(p['images']) for p in catalog['products'])} reviewed local images to {len(catalog['products'])} products."
    )
