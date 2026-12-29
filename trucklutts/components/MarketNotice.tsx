/**
 * @file Provides the market notice interface used for market notice. Parent pages pass in the
 * information to display; this file groups the related presentation and interaction code.
 */

export function MarketNotice({ checkout = false }: { checkout?: boolean; locale?: "en" | "es" }) {
  return (
    <div className="rounded-xl border border-line bg-sand px-4 py-3 text-xs leading-relaxed text-ink">
      Prices are listed in USD.{" "}
      {checkout
        ? "Your request remains pending. Confirm availability, transport, import costs and the final total before payment."
        : "Transport and import costs are confirmed separately."}
    </div>
  );
}
