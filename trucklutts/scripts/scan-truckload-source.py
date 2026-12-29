"""Read the supplier sitemap and public pages into a temporary inspection cache.

No third-party packages required. The cache is outside the repository and is not
the application catalog. Run from any directory with Python 3.10 or newer.
"""

from concurrent.futures import ThreadPoolExecutor
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlparse, urlunparse
from urllib.request import Request, urlopen
from datetime import datetime, timezone
import hashlib
import json
import re
import sys
import tempfile
import xml.etree.ElementTree as ET

BASE = "https://www.truckloadliquidations.com"
CACHE = Path(tempfile.gettempdir()) / "truckloadliquidations-source-scan"
BLOCKS = {"p", "div", "h1", "h2", "h3", "h4", "li", "br", "tr", "td", "section"}


def normalize_url(url):
    """Convert a supplier link to a consistent absolute page address.

    Ignore unrelated hosts and file downloads so the scan stays focused on the
    supplier's product pages."""
    parsed = urlparse(urljoin(BASE, url))
    if parsed.hostname not in {"www.truckloadliquidations.com", "truckloadliquidations.com"}:
        return None
    path = parsed.path.rstrip("/")
    if "." in path.rsplit("/", 1)[-1]:
        return None
    return urlunparse(("https", "www.truckloadliquidations.com", path, "", "", ""))


class PageParser(HTMLParser):
    """Collect readable text, headings, links and images from a supplier page.

    Script and style content is skipped so the resulting record describes the page
    a visitor can actually read."""

    def __init__(self):
        """Prepare empty collections and tracking flags for a new page.

        Each parser instance handles one document, so information from an earlier
        product cannot accidentally carry over into the next one."""
        super().__init__(convert_charrefs=True)
        self.parts = []
        self.links = []
        self.images = []
        self.skip = 0
        self.anchor = None
        self.heading = None
        self.headings = []
        self.link_boundary = 0
        self.product_heading_seen = False
        self.product_code_seen = False
        self.related_products_seen = False

    def handle_starttag(self, tag, attrs):
        """Record useful information when an HTML element begins.

        The parser updates its current location and collects relevant image or link
        attributes as the document is read."""
        attrs = dict(attrs)
        if tag in {"script", "style", "noscript", "svg"}:
            self.skip += 1
        if self.skip:
            return
        if tag in BLOCKS:
            self.parts.append("\n")
        if tag == "a":
            self.anchor = {
                "href": attrs.get("href", ""),
                "text": "",
                "offset": len(self.parts),
                "context": "".join(self.parts[self.link_boundary :])[-4000:],
            }
        if tag in {"h1", "h2", "h3", "h4"}:
            self.heading = {"level": tag, "text": ""}
        if tag == "img":
            src = attrs.get("data-src") or attrs.get("src")
            if src and not src.startswith("data:"):
                self.images.append(
                    {
                        "url": urljoin(BASE, src),
                        "alt": attrs.get("alt", ""),
                        "in_primary_gallery": self.product_heading_seen
                        and not self.related_products_seen,
                    }
                )
        if tag in {"s", "del", "strike"}:
            self.parts.append(" [struck] ")

    def handle_endtag(self, tag):
        """Finish a link or heading and restore the surrounding parser state.

        Text boundaries are recorded so separate page elements do not merge into
        one unreadable description."""
        if tag in {"script", "style", "noscript", "svg"}:
            self.skip = max(0, self.skip - 1)
            return
        if self.skip:
            return
        if tag == "a" and self.anchor:
            self.links.append(self.anchor)
            self.anchor = None
            self.link_boundary = len(self.parts)
        if tag in {"h1", "h2", "h3", "h4"} and self.heading:
            self.headings.append(self.heading)
            self.heading = None
            if tag == "h1":
                self.product_heading_seen = True
        if tag in BLOCKS:
            self.parts.append("\n")
        if tag in {"s", "del", "strike"}:
            self.parts.append(" [/struck] ")

    def handle_data(self, data):
        """Collect visible text inside the current page element.

        Text in skipped script or style regions does not become catalogue copy."""
        if self.skip:
            return
        self.parts.append(data)
        if "PRODUCT CODE" in data.upper():
            self.product_code_seen = True
        if re.search(r"CUSTOMERS ALSO|Secure Your Next Truckload", data, re.I):
            self.related_products_seen = True
        if self.anchor:
            self.anchor["text"] += data
        if self.heading:
            self.heading["text"] += data


