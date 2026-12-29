"""Self-host the template's variable Google Fonts so builds work offline."""

from pathlib import Path
from urllib.request import Request, urlopen
import re

root = Path(__file__).resolve().parents[1] / "public" / "fonts"
root.mkdir(exist_ok=True)
agent = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/132.0.0.0 Safari/537.36"
for family, slug, weights in [
    ("Inter", "inter", "100..900"),
    ("Space+Grotesk", "space-grotesk", "300..700"),
]:
    if (root / f"{slug}-latin.woff2").exists() and (root / f"{slug}-OFL.txt").exists():
        continue
    request = Request(
        f"https://fonts.googleapis.com/css2?family={family}:wght@{weights}&display=swap",
        headers={"User-Agent": agent},
    )
    with urlopen(request, timeout=30) as response:
        css = response.read().decode()
    latin = re.search(r"/\* latin \*/\s*@font-face\s*\{([^}]+)\}", css).group(1)
    font_url = re.search(r"url\(([^)]+)\)", latin).group(1)
    with urlopen(Request(font_url, headers={"User-Agent": agent}), timeout=30) as response:
        (root / f"{slug}-latin.woff2").write_bytes(response.read())
    license_url = (
        f"https://raw.githubusercontent.com/google/fonts/main/ofl/{slug.replace('-', '')}/OFL.txt"
    )
    with urlopen(Request(license_url, headers={"User-Agent": agent}), timeout=30) as response:
        (root / f"{slug}-OFL.txt").write_bytes(response.read())
    print(f"Saved {family.replace('+', ' ')} variable font and license.")
