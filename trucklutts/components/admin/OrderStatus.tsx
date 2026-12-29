/**
 * @file Order statuses as staff see them in the admin, with the names and colours WooCommerce
 * uses. Buyers keep the shop's own wording (lib/commerce ORDER_STATUS_LABEL); only the label
 * changes here, the stored status codes stay the same.
 */

/** Admin name for each stored order status, in WooCommerce terms. */
export const ADMIN_ORDER_STATUS: Record<string, string> = {
  PENDING: "Pending payment",
  CONFIRMED: "Processing",
  SHIPPED: "Shipped",
  DELIVERED: "Completed",
  CANCELLED: "Cancelled",
};

/** One-line help for each status, shown as a tooltip and in the order page. */
export const ADMIN_ORDER_STATUS_HELP: Record<string, string> = {
  PENDING: "Placed, waiting for payment or for us to confirm it.",
  CONFIRMED: "Confirmed: get it ready and ship it.",
  SHIPPED: "On its way (or handed over at pickup).",
  DELIVERED: "Delivered. Nothing left to do.",
  CANCELLED: "Cancelled. Stock was put back on sale.",
};

const COLORS: Record<string, string> = {
  PENDING: "bg-[#e5e5e5] text-[#454545]",
  CONFIRMED: "bg-[#c9e6fb] text-[#2c4700]",
  SHIPPED: "bg-[#f8dda7] text-[#573b00]",
  DELIVERED: "bg-[#c8d7e1] text-[#003d66]",
  CANCELLED: "bg-[#eba3a3] text-[#570000]",
};

/** Admin label for a status (unknown codes are shown as they are). */
export const adminOrderStatus = (s: string) => ADMIN_ORDER_STATUS[s] ?? s;

/** Tailwind classes for a status's colours. */
export const orderStatusClass = (s: string) => COLORS[s] ?? COLORS.PENDING;

/** WooCommerce-style status label: a rounded tag with the status colour. */
export function OrderStatusPill({
  status,
  className = "",
}: {
  status: string;
  className?: string;
}) {
  return (
    <span
      title={ADMIN_ORDER_STATUS_HELP[status]}
      className={`inline-flex items-center whitespace-nowrap rounded px-2 py-0.5 text-xs font-semibold ${orderStatusClass(status)} ${className}`}
    >
      {adminOrderStatus(status)}
    </span>
  );
}
