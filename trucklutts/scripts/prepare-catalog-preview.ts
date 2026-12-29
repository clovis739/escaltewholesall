/** Complete the public snapshot and reject any accidental inclusion of private customer data. */
import assert from "node:assert/strict";
import path from "node:path";
import { PrismaClient } from "@prisma/client";

/** Run only on the dedicated build snapshot, never on a configured local or production database. */
async function main() {
  const expected = `file:${path.resolve("prisma/netlify-preview.db").replace(/\\/g, "/")}`;
  assert.equal(process.env.CATALOG_PREVIEW, "1");
  assert.equal(
    process.env.DATABASE_URL,
    expected,
    "Only the dedicated preview snapshot can be prepared.",
  );
  const db = new PrismaClient();
  try {
    assert.equal(await db.user.count(), 0, "Preview must contain no user accounts.");
    assert.equal(await db.order.count(), 0, "Preview must contain no orders.");
    assert.equal(await db.inquiry.count(), 0, "Preview must contain no customer messages.");
    const business = await db.siteSetting.findUniqueOrThrow({ where: { key: "business" } });
    const value = JSON.parse(business.value);
    value.whatsapp = process.env.STORE_WHATSAPP || "+18182746389";
    await db.siteSetting.update({
      where: { key: "business" },
      data: { value: JSON.stringify(value) },
    });
    console.log(
      `Prepared ${await db.lot.count()} public catalogue lots. No customers, orders or messages included.`,
    );
  } finally {
    await db.$disconnect();
  }
}
main().catch((error) => {
  console.error(error.message);
  process.exitCode = 1;
});
