"use server";

/**
 * @file Handles requests that change staff order-management tasks. These functions run on the
 * server, where form entries and access rules can be checked before saved data changes.
 */

import { revalidatePath } from "@/lib/public-cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireStaff } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { withFlash } from "@/components/admin/flashUrl";
import { notifyOrderEvent } from "@/lib/status-email";
import { shipmentPaymentPending } from "@/content/purchase-policy";

/**
 * Admin order workflow (staff with the "orders" permission). Buyer-facing flows stay in
 * ./orders.ts. Every action redirects back to the order page with a flash message and writes an
 * audit entry (target = order number, so the order timeline can show it).
 */

const idSchema = z.string().min(1).max(64);

/**
 * Retrieves load for staff order-management tasks. Callers use the returned information to prepare
 * the next screen or operation. Its database work reads saved order records.
 */
async function load(fd: FormData) {
  const id = idSchema.safeParse(fd.get("id"));
  const { user } = await requireStaff("orders", "/dashboard/orders");
  if (!id.success) redirect(withFlash("/dashboard/orders", "Order not found", "error"));
  const order = await db.order.findUnique({
    where: { id: id.data },
    include: { items: { include: { lot: true } } },
  });
  if (!order) redirect(withFlash("/dashboard/orders", "Order not found", "error"));
  return { user, order, back: `/dashboard/orders/${order.id}` };
}

/**
 * Refreshes the affected staff order-management tasks views after their underlying data changes.
 * This keeps later page reads from continuing to show stale information.
 */
function refresh(id: string) {
  revalidatePath(`/dashboard/orders/${id}`);
  revalidatePath("/dashboard/orders");
  revalidatePath(`/orders/${id}`);
  revalidatePath("/dashboard", "layout"); // sidebar badge + overview
}

/**
 * Applies the confirm order operation for staff order-management tasks. Its database work changes
 * saved order records.
 */
export async function confirmOrder(fd: FormData) {
  const { user, order, back } = await load(fd);
  if (!(await applyConfirm(user, order)))
    redirect(withFlash(back, "Only pending orders can be confirmed", "error"));
  refresh(order.id);
  redirect(withFlash(back, "Order confirmed"));
}

type Staff = Awaited<ReturnType<typeof load>>["user"];
type LoadedOrder = Awaited<ReturnType<typeof load>>["order"];

/** PENDING → CONFIRMED ("Processing"). False when the order isn't pending. */
async function applyConfirm(user: Staff, order: LoadedOrder) {
  if (order.status !== "PENDING") return false;
  await db.order.update({ where: { id: order.id }, data: { status: "CONFIRMED" } });
  await notifyOrderEvent(order.id, "approved");
  await logAudit(user, "order.confirm", order.number, "PENDING → CONFIRMED");
  return true;
}

/**
 * Applies the mark order paid operation for staff order-management tasks. Its database work
 * changes saved order records.
 */
export async function markOrderPaid(fd: FormData) {
  const { user, order, back } = await load(fd);
  if (order.status === "CANCELLED") redirect(withFlash(back, "This order is cancelled", "error"));
  if (order.paidAt) redirect(withFlash(back, "This order is already marked paid", "info"));
  await applyPaid(user, order);
  refresh(order.id);
  redirect(withFlash(back, "Payment recorded"));
}

/** Records full payment (a pending order becomes confirmed). False when cancelled or paid. */
async function applyPaid(user: Staff, order: LoadedOrder) {
  if (order.status === "CANCELLED" || order.paidAt) return false;
  const method = order.paymentMethod;
  const status = order.status === "PENDING" ? "CONFIRMED" : order.status;
  await db.order.update({
    where: { id: order.id },
    data: { paidAt: new Date(), amountPaidCents: order.totalCents, paymentMethod: method, status },
  });
  await logAudit(
    user,
    "order.paid",
    order.number,
    `${method}${status !== order.status ? ` · ${order.status} → ${status}` : ""}`,
  );
  return true;
}

const shipSchema = z.object({
  trackingNo: z.string().trim().max(80).optional().default(""),
  carrier: z.string().trim().max(60).optional().default(""),
});

/**
 * Applies the mark order shipped operation for staff order-management tasks. Its database work
 * changes saved order records.
 */
export async function markOrderShipped(fd: FormData) {
  const { user, order, back } = await load(fd);
  if (shipmentPaymentPending(order))
    redirect(
      withFlash(
        back,
        "Record cleared payment in full before shipping or releasing this order",
        "error",
      ),
    );

  const parsed = shipSchema.safeParse({
    trackingNo: fd.get("trackingNo") ?? "",
    carrier: fd.get("carrier") ?? "",
  });
  if (!parsed.success) redirect(withFlash(back, "Tracking number or carrier is too long", "error"));
  const { trackingNo, carrier } = parsed.data;
  if (order.status !== "CONFIRMED" && order.status !== "SHIPPED")
    redirect(withFlash(back, "Confirm the order before shipping it", "error"));
  if (order.deliveryMethod !== "PICKUP" && !trackingNo)
    redirect(withFlash(back, "Enter the freight PRO / tracking number", "error"));
  const updating = order.status === "SHIPPED";
  await db.order.update({
    where: { id: order.id },
    data: {
      status: "SHIPPED",
      trackingNo: trackingNo || null,
      carrier: carrier || null,
      ...(updating ? {} : { shippedAt: new Date() }),
    },
  });
  await notifyOrderEvent(order.id, updating ? "tracking" : "shipped");
  await logAudit(
    user,
    "order.shipped",
    order.number,
    [
      updating ? "tracking updated" : "CONFIRMED → SHIPPED",
      carrier,
      trackingNo && `tracking ${trackingNo}`,
    ]
      .filter(Boolean)
      .join(" · "),
  );
  refresh(order.id);
  redirect(
    withFlash(
      back,
      updating
        ? "Tracking updated"
        : order.deliveryMethod === "PICKUP"
          ? "Marked as picked up"
          : "Marked as shipped",
    ),
  );
}

