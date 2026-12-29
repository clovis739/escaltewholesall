/**
 * @file Website page for /offline. It brings together the data and screen sections used at this
 * address; shared components handle the individual controls.
 */

import { StatusScreen } from "@/components/states/StatusScreen";
import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata("You're offline");

/**
 * Builds the offline page from its current inputs and shared components. The returned screen is
 * displayed at this file's route.
 */
export default function Offline() {
  return (
    <StatusScreen
      code={0}
      showCode={false}
      artLabel="OFF"
      title="You're offline"
      message="This site needs an internet connection to show current prices and stock. Reconnect and refresh the page."
      actions={[{ href: "/", label: "Retry", primary: true }]}
    />
  );
}
