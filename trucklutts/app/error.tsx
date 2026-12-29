"use client";

/**
 * @file Provides the recovery screen for error when a page cannot finish rendering. The visitor
 * can see a useful message and use the available retry or navigation controls.
 */

import { ErrorScreen } from "@/components/states/ErrorScreen";

/**
 * Builds the error part of the error interface. The caller supplies its current data and options;
 * this function returns the content and controls displayed for that section.
 */
export default function Error({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return <ErrorScreen error={error} reset={reset} />;
}
