/**
 * @file Shows the not-found screen for not found. This is used when a requested page or record is
 * unavailable, rather than displaying unrelated content.
 */

import { TranslatedText } from "@/components/TranslatedText";
import { StatusScreen } from "@/components/states/StatusScreen";

/**
 * Builds the not found part of the not found interface. The caller supplies its current data and
 * options; this function returns the content and controls displayed for that section.
 */
export default function NotFound() {
  return (
    <StatusScreen
      code={404}
      actions={[
        { href: "/search", label: "Search all lots", primary: true },
        { href: "/new", label: "New arrivals" },
        { href: "/", label: "Homepage" },
      ]}
    >
      <form action="/search" className="mx-auto mt-6 flex max-w-md gap-2">
        <input
          name="q"
          placeholder="What were you looking for?"
          className="input rounded-full"
          aria-label="Search"
        />
        <button className="btn-dark shrink-0">
          <TranslatedText text={"Search"} />
        </button>
      </form>
    </StatusScreen>
  );
}
