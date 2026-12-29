"""Download original gallery assets and maintain their product associations."""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import Request, urlopen
import hashlib
import json
import re
import sys
import tempfile

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data" / "truckloads"
PUBLIC = ROOT / "public"
CACHE = Path(tempfile.gettempdir()) / "truckload-product-image-downloads"


def download(task):
    """Download one product image and record the result of the task.

    The surrounding workflow combines these results into the local image inventory."""
    source_url = task["source_url"]
    cached = CACHE / hashlib.sha256(source_url.encode()).hexdigest()
    try:
        if cached.exists():
            content = cached.read_bytes()
        else:
            request = Request(
                source_url, headers={"User-Agent": "Mozilla/5.0", "Accept": "image/*"}
            )
            with urlopen(request, timeout=45) as response:
                if not response.headers.get("Content-Type", "").startswith("image/"):
                    raise ValueError("Source returned a non-image content type")
                content = response.read()
            cached.write_bytes(content)
        if not content:
            raise ValueError("Empty image response")
        return {
            "source_url": source_url,
            "cache_path": str(cached),
            "byte_size": len(content),
            "sha256": hashlib.sha256(content).hexdigest(),
        }
    except Exception as exc:
        return {"source_url": source_url, "error": str(exc)}


def main():
    """Download the catalogue's referenced image files and summarize the results.

    The saved manifest lets later steps match every file back to its source product."""
    sys.stdout.reconfigure(encoding="utf-8")
    CACHE.mkdir(exist_ok=True)
    catalog = json.loads((DATA / "catalog.json").read_text(encoding="utf-8"))
    old_file = DATA / "image-manifest.json"
    old = json.loads(old_file.read_text(encoding="utf-8")) if old_file.exists() else {"images": []}
    old_images = {(i["product_id"], i["source_url"]): i for i in old["images"]}
    unique_urls = sorted(
        {
            image.get("source_url", image["url"])
            for p in catalog["products"]
            for image in p["images"]
        }
    )
    print(f"Downloading {len(unique_urls)} unique source URLs", flush=True)
    results = {}
    with ThreadPoolExecutor(max_workers=4) as pool:
        for index, result in enumerate(
            pool.map(download, [{"source_url": u} for u in unique_urls]), 1
        ):
            results[result["source_url"]] = result
            if index % 30 == 0:
                print(f"Read {index}/{len(unique_urls)} source images", flush=True)
    failures = [result for result in results.values() if "error" in result]
    if failures:
        print(json.dumps(failures, indent=2))
        raise RuntimeError(
            "Image download failures; catalog was not modified. Re-run to retry missing files."
        )
    images = []
    for product in catalog["products"]:
        assert re.fullmatch(r"[a-z0-9-]+", product["id"])
        for index, image in enumerate(product["images"], 1):
            source_url = image.get("source_url", image["url"])
            extension = Path(urlparse(source_url).path).suffix.lower()
            if extension not in {".jpg", ".jpeg", ".png", ".webp", ".gif", ".avif"}:
                raise ValueError(f"Unknown image extension: {source_url}")
            local_url = f"/images/products/{product['id']}/{product['id']}-{index:02}{extension}"
            destination = PUBLIC / local_url.lstrip("/")
            destination.parent.mkdir(parents=True, exist_ok=True)
            result = results[source_url]
            content = Path(result["cache_path"]).read_bytes()
            if (
                not destination.exists()
                or hashlib.sha256(destination.read_bytes()).hexdigest() != result["sha256"]
            ):
                destination.write_bytes(content)
            existing = old_images.get((product["id"], source_url), {})
            source_alt = image.get("source_alt", image.get("alt", ""))
            record = {
                "id": f"{product['id']}-image-{index:02}",
                "product_id": product["id"],
                "gallery_order": index,
                "local_url": local_url,
                "source_url": source_url,
                "source_page_url": product["canonical_url"],
                "source_id": image["source_id"],
                "original_filename": Path(urlparse(source_url).path).name,
                "source_alt": source_alt or None,
                "alt": existing.get("alt", f"{product['name']}, sample gallery image {index}"),
                "description": existing.get(
                    "description",
                    f"Sample gallery image {index} associated with {product['name']} on the supplier's product page.",
                ),
                "description_source": existing.get("description_source", "product_page_context"),
                "visual_review_status": existing.get("visual_review_status", "pending"),
                "is_sample": True,
                "byte_size": result["byte_size"],
                "sha256": result["sha256"],
            }
            for field in [
                "width",
                "height",
                "format",
                "review_notes",
                "review_number",
                "usage_status",
                "visual_role",
                "shared_image_ids",
            ]:
                if field in existing:
                    record[field] = existing[field]
            images.append(record)
    manifest = {
        "schema_version": "1.0.0",
        "downloaded_at": datetime.now(timezone.utc).isoformat(),
        "image_count": len(images),
        "unique_source_url_count": len(unique_urls),
        "notes": [
            "Local URLs are served from public/ using the deployed site's domain.",
            "Gallery order and product association follow each supplier product page.",
            "Source captions are preserved separately from visual-review descriptions.",
            "Images remain sample photos; shared or visually unrelated assets are marked during review.",
        ],
        "reviewed_at": old.get("reviewed_at"),
        "reviewed_image_count": sum(
            image["visual_review_status"] == "reviewed" for image in images
        ),
        "images": images,
    }
    (DATA / "image-manifest.json").write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"Saved {len(images)} product image files and image-manifest.json", flush=True)


if __name__ == "__main__":
    main()
