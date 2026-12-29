/**
 * @file Shows the not-found screen for inventory listings. This is used when a requested page or
 * record is unavailable, rather than displaying unrelated content.
 */

import { StatusScreen } from "@/components/states/StatusScreen";

/**
 * Builds the lot not found part of the inventory listings interface. The caller supplies its
 * current data and options; this function returns the content and controls displayed for that
 * section.
 */
export default function LotNotFound() {
  return (
    <StatusScreen
      code={404}
      title="We can't find that lot"
      message="It may have sold, been removed, or the link is mistyped. New lots are listed every day."
      actions={[
        { href: "/lots", label: "Shop all lots", primary: true },
        { href: "/new", label: "New arrivals" },
      ]}
    />
  );
}
