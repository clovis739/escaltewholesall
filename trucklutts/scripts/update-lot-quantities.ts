/** Apply the owner's quantity rules once to starting counts, preserving per-item rates and stock. */
import assert from "node:assert/strict";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { PrismaClient } from "@prisma/client";
const db = new PrismaClient();
assert(process.env.DATABASE_URL?.startsWith("file:"), "This quantity update is local only.");
const files = {
  rates: "data/pallet-pricing/products.json",
  counts: "data/pallet-pricing/lot-counts.json",
  prices: "data/truckloads/storefront-pricing.json",
  overrides: "data/pallet-pricing/quantity-overrides.json",
};
async function main() {
  const rates = JSON.parse(await readFile(files.rates, "utf8"));
  const counts = JSON.parse(await readFile(files.counts, "utf8"));
  const prices = JSON.parse(await readFile(files.prices, "utf8"));
  let overrides: Record<string, unknown> = {};
  try {
    overrides = JSON.parse(await readFile(files.overrides, "utf8"));
  } catch {}
  assert.equal(
    Object.keys(overrides).length,
    0,
    "Quantity rules are already saved. Rebuild from fixed overrides instead of applying them twice.",
  );
  const rows = await db.lot.findMany({ where: { catalogProductId: { in: Object.keys(counts) } } });
  assert.equal(rows.length, 187);
  const changes: {
    id: string;
    catalogId: string;
    units: number;
    price: number;
    pallets: number;
    rule: string;
    before: (typeof rows)[number];
  }[] = [];
  for (const row of rows) {
    const id = row.catalogProductId!;
    const rate = rates[id];
    const initial = row.units;
    assert(initial > 0 && row.priceCents > 0);
    // Do not cascade <500 ->1000 ->1500 in the same operation. The 21-cent rule wins.
    const rule =
      rate?.unit_cents === 21 && rate.unit === "item"
        ? "21_cent_item"
        : initial < 500
          ? "below_500"
          : initial === 1000
            ? "exactly_1000"
            : null;
    if (!rule) continue;
    const units = rule === "exactly_1000" ? 1500 : 1000;
    const price = rate ? units * rate.unit_cents : Math.round((row.priceCents * units) / initial);
    assert(Number.isSafeInteger(price) && price > 0);
    const pallets = units <= 2000 ? 1 : row.palletCount;
    overrides[id] = {
      pieces_per_lot: units,
      pallet_count: pallets,
      rule,
      previous_pieces_per_lot: initial,
      owner_requested: true,
    };
    counts[id] = {
      ...counts[id],
      pieces_per_lot: units,
      pallet_count: pallets,
      quantity_evidence: "Owner-set offered lot quantity: " + rule,
    };
    if (rate) {
      rates[id] = {
        ...rate,
        pieces_per_lot: units,
        pallet_count: pallets,
        items_per_pallet: Math.floor(units / pallets),
        items_per_pallet_max: Math.ceil(units / pallets),
        lot_price_cents: price,
        pallet_price_cents: price,
        quantity_evidence: "Owner-set offered lot quantity: " + rule,
      };
    } else {
      prices.product_prices_minor[id] = price;
    }
    if (units !== initial || price !== row.priceCents || pallets !== row.palletCount)
      changes.push({ id: row.id, catalogId: id, units, price, pallets, rule, before: row });
  }
  await mkdir(".tmp/quantity-backups", { recursive: true });
  await writeFile(
    `.tmp/quantity-backups/before-${Date.now()}.json`,
    JSON.stringify(
      {
        rows,
        files: {
          rates: await readFile(files.rates, "utf8"),
          counts: await readFile(files.counts, "utf8"),
          prices: await readFile(files.prices, "utf8"),
        },
        overrides,
      },
      null,
      2,
    ),
  );
  await db.$transaction(
    changes.map((x) =>
      db.lot.update({
        where: { id: x.id },
        data: { units: x.units, priceCents: x.price, palletCount: x.pallets, lotSize: "PALLET" },
      }),
    ),
  );
  for (const x of changes) {
    const row = await db.lot.findUniqueOrThrow({ where: { id: x.id } });
    assert.equal(row.units, x.units);
    assert.equal(row.priceCents, x.price);
    assert.equal(row.available, x.before.available);
    assert.equal(row.status, x.before.status);
  }
  prices.revision = "owner-quantity-rules-20261208";
  for (const [file, value] of [
    [files.rates, rates],
    [files.counts, counts],
    [files.prices, prices],
    [files.overrides, overrides],
  ] as const)
    await writeFile(file, JSON.stringify(value, null, 2) + "\n");
  const report = {
    changed: changes.length,
    by_rule: Object.fromEntries(
      ["below_500", "exactly_1000", "21_cent_item"].map((rule) => [
        rule,
        changes.filter((x) => x.rule === rule).length,
      ]),
    ),
    products: changes.map((x) => ({
      id: x.catalogId,
      previous_units: x.before.units,
      units: x.units,
      previous_price_cents: x.before.priceCents,
      price_cents: x.price,
      rule: x.rule,
    })),
  };
  await writeFile(
    "data/pallet-pricing/quantity-update-report.json",
    JSON.stringify(report, null, 2) + "\n",
  );
  console.log(
    JSON.stringify({ changed: report.changed, by_rule: report.by_rule, stock: "unchanged" }),
  );
}
main()
  .catch((e) => {
    console.error(e instanceof assert.AssertionError ? e.message : "Local quantity update failed.");
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
