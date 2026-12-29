/**
 * @file Maintenance tool for seed mexico. It runs outside the customer interface; review its
 * inputs and file or database writes before using it on production data.
 */

import { PrismaClient } from "@prisma/client";
import { seedMexico } from "../lib/mexico-seed";
const db = new PrismaClient();
seedMexico(db)
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
