/**
 * Prepare a PostgreSQL Prisma client for Netlify, then build Next.js. The production schema is
 * derived from the current application schema so new features cannot drift out of sync.
 * This does not create tables, seed inventory, copy customer data or change the local schema. On
 * the Tencent server it also adds new owner products to the live database (create-only).
 */
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import path from "node:path";

/** Reject missing production configuration without printing credentials into build logs. */
export function validateNetlifyEnvironment(env) {
  let database;
  try {
    database = new URL(env.DATABASE_URL ?? "");
  } catch {
    throw new Error(
      "Set DATABASE_URL to your hosted PostgreSQL connection in Netlify environment variables.",
    );
  }
  if (!["postgres:", "postgresql:"].includes(database.protocol)) {
    throw new Error(
      "Netlify requires hosted PostgreSQL. The local SQLite file cannot store production orders persistently.",
    );
  }
  if (!database.hostname || !database.pathname || database.pathname === "/") {
    throw new Error("DATABASE_URL must include a PostgreSQL host and database name.");
  }
  if (!env.AUTH_SECRET || env.AUTH_SECRET.trim().length < 32) {
    throw new Error(
      "Set AUTH_SECRET to a random secret of at least 32 characters in Netlify environment variables.",
    );
  }
}

/** Change only the database provider; preserve every model, field, index and engine target. */
export function productionSchema(source) {
  const datasource = /datasource\s+db\s*\{[^}]*\}/;
  const block = source.match(datasource)?.[0];
  if (!block || !/provider\s*=\s*"sqlite"/.test(block)) {
    throw new Error(
      "Expected the local SQLite datasource in prisma/schema.prisma. Review the Netlify schema preparation before deploying.",
    );
  }
  return source.replace(
    datasource,
    block.replace(/provider\s*=\s*"sqlite"/, 'provider = "postgresql"'),
  );
}

/** Run installed project CLIs directly, without downloading tools or using shell interpolation. */
function run(file, args) {
  const result = spawnSync(process.execPath, [file, ...args], {
    stdio: "inherit",
    env: process.env,
  });
  if (result.error)
    throw new Error("Could not start the deployment build tool.", { cause: result.error });
  if (result.status !== 0)
    throw new Error(`Deployment build step failed with exit code ${result.status ?? "unknown"}.`);
}

/** Generate the client in CI only; --check validates the schema without replacing a local client. */
export async function buildNetlify({ checkOnly = false } = {}) {
  if (process.env.CATALOG_PREVIEW === "1") {
    console.log(
      "Building the read-only catalogue preview. Customer data, orders and payments are disabled.",
    );
    run("node_modules/prisma/build/index.js", [
      checkOnly ? "validate" : "generate",
      "--schema",
      "prisma/schema.prisma",
    ]);
    if (checkOnly) return;
    // This disposable file is built from committed public content, never from the local store DB.
    const previewFile = path.resolve("prisma/netlify-preview.db");
    // Creating the file first also avoids SQLite schema-engine creation failures on Windows.
    await writeFile(previewFile, new Uint8Array(), { flag: "wx" }).catch((error) => {
      if (error.code !== "EEXIST") throw error;
    });
    process.env.DATABASE_URL = `file:${previewFile.replace(/\\/g, "/")}`;
    run("node_modules/prisma/build/index.js", [
      "db",
      "push",
      "--schema",
      "prisma/schema.prisma",
      "--skip-generate",
    ]);
    run("node_modules/tsx/dist/cli.mjs", ["prisma/seed.ts"]);
    run("node_modules/tsx/dist/cli.mjs", ["scripts/prepare-catalog-preview.ts"]);
    run("node_modules/next/dist/bin/next", ["build"]);
    return;
  }
  validateNetlifyEnvironment(process.env);
  const source = await readFile("prisma/schema.prisma", "utf8");
  const schema = ".netlify/prisma/schema.prisma";
  await mkdir(path.dirname(schema), { recursive: true });
  await writeFile(schema, productionSchema(source));
  run("node_modules/prisma/build/index.js", [
    checkOnly ? "validate" : "generate",
    "--schema",
    schema,
  ]);
  if (checkOnly) return;
  run("node_modules/next/dist/bin/next", ["build"]);
  // The Tencent server build (the only one that sets NEXT_BUILD_CPUS) adds any new owner products
  // to the live database, so a product pushed to main appears on the site with that deploy. It only
  // creates missing listings and never changes existing ones. If it fails, the deploy stops and the
  // current site keeps running.
  if (process.env.NEXT_BUILD_CPUS) {
    process.env.ADD_OWNER_PRODUCTS_LIVE = "1";
    run("node_modules/tsx/dist/cli.mjs", ["scripts/add-owner-products-live.ts"]);
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  buildNetlify({ checkOnly: process.argv.includes("--check") }).catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
}
