/**
 * @file Website page for /status/[code]. It brings together the data and screen sections used at
 * this address; shared components handle the individual controls.
 */

import { notFound } from "next/navigation";
import { StatusScreen } from "@/components/states/StatusScreen";
import { STATUS } from "@/lib/status";
import { BrowseSkeleton } from "@/components/states/PageSkeletons";
import { privateMetadata } from "@/lib/seo";

export const metadata = privateMetadata();

/**
 * Builds the status preview page from its current inputs and shared components. The returned
 * screen is displayed at this file's route.
 */
export default async function StatusPreview({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  if (code === "loading") return <BrowseSkeleton />;
  const n = Number(code);
  if (!STATUS[n]) notFound();
  return (
    <StatusScreen
      code={n}
      actions={[
        { href: "/status", label: "All screens", primary: true },
        { href: "/", label: "Homepage" },
      ]}
    />
  );
}
