"use client";

/**
 * @file Provides the print button interface used for customer orders. Parent pages pass in the
 * information to display; this file groups the related presentation and interaction code.
 */

import { Printer } from "lucide-react";

/**
 * Builds the print button part of the customer orders interface. The caller supplies its current
 * data and options; this function returns the content and controls displayed for that section.
 */
export function PrintButton({ label = "Print" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className="btn-primary">
      <Printer aria-hidden className="h-4 w-4" /> {label}
    </button>
  );
}
