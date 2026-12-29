/**
 * Copy a consistent local SQLite backup into an empty Supabase application schema.
 * Defaults to read-only inspection. --apply creates tables with RLS enabled and imports records;
 * --verify checks every record against a completed migration without changing either database.
 * Credentials and private backup/report files remain outside Git.
 */
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { createRequire } from "node:module";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { DatabaseSync, backup } from "node:sqlite";
import { parseEnv } from "node:util";
import { fileURLToPath } from "node:url";
import { productionSchema } from "./netlify-build.mjs";

const root = process.cwd();
const require = createRequire(import.meta.url);
const schemaPath = ".tmp/supabase.prisma";
const clientPath = ".tmp/supabase-client";

/** Order models by their owning foreign keys, so required parents are imported first. */
export function modelImportOrder(models) {
  const remaining = new Map(models.map((model) => [model.name, model]));
  const ordered = [];
  while (remaining.size) {
    const ready = [...remaining.values()].filter((model) =>
      model.fields.every(
        (field) =>
          !field.relationFromFields?.length ||
          field.type === model.name ||
          !remaining.has(field.type),
      ),
    );
    assert(ready.length, "A cyclic model dependency needs a reviewed import strategy.");
    for (const model of ready) {
      ordered.push(model);
      remaining.delete(model.name);
    }
  }
  return ordered;
}

/** Stable hashes compare complete records without logging customer information or password hashes. */
export function recordDigest(rows) {
  return createHash("sha256")
    .update(
      rows
        .map((row) =>
          JSON.stringify(
            Object.fromEntries(Object.entries(row).sort(([a], [b]) => a.localeCompare(b))),
          ),
        )
        .sort()
        .join("\n"),
    )
    .digest("hex");
}

