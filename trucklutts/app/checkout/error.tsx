"use client";

/**
 * @file Provides the recovery screen for the checkout form when a page cannot finish rendering.
 * The visitor can see a useful message and use the available retry or navigation controls.
 */

import { ErrorScreen } from "@/components/states/ErrorScreen";

/**
 * Builds the checkout error part of the the checkout form interface. The caller supplies its
 * current data and options; this function returns the content and controls displayed for that
 * section.
 */
export default function CheckoutError({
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
      title="Checkout hit a problem"
      message="Your order was not placed and you have not been charged. Your cart is saved — try again, or go back to review it."
      backHref="/cart"
      backLabel="Back to cart"
    />
  );
}
