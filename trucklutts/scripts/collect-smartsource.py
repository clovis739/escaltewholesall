"""Cache public Smart Source inventory/detail pages and original gallery files."""

from concurrent.futures import ThreadPoolExecutor
from html import unescape
from pathlib import Path
from urllib.request import Request, urlopen
from urllib.parse import urlparse
import hashlib
import json
import re
import tempfile
import time

CACHE = Path(tempfile.gettempdir()) / "smartsource-audit"
ROOT = Path(__file__).resolve().parents[1]


def text(html):
    """Remove HTML markup and normalize whitespace in readable supplier text.

    The returned wording can be stored without carrying page markup into the catalogue."""
    return re.sub(r"\s+", " ", unescape(re.sub(r"<[^>]*>", " ", html))).strip()


def fetch(url, target):
    """Retrieve the requested supplier resource for local inspection.

    Network retrieval is separate from parsing so downloaded evidence can be reused."""
    if target.exists():
        return target.read_bytes()
    for attempt in range(3):
        try:
            with urlopen(
                Request(url, headers={"User-Agent": "Mozilla/5.0"}), timeout=45
            ) as response:
                data = response.read()
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(data)
            return data
        except Exception:
            if attempt == 2:
                raise
            time.sleep(attempt + 1)


def collect(post):
    """Gather the details and image references for one supplier listing.

    The collected record is later checked and imported into the local catalogue."""
    slug = post["slug"]
    raw = fetch(post["link"], CACHE / "pages" / f"{slug}.html").decode("utf-8")
    main = raw.split("<h1", 1)[1].split("</main>", 1)[0]
    title = text(main.split("</h1>", 1)[0].split(">", 1)[1])
    price = text(re.search(r"<h2[^>]*>(.*?)</h2>", main, re.S)[1])
    lead = main.split("</h2>", 1)[1].split("<table", 1)[0]
    paragraphs = [text(p) for p in re.findall(r"<p\b[^>]*>(.*?)</p>", lead, re.S) if text(p)]
    table = main.split("<table", 1)[1].split("</table>", 1)[0]
    fields = {
        text(k).rstrip(":"): text(v)
        for k, v in re.findall(r"<th[^>]*>(.*?)</th>\s*<td[^>]*>(.*?)</td>", table, re.S)
    }
    gallery = list(
        dict.fromkeys(
            unescape(u) for u in re.findall(r'<a[^>]*class="cboxElement"[^>]*href="([^"]+)"', main)
        )
    )
    if not gallery:
        gallery = list(
            dict.fromkeys(
                unescape(u)
                for u in re.findall(r'<a[^>]*href="([^"]+)"[^>]*class="cboxElement"', main)
            )
        )
    code = text(post["content"]["rendered"])
    images = []
    for index, url in enumerate(gallery, 1):
        ext = Path(urlparse(url).path).suffix.lower()
        if ext not in {".jpg", ".jpeg", ".png", ".webp"}:
            raise ValueError(f"Unexpected image extension {url}")
        local = f"/images/products/ssw-{slug}/ssw-{slug}-{index:02}{ext}"
        data = fetch(url, ROOT / "public" / local.lstrip("/"))
        images.append(
            {
                "source_url": url,
                "url": local,
                "sha256": hashlib.sha256(data).hexdigest(),
                "byte_size": len(data),
                "gallery_order": index,
            }
        )
    return {
        "id": f"ssw-{slug}",
        "supplier_post_id": post["id"],
        "slug": f"ssw-{slug}",
        "name": title,
        "canonical_url": post["link"],
        "source_price": price,
        "fields": fields,
        "source_description": paragraphs,
        "source_code": code,
        "images": images,
    }


def main():
    """Collect the supplier listings needed by the import workflow.

    Store the source information locally so it can be inspected before publication."""
    CACHE.mkdir(exist_ok=True)
    posts = json.loads(
        fetch(
            "https://smartsourcewholesale.com/wp-json/wp/v2/pallet?per_page=100&_embed",
            CACHE / "products.json",
        )
    )
    records = []
    with ThreadPoolExecutor(max_workers=4) as pool:
        for record in pool.map(collect, posts):
            records.append(record)
            print(
                f"{record['id']}: {len(record['images'])} images; {record['source_price']}",
                flush=True,
            )
    (CACHE / "records.json").write_text(
        json.dumps(records, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    print(
        f"Collected {len(records)} records, {sum(len(r['images']) for r in records)} gallery references."
    )


if __name__ == "__main__":
    main()
