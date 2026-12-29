/**
 * @file Maintenance tool for seed editorial. It runs outside the customer interface; review its
 * inputs and file or database writes before using it on production data.
 */

import { PrismaClient } from "@prisma/client";
import { seedEditorial } from "../lib/editorial-seed";
const db = new PrismaClient();
seedEditorial(db)
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
