/** Server query helper: apply merchandising before limits so promoted products are never skipped. */
import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import { prioritizeProducts } from "./product-priority";

/** Load only IDs for ordering, then request complete records for the selected page. */
export async function prioritizedInventory<T extends { id: string }>(
  options: {
    where: Prisma.LotWhereInput;
    orderBy?: Prisma.LotOrderByWithRelationInput | Prisma.LotOrderByWithRelationInput[];
    skip?: number;
    take?: number;
  },
  loadRows: (ids: string[]) => Promise<T[]>,
): Promise<T[]> {
  const summaries = await db.lot.findMany({
    where: options.where,
    orderBy: options.orderBy ?? [{ createdAt: "desc" }, { id: "desc" }],
    select: { id: true },
  });
  const start = options.skip ?? 0;
  const ids = prioritizeProducts(summaries)
    .slice(start, options.take === undefined ? undefined : start + options.take)
    .map((row) => row.id);
  if (!ids.length) return [];
  const rows = await loadRows(ids);
  const byId = new Map(rows.map((row) => [row.id, row]));
  return ids.flatMap((id) => {
    const row = byId.get(id);
    return row ? [row] : [];
  });
}
