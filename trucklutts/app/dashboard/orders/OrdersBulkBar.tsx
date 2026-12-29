"use client";

/**
 * @file Bulk action bar for the orders list, like WooCommerce's "Bulk actions → Change status to…".
 * Row checkboxes live in the table and join this form with form="orders-bulk-form" name="ids".
 */

import { useEffect, useRef, useState } from "react";
import { bulkOrders } from "@/app/actions/orderAdmin";
import { Select } from "@/components/ui/Select";
import { SubmitButton } from "@/components/SubmitButton";

const ORDERS_BULK_FORM = "orders-bulk-form"; // keep in sync with the orders page

const boxes = () =>
  Array.from(
    document.querySelectorAll<HTMLInputElement>(`input[name="ids"][form="${ORDERS_BULK_FORM}"]`),
  );

/** Select-all, a live count, the action list and Apply. */
export function OrdersBulkBar({ back }: { back: string }) {
  const [count, setCount] = useState(0);
  const allRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onChange = (e: Event) => {
      const t = e.target as HTMLInputElement;
      if (t?.name !== "ids" || t.getAttribute("form") !== ORDERS_BULK_FORM) return;
      // Keep the desktop row and its phone card copy in step.
      for (const b of boxes()) if (b.value === t.value) b.checked = t.checked;
      const all = boxes();
      const ids = new Set(all.filter((b) => b.checked).map((b) => b.value));
      const total = new Set(all.map((b) => b.value)).size;
      setCount(ids.size);
      if (allRef.current) {
        allRef.current.checked = total > 0 && ids.size === total;
        allRef.current.indeterminate = ids.size > 0 && ids.size < total;
      }
    };
    document.addEventListener("change", onChange);
    return () => document.removeEventListener("change", onChange);
  }, []);

  const toggleAll = (on: boolean) => {
    const all = boxes();
    for (const b of all) b.checked = on;
    setCount(on ? new Set(all.map((b) => b.value)).size : 0);
  };

  return (
    <form
      id={ORDERS_BULK_FORM}
      action={bulkOrders}
      onSubmit={(e) => {
        const op = new FormData(e.currentTarget).get("op");
        if (!count) {
          e.preventDefault();
          alert("Select at least one order first.");
        } else if (
          op === "cancel" &&
          !confirm(
            `Cancel ${count} order${count === 1 ? "" : "s"}? Buyers are emailed and stock goes back on sale.`,
          )
        )
          e.preventDefault();
      }}
      className="flex flex-wrap items-center gap-2 bg-sand/30 px-4 py-2.5 sm:px-5"
    >
      <input type="hidden" name="back" value={back} />
      <label className="flex items-center gap-2 text-xs font-semibold">
        <input
          ref={allRef}
          type="checkbox"
          className="h-4 w-4 accent-signal"
          onChange={(e) => toggleAll(e.target.checked)}
        />
        Select all on page
      </label>
      <span className="text-xs text-muted" aria-live="polite">
        {count ? `${count} selected` : "None selected"}
      </span>
      <div className="flex w-full flex-wrap items-center gap-2 sm:ml-auto sm:w-auto">
        <div className="min-w-0 flex-1 sm:w-60 sm:flex-none">
          <Select
            name="op"
            defaultValue=""
            aria-label="Bulk action"
            className="input py-1.5 text-sm"
            required
          >
            <option value="" disabled>
              Bulk actions…
            </option>
            <option value="processing">Change status to Processing</option>
            <option value="paid">Mark paid</option>
            <option value="completed">Change status to Completed</option>
            <option value="cancel">Cancel orders</option>
          </Select>
        </div>
        <SubmitButton className="btn-dark py-1.5 text-xs" pendingText="Applying…">
          Apply
        </SubmitButton>
      </div>
    </form>
  );
}
