/** Shared purchasing copy for product pages, checkout, policies and order messages. */
export const PURCHASE_POLICY = {
  version: "final-sales-2026-11-30",
  bankName: "Wire / ACH bank transfer",
  bankDescription:
    "After order approval, we email ACH payment instructions. Use your order number as the payment reference. Orders ship only after funds clear.",
  bankInstructions:
    "Once your order has been approved, we will email ACH instructions so you can pay directly into our bank account. Use your order number as the payment reference. Your order will not ship until the funds have cleared.",
  zelleDescription:
    "Pay via Zelle after order approval. We email the recipient details; include your order number as the payment reference.",
  shipping:
    "After payment has cleared, we will email shipping information within 24–28 hours. Check your email for shipping instructions.",
  reseller:
    "To third-party sellers: We are not an authorized distributor for the items we sell. We cannot provide brand authorization letters or manufacturer/distributor documents beyond our sales invoices. Complete your own marketplace and resale checks before ordering.",
  finalSales:
    "All sales are final. No cancellations, returns or exchanges after placing an order, except where required by law or for a remedy agreed in writing for an order problem.",
  privacy:
    "Your personal data is used to process your order and support your experience on this website, as described in our Privacy Policy.",
};

/** Store the accepted version on new orders without changing the terms of older orders. */
export function withPurchasePolicy(notes?: string | null): string {
  return [notes?.trim(), `[Sales policy accepted: ${PURCHASE_POLICY.version}]`]
    .filter(Boolean)
    .join("\n");
}

export function acceptsFinalSales(notes?: string | null): boolean {
  return Boolean(notes?.includes(`[Sales policy accepted: ${PURCHASE_POLICY.version}]`));
}

/** Keep the acceptance audit marker out of buyer notes, messages and email content. */
export function customerPurchaseNotes(notes?: string | null): string {
  return (notes ?? "").replace(/\[Sales policy accepted: final-sales-[\d-]+\]/g, "").trim();
}

/** Merchandise can only ship once full cleared payment is recorded. */
export function shipmentPaymentPending(order: {
  notes?: string | null;
  paidAt?: Date | null;
  amountPaidCents: number;
  totalCents: number;
}): boolean {
  return (
    acceptsFinalSales(order.notes) && (!order.paidAt || order.amountPaidCents < order.totalCents)
  );
}
