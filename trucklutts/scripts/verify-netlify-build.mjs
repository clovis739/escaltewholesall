/** Test the deployment preflight and schema parity without touching a database or Prisma client. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { productionSchema, validateNetlifyEnvironment } from "./netlify-build.mjs";

const valid = {
  DATABASE_URL: "postgresql://test:example@localhost:5432/test",
  AUTH_SECRET: "test-only-value-with-at-least-32-characters",
};

test("deployment requires PostgreSQL and a signing secret, and errors never expose credentials", () => {
  assert.doesNotThrow(() => validateNetlifyEnvironment(valid));
  for (const database of [
    undefined,
    "file:./netlify-build-test.db",
    "https://user:private-value@example.com/database",
  ]) {
    assert.throws(
      () => validateNetlifyEnvironment({ ...valid, DATABASE_URL: database }),
      (error) => !error.message.includes("private-value"),
    );
  }
  assert.throws(() => validateNetlifyEnvironment({ ...valid, AUTH_SECRET: "" }), /AUTH_SECRET/);
  assert.throws(
    () => validateNetlifyEnvironment({ ...valid, AUTH_SECRET: "short" }),
    /AUTH_SECRET/,
  );
});

test("production schema preserves all current fields and changes only the datasource provider", async () => {
  const source = await readFile("prisma/schema.prisma", "utf8");
  const generated = productionSchema(source);
  assert.equal(generated.replace('provider = "postgresql"', 'provider = "sqlite"'), source);
  assert.throws(() => productionSchema("model User { id String @id }"), /datasource/);
});
