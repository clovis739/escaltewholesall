/**
 * @file Provides the condition badge interface used for condition badge. Parent pages pass in the
 * information to display; this file groups the related presentation and interaction code.
 */

import { CONDITIONS } from "@/lib/format";
import { getT } from "@/i18n/server";

/**
 * Builds the condition badge part of the condition badge interface. The caller supplies its
 * current data and options; this function returns the content and controls displayed for that
 * section.
 */
export async function ConditionBadge({ condition }: { condition: string }) {
  const c = CONDITIONS[condition];
  const t = await getT();
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${c?.tone ?? "bg-sand text-ink"}`}
    >
      {c?.label ? t(c.label) : condition}
    </span>
  );
}
