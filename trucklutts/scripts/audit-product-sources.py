"""Recheck each saved product's live details and complete primary gallery.

Raw supplier HTML stays in the operating system's temporary directory. The
reviewable report records source URLs, gallery membership and specification
changes without changing the published catalog.
"""

from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urlparse
from urllib.request import Request, urlopen
import json
import re
import runpy
import sys
import tempfile
import time

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data/truckloads"
CACHE = Path(tempfile.gettempdir()) / "truckload-gallery-audit"
scanner = runpy.run_path(str(ROOT / "scripts/scan-truckload-source.py"))
builder = runpy.run_path(str(ROOT / "scripts/build-truckload-catalog.py"))


def asset_key(url):
    """Reduce an image URL to a stable comparison key.

    The audit uses this key to compare supplier-gallery links with saved image records."""
    path = urlparse(url).path.replace("/multi/opt/", "/multi/")
    return re.sub(r"-\d+w(?=\.[^.]+$)", "", path)


class GalleryParser(HTMLParser):
    """Collect product-gallery image links from supplier HTML.

    This parser records source references for auditing; it does not change website content."""

    def __init__(self):
        """Prepare empty collections and tracking flags for a new page.

        Each parser instance handles one document, so information from an earlier
        product cannot accidentally carry over into the next one."""
        super().__init__()
        self.images = []
        self.originals = []

    def handle_starttag(self, tag, attributes):
        """Record useful information when an HTML element begins.

        The parser updates its current location and collects relevant image or link
        attributes as the document is read."""
        attrs = dict(attributes)
        if tag == "img":
            src = attrs.get("data-src") or attrs.get("src")
            if src and not src.startswith("data:"):
                self.images.append({"url": src, "source_alt": attrs.get("alt") or None})
        for name in ("data-image-url", "data-dm-image-path"):
            if attrs.get(name):
                self.originals.append(attrs[name])
        href = attrs.get("href", "")
        if tag == "a" and re.search(r"\.(?:jpe?g|png|webp)(?:\?|$)", href, re.I):
            self.originals.append(href)


def inspect(product):
    """Compare one product's saved image references with its source page.

    Return the audit findings so missing gallery images can be reviewed deliberately."""
    url = product["canonical_url"]
    try:
        cached = CACHE / f"{product['id']}.html"
        for attempt in range(3):
            try:
                if "--cached" in sys.argv:
                    raw = cached.read_text(encoding="utf-8")
                    status, resolved = 200, url
                    break
                with urlopen(
                    Request(url, headers={"User-Agent": "Mozilla/5.0", "Accept": "text/html"}),
                    timeout=40,
                ) as response:
                    raw = response.read().decode("utf-8", errors="replace")
                    status, resolved = response.status, response.url
                break
            except Exception:
                if attempt == 2:
                    raise
                time.sleep(attempt + 1)
        if "--cached" not in sys.argv:
            cached.write_text(raw, encoding="utf-8")
        primary = re.split(r"<h1\b", raw, maxsplit=1, flags=re.I)
        if len(primary) != 2:
            raise ValueError("No product heading; inspect manually before updating")
        primary = re.split(
            r"CUSTOMERS ALSO|Secure Your Next Truckload", primary[1], maxsplit=1, flags=re.I
        )[0]
        gallery = GalleryParser()
        gallery.feed(primary)
        images = {asset_key(image["url"]): image for image in gallery.images}
        for original in gallery.originals:
            if asset_key(original) not in images:
                images[asset_key(original)] = {"url": original, "source_alt": None}
        known = {asset_key(image["source_url"]) for image in product["images"]}
        parser = scanner["PageParser"]()
        parser.feed(raw)
        lines = [
            re.sub(r"\s+", " ", line).strip()
            for line in "".join(parser.parts).splitlines()
            if line.strip()
        ]
        specs = builder["specifications"](lines)
        old_specs = product["specification_observations"][0]["fields"]
        changes = {
            key: {"before": old_specs.get(key), "now": specs.get(key)}
            for key in old_specs.keys() | specs.keys()
            if old_specs.get(key) != specs.get(key)
        }
        return {
            "product_id": product["id"],
            "source_url": url,
            "resolved_url": resolved,
            "http_status": status,
            "checked_at": datetime.fromtimestamp(cached.stat().st_mtime, timezone.utc).isoformat(),
            "source_gallery": list(images.values()),
            "source_image_count": len(images),
            "saved_image_count": len(product["images"]),
            "missing_images": [image for key, image in images.items() if key not in known],
            "removed_images": [
                image["source_url"]
                for image in product["images"]
                if asset_key(image["source_url"]) not in images
            ],
            "specification_changes": changes,
            "live_specifications": specs,
        }
    except Exception as exc:
        return {"product_id": product["id"], "source_url": url, "error": str(exc)}


def main():
    """Audit saved product galleries against their public supplier pages.

    Collect the findings into an inspection report without treating an audit as
    a request to replace customer-facing inventory automatically."""
    CACHE.mkdir(exist_ok=True)
    catalog = json.loads((DATA / "catalog.json").read_text(encoding="utf-8"))
    results = []
    with ThreadPoolExecutor(max_workers=4) as pool:
        for result in pool.map(
            inspect,
            [
                product
                for product in catalog["products"]
                if product.get("supplier_id") != "smartsource"
            ],
        ):
            results.append(result)
            print(
                f"{result['product_id']}: {result.get('source_image_count', 'ERROR')} images; {len(result.get('missing_images', []))} missing; {len(result.get('specification_changes', {}))} specification changes",
                flush=True,
            )
    report = {
        "audited_at": datetime.now(timezone.utc).isoformat(),
        "product_count": len(results),
        "successful_pages": sum("error" not in result for result in results),
        "source_image_count": sum(result.get("source_image_count", 0) for result in results),
        "missing_image_count": sum(len(result.get("missing_images", [])) for result in results),
        "products": results,
    }
    (DATA / "source-gallery-audit.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(json.dumps({key: value for key, value in report.items() if key != "products"}, indent=2))
    if report["successful_pages"] != report["product_count"]:
        raise RuntimeError("Some live source pages could not be checked; see the audit report")


if __name__ == "__main__":
    main()
