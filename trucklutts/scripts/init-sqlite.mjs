import { copyFile, mkdir, link, unlink } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";

const url = process.env.DATABASE_URL ?? "";
const target = url.slice(5);
const root = fileURLToPath(new URL("../", import.meta.url));
if (!url.startsWith("file:") || !path.isAbsolute(target) || /[?#]/.test(target)) {
  throw new Error("Set DATABASE_URL to an absolute SQLite path on persistent storage, e.g. file:/data/escalate.db");
}
const relative = path.relative(root, target);
if (!relative.startsWith(".." + path.sep) && !path.isAbsolute(relative)) {
  throw new Error("Keep the live SQLite file outside the checkout and public directory.");
}
await mkdir(path.dirname(target), {recursive:true});
const temp = target + "." + randomUUID() + ".tmp";
try {
  await copyFile(path.join(root, "prisma/catalog-seed.db"), temp);
  // Publish the complete copy atomically. Never replace a live database.
  await link(temp, target);
  console.log("Initialized the persistent Escalate Wholesale catalog.");
} catch (error) {
  if (error.code !== "EEXIST") throw error;
  console.log("Keeping the existing SQLite database.");
} finally {
  await unlink(temp).catch(error => { if (error.code !== "ENOENT") throw error; });
}
