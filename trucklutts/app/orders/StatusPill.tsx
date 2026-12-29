/**
 * @file Provides the status pill interface used for customer orders. Parent pages pass in the
 * information to display; this file groups the related presentation and interaction code.
 */

const TONES: Record<string, string> = {
  PENDING: "bg-amber-100 text-amber-800",
  CONFIRMED: "bg-sky-100 text-sky-800",
  SHIPPED: "bg-violet-100 text-violet-800",
  DELIVERED: "bg-moss/10 text-moss",
  CANCELLED: "bg-rust/10 text-rust",
};

import { getT } from "@/i18n/server";

/**
 * Builds the status pill part of the customer orders interface. The caller supplies its current
 * data and options; this function returns the content and controls displayed for that section.
 */
export async function StatusPill({ status }: { status: string }) {
  const t = await getT();
  const label = status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, " ");
  return (
    <span
      className={`inline-block whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${TONES[status] ?? "bg-sand"}`}
    >
      {t(label)}
    </span>
  );
}
