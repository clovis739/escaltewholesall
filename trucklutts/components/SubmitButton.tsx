"use client";

/**
 * @file Provides the submit button interface used for submit button. Parent pages pass in the
 * information to display; this file groups the related presentation and interaction code.
 */

import { useFormStatus } from "react-dom";

/**
 * Builds the submit button part of the submit button interface. The caller supplies its current
 * data and options; this function returns the content and controls displayed for that section.
 */
export function SubmitButton({
  children,
  className = "btn-primary",
  pendingText,
  name,
  value,
}: {
  children: React.ReactNode;
  className?: string;
  pendingText?: string;
  /**
   * Optional submitter name/value (e.g. two buttons in one form). Only the clicked one shows
   * `pendingText`.
   */
  name?: string;
  value?: string;
}) {
  const { pending, data } = useFormStatus();
  const mine = !name || !data || data.get(name) === value;
  return (
    <button type="submit" name={name} value={value} className={className} disabled={pending}>
      {pending && mine ? (pendingText ?? "Working…") : children}
    </button>
  );
}
