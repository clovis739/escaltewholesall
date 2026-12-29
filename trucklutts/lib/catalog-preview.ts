/** Build-time switch for the temporary, read-only catalogue. Never use it for real orders. */
export const CATALOG_PREVIEW = process.env.CATALOG_PREVIEW === "1";

/** Only model reads are allowed against the public preview snapshot. */
export const PREVIEW_READS = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "aggregate",
  "groupBy",
]);
