/** Display the unit price consistently on cards and product pages. */
import { liveLotPricing, type PalletPricing } from "@/lib/pallet-pricing";
import { getI18n } from "@/i18n/server";

export async function PalletPrice({
  pricing: saved,
  lot,
}: {
  pricing: PalletPricing;
  lot: { units: number; palletCount: number; priceCents: number };
}) {
  const pricing = liveLotPricing(saved, lot);
  const { t, money } = await getI18n();
  return (
    <div className="space-y-1 text-sm">
      <p className="font-semibold text-signal-dark">
        {money(pricing.unit_cents)} {t(`per ${pricing.unit}`)}
      </p>
    </div>
  );
}