/** Invoke installed Prisma tools without placing credentials on the command line or in logs. */
function prisma(args, databaseUrl, diagnosticDir) {
  const result = spawnSync(process.execPath, ["node_modules/prisma/build/index.js", ...args], {
    cwd: root,
    env: { ...process.env, DATABASE_URL: databaseUrl },
    encoding: "utf8",
  });
  if (result.status !== 0) {
    // Preserve detailed errors locally for debugging; never print connection strings.
    if (diagnosticDir) {
      const safe = `${result.stdout ?? ""}\n${result.stderr ?? ""}`.replace(
        /postgres(?:ql)?:\/\/[^\s"']+/gi,
        "[database URL redacted]",
      );
      return writeFile(path.join(diagnosticDir, "prisma-error.txt"), safe, { mode: 0o600 }).then(
        () => {
          throw new Error(
            "Prisma schema preparation failed. A private diagnostic was saved; no credentials were printed.",
          );
        },
      );
    }
    throw new Error("Prisma client generation failed; no credentials were printed.");
  }
  return Promise.resolve(result.stdout ?? "");
}

/** Read connection files privately; source remains SQLite and target uses the Supabase pooler. */
async function connections() {
  const local = parseEnv(await readFile(".env", "utf8"));
  const remote = parseEnv(await readFile(".env.supabase.local", "utf8"));
  assert(local.DATABASE_URL?.startsWith("file:"), "Keep the local SQLite connection in .env.");
  const sourceFile = path.resolve("prisma", local.DATABASE_URL.slice(5).split("?")[0]);
  assert(
    path.basename(sourceFile) !== "netlify-preview.db",
    "Do not migrate the public preview snapshot.",
  );
  const session = new URL(remote.DATABASE_URL_UNPOOLED);
  const runtime = new URL(remote.DATABASE_URL);
  assert(["postgres:", "postgresql:"].includes(session.protocol));
  assert(session.hostname.endsWith(".supabase.com"));
  assert(
    session.hostname === runtime.hostname &&
      session.username === runtime.username &&
      session.pathname === runtime.pathname,
    "Both connections must target the same Supabase database.",
  );
  session.searchParams.set("connect_timeout", "20");
  session.searchParams.set("pool_timeout", "20");
  return { sourceFile, sessionUrl: session.toString() };
}

/** Find only user/application tables; Supabase's managed auth and storage schemas are untouched. */
async function publicTables(client) {
  const rows =
    await client.$queryRaw`SELECT table_name FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE' ORDER BY table_name`;
  return rows.map((row) => row.table_name);
}

/** Compare all scalar records, including identifiers, dates, settings, relations and password hashes. */
async function verifyRecords(source, target, models) {
  const report = {};
  for (const model of models) {
    const key = model.name[0].toLowerCase() + model.name.slice(1);
    const [before, after] = await Promise.all([source[key].findMany(), target[key].findMany()]);
    assert.equal(after.length, before.length, `Row count mismatch for ${model.name}`);
    assert.equal(recordDigest(after), recordDigest(before), `Record mismatch for ${model.name}`);
    report[model.name] = before.length;
  }
  return report;
}

/** Create an empty, protected application schema, then copy records in one data transaction. */
export async function migrateSupabase({ apply = false, verify = false } = {}) {
  assert(!(apply && verify), "Choose apply or verify, not both.");
  const { sourceFile, sessionUrl } = await connections();
  await mkdir(".tmp", { recursive: true });
  const sourceSchema = await readFile("prisma/schema.prisma", "utf8");
  const targetSchema = productionSchema(sourceSchema).replace(
    /(provider\s*=\s*"prisma-client-js")/,
    '$1\n  output = "./supabase-client"',
  );
  await writeFile(schemaPath, targetSchema);
  await prisma(["generate", "--schema", schemaPath], sessionUrl);
  // A production build may have generated the default client for PostgreSQL. Use a separate
  // SQLite client as well, so inspection never depends on or replaces the developer's client.
  const sourceClientSchema = ".tmp/supabase-source.prisma";
  await writeFile(
    sourceClientSchema,
    sourceSchema.replace(
      /(provider\s*=\s*"prisma-client-js")/,
      '$1\n  output = "./supabase-source-client"',
    ),
  );
  await prisma(
    ["generate", "--schema", sourceClientSchema],
    `file:${sourceFile.replace(/\\/g, "/")}`,
  );
  const { PrismaClient: SourceClient, Prisma: SourcePrisma } = require(
    path.resolve(".tmp/supabase-source-client"),
  );
  const { PrismaClient: TargetClient } = require(path.resolve(clientPath));
  const models = modelImportOrder(SourcePrisma.dmmf.datamodel.models);
  const target = new TargetClient({ datasourceUrl: sessionUrl });
  let source;
  try {
    const tables = await publicTables(target);
    if (!apply && !verify) {
      console.log(
        JSON.stringify({
          connected: true,
          targetPublicTables: tables,
          readyForInitialImport: tables.length === 0,
        }),
      );
      return;
    }
    if (apply)
      assert.equal(
        tables.length,
        0,
        "Supabase public schema must be empty. Existing data will not be overwritten.",
      );
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const directory = path.resolve(".tmp", `supabase-migration-${stamp}`);
    await mkdir(directory, { recursive: true });
    const snapshotFile = path.join(directory, "source.db");
    const sqlite = new DatabaseSync(sourceFile, { readOnly: true });
    try {
      await backup(sqlite, snapshotFile);
    } finally {
      sqlite.close();
    }
    await writeFile(path.join(directory, "source-schema.prisma"), sourceSchema);
    source = new SourceClient({
      datasourceUrl: `file:${snapshotFile.replace(/\\/g, "/")}?mode=ro`,
    });
    if (apply) {
      const ddl = await prisma(
        ["migrate", "diff", "--from-empty", "--to-schema-datamodel", schemaPath, "--script"],
        sessionUrl,
        directory,
      );
      assert(
        !/\bDROP\s+(TABLE|SCHEMA|COLUMN)\b/i.test(ddl),
        "Initial migration must not contain destructive SQL.",
      );
      const protections = models
        .map(
          (model) =>
            `ALTER TABLE public."${model.dbName ?? model.name}" ENABLE ROW LEVEL SECURITY;`,
        )
        .join("\n");
      const sql = `BEGIN;\nSELECT pg_advisory_xact_lock(807136, 1);\nDO $$ BEGIN IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE') THEN RAISE EXCEPTION 'Application schema is no longer empty'; END IF; END $$;\n${ddl}\n${protections}\nCOMMIT;\n`;
      const sqlFile = path.join(directory, "initialize.sql");
      await writeFile(sqlFile, sql);
      await prisma(
        ["db", "execute", "--file", sqlFile, "--schema", schemaPath],
        sessionUrl,
        directory,
      );
      await target.$transaction(
        async (tx) => {
          await tx.$executeRaw`SELECT pg_advisory_xact_lock(807136, 1)`;
          for (const model of models) {
            const key = model.name[0].toLowerCase() + model.name.slice(1);
            assert.equal(
              await tx[key].count(),
              0,
              `Target ${model.name} acquired records before import; stopping.`,
            );
          }
          for (const model of models) {
            const key = model.name[0].toLowerCase() + model.name.slice(1);
            const rows = await source[key].findMany();
            for (let offset = 0; offset < rows.length; offset += 100) {
              await tx[key].createMany({ data: rows.slice(offset, offset + 100) });
            }
          }
          await verifyRecords(source, tx, models);
        },
        { timeout: 120000, maxWait: 20000 },
      );
    }
    const counts = await verifyRecords(source, target, models);
    const protection =
      await target.$queryRaw`SELECT tablename, rowsecurity FROM pg_tables WHERE schemaname='public'`;
    assert(
      protection.length === models.length && protection.every((table) => table.rowsecurity),
      "Every application table must have RLS enabled.",
    );
    const policies =
      await target.$queryRaw`SELECT count(*)::int AS count FROM pg_policies WHERE schemaname='public'`;
    assert.equal(policies[0].count, 0, "Unexpected public Data API policies require review.");
    const report = {
      completedAt: new Date().toISOString(),
      counts,
      rows: Object.values(counts).reduce((a, b) => a + b, 0),
      rlsEnabled: true,
      backup: "source.db",
      allRecordsMatch: true,
    };
    await writeFile(path.join(directory, "report.json"), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report));
    console.log(
      "Private backup and verification report saved under ignored .tmp. No source records were changed.",
    );
  } finally {
    await source?.$disconnect();
    await target.$disconnect();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  migrateSupabase({
    apply: process.argv.includes("--apply"),
    verify: process.argv.includes("--verify"),
  }).catch((error) => {
    // Prisma errors may include a connection URL or private record; display only safe diagnostics.
    if (error instanceof assert.AssertionError || error.name === "AssertionError")
      console.error(error.message);
    else
      console.error(
        `Supabase migration stopped (${error.code || error.errorCode || error.name || "unknown error"}). Credentials and records were not printed.`,
      );
    process.exitCode = 1;
  });
}
