/**
 * @file Provides the forbidden interface used for forbidden. Parent pages pass in the information
 * to display; this file groups the related presentation and interaction code.
 */

import { StatusScreen } from "@/components/states/StatusScreen";

// Rendered when a page calls forbidden() (HTTP 403).
export default function Forbidden() {
  return (
    <StatusScreen
      code={403}
      actions={[
        { href: "/", label: "Go to homepage", primary: true },
        { href: "/contact", label: "Contact support" },
      ]}
    />
  );
}
