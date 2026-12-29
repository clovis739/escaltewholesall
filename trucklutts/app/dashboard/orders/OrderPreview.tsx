"use client";

/**
 * @file The eye button in the orders list that opens a quick look at one order (buyer, ship-to,
 * items and totals) without leaving the list, like WooCommerce's order preview.
 */

import { useRef } from "react";
import Link from "next/link";
import { Eye, X } from "lucide-react";

export type OrderPreviewData = {
  id: string;
  number: string;
  status: string;
  statusLabel: string;
  statusClass: string;
  buyer: string;
  email: string;
  phone: string | null;
  address: string;
  delivery: string;
  payment: string;
  paid: string;
  note: string | null;
  items: { title: string; quantity: number; total: string }[];
  subtotal: string;
  discount: string | null;
  shipping: string;
  total: string;
};

/** Eye button + modal dialog. */
export function OrderPreview({ o }: { o: OrderPreviewData }) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button
        type="button"
        onClick={() => ref.current?.showModal()}
        className="grid h-7 w-7 shrink-0 place-items-center rounded-md border border-line text-muted hover:border-ink hover:text-ink"
        aria-label={`Preview order ${o.number}`}
        title="Preview"
      >
        <Eye aria-hidden className="h-3.5 w-3.5" />
      </button>
      <dialog
        ref={ref}
        onClick={(e) => e.target === ref.current && ref.current?.close()}
        className="m-auto w-[min(40rem,calc(100vw-2rem))] rounded-2xl p-0 text-left text-ink shadow-xl backdrop:bg-black/40"
      >
        <div className="flex items-center gap-3 border-b border-line px-5 py-4">
          <h2 className="font-display text-lg font-bold">Order {o.number}</h2>
          <span className={`rounded px-2 py-0.5 text-xs font-semibold ${o.statusClass}`}>
            {o.statusLabel}
          </span>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="ml-auto grid h-8 w-8 place-items-center rounded-md text-muted hover:bg-sand hover:text-ink"
            aria-label="Close preview"
          >
            <X aria-hidden className="h-4 w-4" />
          </button>
        </div>
        <div className="max-h-[70vh] space-y-5 overflow-y-auto px-5 py-4 text-sm">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <p className="label mb-1">Buyer</p>
              <p className="font-semibold">{o.buyer}</p>
              <p className="break-all text-muted">{o.email}</p>
              {o.phone && <p className="text-muted">{o.phone}</p>}
              <p className="mt-2 text-xs">
                <span className="text-muted">Payment:</span> {o.payment} · {o.paid}
              </p>
            </div>
            <div>
              <p className="label mb-1">Ship to</p>
              <address className="whitespace-pre-line not-italic">{o.address || "—"}</address>
              <p className="mt-2 text-xs">
                <span className="text-muted">Delivery:</span> {o.delivery}
              </p>
            </div>
          </div>
          {o.note && (
            <div className="rounded-lg bg-sand/60 p-3">
              <p className="label mb-1">Buyer note</p>
              <p className="whitespace-pre-wrap break-words">{o.note}</p>
            </div>
          )}
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-xs text-muted">
                <th className="py-2 font-semibold">Product</th>
                <th className="py-2 text-center font-semibold">Qty</th>
                <th className="py-2 text-right font-semibold">Total</th>
              </tr>
            </thead>
            <tbody>
              {o.items.map((i, n) => (
                <tr key={n} className="border-b border-line/60">
                  <td className="py-2 pr-3">{i.title}</td>
                  <td className="py-2 text-center tabular-nums">{i.quantity}</td>
                  <td className="py-2 text-right tabular-nums">{i.total}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <dl className="ml-auto max-w-xs space-y-1">
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Subtotal</dt>
              <dd className="tabular-nums">{o.subtotal}</dd>
            </div>
            {o.discount && (
              <div className="flex justify-between gap-4">
                <dt className="text-muted">Discount</dt>
                <dd className="tabular-nums text-moss">−{o.discount}</dd>
              </div>
            )}
            <div className="flex justify-between gap-4">
              <dt className="text-muted">Shipping</dt>
              <dd className="tabular-nums">{o.shipping}</dd>
            </div>
            <div className="flex justify-between gap-4 font-bold">
              <dt>Total</dt>
              <dd className="tabular-nums">{o.total}</dd>
            </div>
          </dl>
        </div>
        <div className="flex justify-end gap-2 border-t border-line px-5 py-3">
          <button type="button" onClick={() => ref.current?.close()} className="btn-ghost py-2">
            Close
          </button>
          <Link href={`/dashboard/orders/${o.id}`} className="btn-dark py-2">
            Edit order
          </Link>
        </div>
      </dialog>
    </>
  );
}
