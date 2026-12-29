"""One-time local adaptation of the copied Palette source to NovaStock."""

from pathlib import Path
import json
import re
import secrets

ROOT = Path(__file__).resolve().parents[1]
if (ROOT / "docs/PALETTE-MIGRATION.md").exists():
    raise SystemExit(
        "The one-time Palette migration is already complete. Use prisma/seed.ts for catalog imports."
    )
for directory in ["app", "components", "content", "i18n", "lib"]:
    for file in (ROOT / directory).rglob("*"):
        if file.suffix in {".ts", ".tsx", ".json"}:
            text = file.read_text(encoding="utf-8")
            text = text.replace("PalletPort", "NovaStock Wholesale").replace(
                "Palle Liquidation-US", "NovaStock Wholesale"
            )
            file.write_text(text, encoding="utf-8")

schema = (ROOT / "prisma/schema.prisma").read_text(encoding="utf-8")
schema = schema.replace('provider  = "postgresql"', 'provider  = "sqlite"')
schema = re.sub(r'^\s*directUrl = env\("DATABASE_URL_UNPOOLED"\)\n', "", schema, flags=re.M)
schema = re.sub(r"@default\(dbgenerated\([^\n]+", "@default(cuid())", schema)
schema = schema.replace(
    "  externalSku ",
    '  catalogProductId String? @unique\n  quoteOnly Boolean @default(false)\n  sourcePriceBasis String @default("lot")\n  externalSku ',
    1,
)
(ROOT / "prisma/schema.prisma").write_text(schema, encoding="utf-8")

proxy = (
    (ROOT / "proxy.ts")
    .read_text(encoding="utf-8")
    .replace("function middleware(", "function proxy(")
)
(ROOT / "proxy.ts").write_text(proxy, encoding="utf-8")
# Keep the local file name separate from deployment credentials and example connection URLs.
local_database_name = "novastock.db"
(ROOT / ".env").write_text(
    f'DATABASE_URL="file:./{local_database_name}"\nAUTH_SECRET="'
    + secrets.token_urlsafe(48)
    + '"\nSTORE_NAME="NovaStock Wholesale"\nWAREHOUSE_LOCATION="Multiple U.S. distribution centers"\nFORCE_HTTPS="0"\n',
    encoding="utf-8",
)
ignore = (ROOT / ".gitignore").read_text(encoding="utf-8")
(ROOT / ".gitignore").write_text(
    ignore + "\n/prisma/*.db\n/prisma/*.db-journal\n/uploads/\n/.next-verify/\n", encoding="utf-8"
)

manifest = json.loads((ROOT / "data/truckloads/image-manifest.json").read_text(encoding="utf-8"))
photos = [
    {
        "id": image["id"],
        "src": image["local_url"],
        "sourceUrl": image["source_url"],
        "alt": image["alt"],
        "by": "Supplier sample photography",
        "page": image["source_page_url"],
        "width": image["width"],
        "height": image["height"],
    }
    for image in manifest["images"]
    if image["usage_status"] == "approved_sample"
]
(ROOT / "content/source-photos.json").write_text(
    json.dumps(photos, indent=2) + "\n", encoding="utf-8"
)
for filename in [
    "project-image-cdn.json",
    "product-photo-overrides.json",
    "photo-lighting.json",
    "lot-redirects.json",
]:
    (ROOT / "content" / filename).write_text("{}\n", encoding="utf-8")
photo_module = (ROOT / "content/photos.ts").read_text(encoding="utf-8")
photo_module = photo_module.replace(
    "if (!photo) throw new Error(`Missing supplier photo: ${id}`);\n  return photo;",
    "return photo ?? sourcePhotos[0];",
)


def photo_for_key(match):
    """Choose an appropriate supplier photo for a template image reference.

    Match the template topic to a product category, with a general-inventory fallback."""
    name = match[1]
    slug = "target-raw-general-merchandise"
    for pattern, product in [
        ("apparel|sweater", "amazon-clothing"),
        ("sneaker|shoe", "amazon-shoes"),
        ("tool|hammer|mower|carpentry", "harbor-freight-tools"),
        ("furniture|armchair", "wayfair-furniture"),
        ("toy|train|controller|sportsCards", "target-toys"),
        ("beauty|cosmetic|lotion|perfume", "drug-store"),
        ("snack|pantry|coffee", "amazon-grocery"),
        ("paper|spray", "paper-products-diapers-truckload"),
        (
            "electronic|device|tv|laptop|phone|washer|fridge|blender",
            "amazon-electronics-small-appliances",
        ),
        ("homeKitchen|boxLot", "kohls-housewares-bedding"),
        (
            "semiTruck|freightTruck|loadingVan|truckCity|truckField|yellowTruck",
            "target-export-container",
        ),
    ]:
        if re.search(pattern, name, re.I):
            slug = product
            break
    first = next((p for p in photos if p["id"].startswith(slug + "-image-")), photos[0])
    return f'{name}: supplierPhoto("{first["id"]}")'


photo_module = re.sub(r'(\w+): supplierPhoto\("[a-z0-9]+"\)', photo_for_key, photo_module)
photo_module = re.sub(
    r'supplierPhoto\("[a-f0-9]{16}"\)', 'supplierPhoto("amazon-high-piece-image-01")', photo_module
)
(ROOT / "content/photos.ts").write_text(photo_module, encoding="utf-8")

warehouse = ROOT / "lib/warehouse.ts"
text = warehouse.read_text(encoding="utf-8").replace(
    "1150 Corrugated Way, Columbus, OH 43201, USA", "Multiple U.S. distribution centers"
)
warehouse.write_text(text, encoding="utf-8")
db_connection = ROOT / "lib/db-connection.ts"
text = db_connection.read_text(encoding="utf-8").replace(
    "if (!value) return value;", 'if (!value || value.startsWith("file:")) return value;'
)
db_connection.write_text(text, encoding="utf-8")
for file in [ROOT / "app/actions/orders.ts", ROOT / "app/actions/visits.ts"]:
    text = file.read_text(encoding="utf-8").replace(
        "Prisma.TransactionIsolationLevel.ReadCommitted",
        "Prisma.TransactionIsolationLevel.Serializable",
    )
    file.write_text(text, encoding="utf-8")
referrals = ROOT / "lib/referrals.ts"
text = referrals.read_text(encoding="utf-8").replace('equals: c, mode: "insensitive"', "equals: c")
referrals.write_text(text, encoding="utf-8")
placement = ROOT / "lib/order-placement.ts"
text = placement.read_text(encoding="utf-8").replace(" = ${userId} FOR UPDATE", " = ${userId}")
placement.write_text(text, encoding="utf-8")
print(
    "Adapted brand, local SQLite schema, Next proxy and approved image library. No template credentials copied."
)
