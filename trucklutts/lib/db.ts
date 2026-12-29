/**
 * @file Creates the shared database connection used by the application. Development reuses the
 * connection across code reloads, and read operations use the bounded retry helper.
 */

import { PrismaClient } from "@prisma/client";
import { connectionUrl, readWithConnectionRetry } from "./db-connection";
import path from "node:path";
import { CATALOG_PREVIEW, PREVIEW_READS } from "./catalog-preview";

/**
 * Applies the create client operation for db.
 */
function createClient() {
  const url = CATALOG_PREVIEW
    ? `file:${path.join(process.cwd(), "prisma", "netlify-preview.db").replace(/\\/g, "/")}?mode=ro`
    : connectionUrl(process.env.DATABASE_URL);
  return new PrismaClient({ datasourceUrl: url }).$extends({
    query: {
      $allModels: {
        /**
         * Provides the $all operations step used by db.
         */
        $allOperations({ operation, args, query }) {
          if (CATALOG_PREVIEW && !PREVIEW_READS.has(operation))
            throw new Error("The catalogue preview is read-only. No information was saved.");
          return readWithConnectionRetry(operation, () => query(args));
        },
      },
    },
  });
}

const globalForPrisma = globalThis as unknown as {
  resilientPrisma?: ReturnType<typeof createClient>;
};

export const db = globalForPrisma.resilientPrisma ?? createClient();

if (process.env.NODE_ENV !== "production") globalForPrisma.resilientPrisma = db;