def fetch(url):
    """Retrieve the requested supplier resource for local inspection.

    Network retrieval is separate from parsing so downloaded evidence can be reused."""
    key = hashlib.sha256(url.encode()).hexdigest()
    cache_file = CACHE / (key + ".json")
    if cache_file.exists() and "--refresh" not in sys.argv:
        cached = json.loads(cache_file.read_text(encoding="utf-8"))
        if cached.get("parser_version") == 3:
            return cached
    result = {
        "requested_url": url,
        "retrieved_at": datetime.now(timezone.utc).isoformat(),
        "parser_version": 3,
    }
    try:
        request = Request(
            url, headers={"User-Agent": "Mozilla/5.0", "Accept": "text/html,application/xml"}
        )
        with urlopen(request, timeout=30) as response:
            raw = response.read().decode("utf-8", errors="replace")
            result.update(url=normalize_url(response.url) or response.url, status=response.status)
        parser = PageParser()
        parser.feed(raw)
        result.update(
            lines=[
                re.sub(r"\s+", " ", line).strip(" \ufeff\u200b")
                for line in "".join(parser.parts).splitlines()
                if line.strip(" \t\ufeff\u200b")
            ],
            links=parser.links,
            images=parser.images,
            headings=parser.headings,
        )
    except Exception as exc:
        result.update(status=getattr(exc, "code", None), error=str(exc))
    cache_file.write_text(json.dumps(result, ensure_ascii=False), encoding="utf-8")
    return result


def main():
    """Scan the supplier sitemap and collect public page information.

    The inspection cache is separate from the application catalogue, allowing
    source data to be reviewed before changing the website."""
    sys.stdout.reconfigure(encoding="utf-8")
    CACHE.mkdir(exist_ok=True)
    request = Request(BASE + "/sitemap.xml", headers={"User-Agent": "Mozilla/5.0"})
    with urlopen(request, timeout=30) as response:
        root = ET.fromstring(response.read())
    sitemap_urls = sorted(
        {
            normalize_url(node.text)
            for node in root.iter()
            if node.tag.endswith("}loc") and normalize_url(node.text)
        }
    )
    legacy = json.loads(
        (Path(__file__).resolve().parents[1] / "data" / "truckload-specials.json").read_text(
            encoding="utf-8"
        )
    )
    pending = set(sitemap_urls) | {normalize_url(p["source_url"]) for p in legacy["products"]}
    pending.add(BASE + "/pet-products-truckloads")
    pages = {}
    # Sitemap pages plus all internal links reached from those pages. The URL
    # count guard catches an unexpectedly expanding site rather than running forever.
    while pending:
        batch = sorted(pending - pages.keys())
        if not batch:
            break
        if len(pages) + len(batch) > 300:
            raise RuntimeError("More than 300 pages discovered; review crawl scope")
        print(f"Reading {len(batch)} pages ({len(pages)} already read)", flush=True)
        with ThreadPoolExecutor(max_workers=4) as pool:
            for result in pool.map(fetch, batch):
                pages[result["requested_url"]] = result
        pending = set()
        for page in pages.values():
            for link in page.get("links", []):
                url = normalize_url(link["href"])
                if url and url not in pages:
                    pending.add(url)
    report = {"sitemap_urls": sitemap_urls, "pages": list(pages.values())}
    (CACHE / "scan.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8"
    )
    products = [
        p
        for p in pages.values()
        if re.search(r"PRODUCT CODE\s*:", " ".join(p.get("lines", [])), re.I)
    ]
    print(
        json.dumps(
            {
                "cache": str(CACHE / "scan.json"),
                "pages": len(pages),
                "product_pages": len(products),
                "failures": [
                    {"url": p["requested_url"], "error": p["error"]}
                    for p in pages.values()
                    if "error" in p
                ],
            },
            indent=2,
        ),
        flush=True,
    )


if __name__ == "__main__":
    main()