/**
 * Applies the mark order delivered operation for staff order-management tasks. Its database work
 * changes saved order records.
 */
export async function markOrderDelivered(fd: FormData) {
  const { user, order, back } = await load(fd);
  if (!(await applyDelivered(user, order)))
    redirect(withFlash(back, "Only shipped orders can be marked delivered", "error"));
  refresh(order.id);
  redirect(withFlash(back, "Marked as delivered"));
}

/** SHIPPED → DELIVERED ("Completed"). False when the order hasn't shipped. */
async function applyDelivered(user: Staff, order: LoadedOrder) {
  if (order.status !== "SHIPPED") return false;
  await db.order.update({
    where: { id: order.id },
    data: { status: "DELIVERED", deliveredAt: new Date() },
  });
  await notifyOrderEvent(order.id, "delivered");
  await logAudit(user, "order.delivered", order.number, "SHIPPED → DELIVERED");
  return true;
}

/**
 * Cancels an order that hasn't shipped. Lots get their quantity back (and go live again if they
 * had sold out and weren't hidden). A promo code's use count is given back. Refunds for money
 * already received are handled outside the site.
 */
export async function adminCancelOrder(fd: FormData) {
  const { user, order, back } = await load(fd);
  if (!(await applyCancel(user, order)))
    redirect(withFlash(back, "Shipped, delivered or cancelled orders can't be cancelled", "error"));
  refresh(order.id);
  revalidatePath("/lots");
  redirect(
    withFlash(
      back,
      order.paidAt ? "Order cancelled. Refund the payment manually." : "Order cancelled",
    ),
  );
}

/** Cancels a pending/confirmed order, restoring stock and promo uses. False otherwise. */
async function applyCancel(user: Staff, order: LoadedOrder) {
  if (!["PENDING", "CONFIRMED"].includes(order.status)) return false;
  await db.$transaction([
    db.order.update({
      where: { id: order.id },
      data: { status: "CANCELLED", cancelledAt: new Date() },
    }),
    ...order.items.map((i) =>
      db.lot.update({
        where: { id: i.lotId },
        data: {
          available: { increment: i.quantity },
          ...(i.lot.status === "SOLD_OUT" ? { status: "ACTIVE" } : {}),
        },
      }),
    ),
    ...(order.promoCode
      ? [
          db.promo.updateMany({
            where: { code: order.promoCode, uses: { gt: 0 } },
            data: { uses: { decrement: 1 } },
          }),
        ]
      : []),
  ]);
  await notifyOrderEvent(order.id, "cancelled");
  await logAudit(
    user,
    "order.cancel",
    order.number,
    `${order.status} → CANCELLED${order.paidAt ? " · was paid: refund manually" : ""}`,
  );
  return true;
}

/**
 * Applies the save order notes operation for staff order-management tasks. Its database work
 * changes saved order records.
 */
export async function saveOrderNotes(fd: FormData) {
  const { user, order, back } = await load(fd);
  const notes = String(fd.get("adminNotes") ?? "")
    .trim()
    .slice(0, 4000);
  await db.order.update({ where: { id: order.id }, data: { adminNotes: notes || null } });
  await logAudit(
    user,
    "order.note",
    order.number,
    notes ? `${notes.length} characters` : "cleared",
  );
  revalidatePath(back);
  redirect(withFlash(back, "Notes saved"));
}

const BULK_ORDER_OPS = {
  processing: { apply: applyConfirm, done: "moved to Processing" },
  paid: { apply: applyPaid, done: "marked paid" },
  completed: { apply: applyDelivered, done: "marked Completed" },
  cancel: { apply: applyCancel, done: "cancelled" },
} as const;

/** Keeps the "back" address inside the orders list. */
function ordersBack(v: FormDataEntryValue | null) {
  const s = typeof v === "string" ? v : "";
  return s.startsWith("/dashboard/orders") && !s.startsWith("//") ? s : "/dashboard/orders";
}

/**
 * Bulk actions from the orders list, like WooCommerce's "Change status to…". Each order goes
 * through the same rules (and buyer emails) as its own page; orders a step doesn't fit are skipped.
 */
export async function bulkOrders(fd: FormData) {
  const back = ordersBack(fd.get("back"));
  const { user } = await requireStaff("orders", back);
  const op = String(fd.get("op") ?? "") as keyof typeof BULK_ORDER_OPS;
  const ids = [...new Set(fd.getAll("ids").map(String))].slice(0, 100);
  if (!Object.hasOwn(BULK_ORDER_OPS, op))
    redirect(withFlash(back, "Choose a bulk action", "error"));
  if (!ids.length) redirect(withFlash(back, "Select at least one order", "error"));
  const orders = await db.order.findMany({
    where: { id: { in: ids } },
    include: { items: { include: { lot: true } } },
  });
  let done = 0;
  for (const order of orders) if (await BULK_ORDER_OPS[op].apply(user, order)) done++;
  const skipped = orders.length - done;
  for (const o of orders) revalidatePath(`/orders/${o.id}`);
  revalidatePath("/dashboard/orders");
  revalidatePath("/dashboard", "layout");
  if (op === "cancel" && done) revalidatePath("/lots");
  redirect(
    withFlash(
      back,
      `${done} order${done === 1 ? "" : "s"} ${BULK_ORDER_OPS[op].done}${skipped ? ` · ${skipped} skipped (not at that step)` : ""}`,
      done ? "success" : "error",
    ),
  );
}
