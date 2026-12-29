"use client";

/**
 * @file Provides the recovery screen for inventory listings when a page cannot finish rendering.
 * The visitor can see a useful message and use the available retry or navigation controls.
 */

import { ErrorScreen } from "@/components/states/ErrorScreen";

/**
 * Builds the lot error part of the inventory listings interface. The caller supplies its current
 * data and options; this function returns the content and controls displayed for that section.
 */
export default function LotError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <ErrorScreen
      error={error}
      reset={reset}
      title="We couldn't load this lot"
      message="The lot details failed to load. Your cart is safe — try again in a moment."
      backHref="/lots"
      backLabel="Back to all lots"
    />
  );
}
