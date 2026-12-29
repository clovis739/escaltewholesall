/**
 * @file Connects saved business contact settings and the current buyer to the WhatsApp purchase
 * control. Missing numbers and unavailable lots produce a disabled state instead of a broken
 * purchase link.
 */

import { getI18n } from "@/i18n/server";
import { MessageCircle } from "lucide-react";
import { getSetting } from "@/lib/settings";
import { requestSiteUrl } from "@/lib/site-url";
import { whatsappNumber, type WhatsAppOrderItem } from "@/lib/whatsapp-order";
import type { WhatsAppCustomer } from "@/lib/whatsapp-order";
import { getCurrentUser } from "@/lib/auth";
import { WhatsAppPurchaseButton } from "./WhatsAppPurchaseButton";
import { CATALOG_PREVIEW } from "@/lib/catalog-preview";
import { catalog } from "@/data/truckloads";
import { liveLotPricing } from "@/lib/pallet-pricing";

/**
 * Loads the business WhatsApp number and the signed-in buyer's allowed contact fields. It provides
 * an enabled purchase control only when a destination number and available lot permit ordering.
 */
export async function WhatsAppOrder({
  items,
  orderNumber,
  label = "Buy on WhatsApp",
  showUnavailable = true,
  compact = false,
  disabled = false,
  formId,
  discountCents = 0,
  customer: savedCustomer,
}: {
  items: WhatsAppOrderItem[];
  orderNumber?: string;
  label?: string;
  showUnavailable?: boolean;
  compact?: boolean;
  disabled?: boolean;
  formId?: string;
  discountCents?: number;
  customer?: WhatsAppCustomer;
}) {
  const { t } = await getI18n();
  const business = await getSetting("business");
  const user = await getCurrentUser();
  const customer: WhatsAppCustomer = {
    ...(user
      ? {
          name: user.name,
          email: user.email,
          phone: user.phone ?? "",
          businessName: user.businessName ?? "",
          receivingName: user.businessName ?? user.name,
          address: [
            user.shipAddress,
            user.shipCity,
            user.shipRegion,
            user.shipPostal,
            user.shipCountry,
          ]
            .filter(Boolean)
            .join(", "),
        }
      : {}),
    ...savedCustomer,
  };
  const number = whatsappNumber(business.whatsapp);
  if (number && !disabled)
    return (
      <div className="space-y-2" data-whatsapp-order="available">
        <WhatsAppPurchaseButton
          number={number}
          business={business.name}
          base={await requestSiteUrl()}
          items={items.map((item) => {
            const saved = catalog.products.find(
              (product) => product.slug === item.slug,
            )?.pallet_pricing;
            const rate = saved
              ? liveLotPricing(saved, {
                  units: item.itemsPerLot ?? saved.pieces_per_lot,
                  palletCount: item.palletsPerLot ?? saved.pallet_count,
                  priceCents: item.unitCents ?? saved.lot_price_cents,
                })
              : undefined;
            return {
              ...item,
              title: t(item.title),
              ...(rate
                ? {
                    orderUnit: "lot" as const,
                    itemCents: rate.unit_cents,
                    itemUnit: rate.unit,
                    itemsPerPallet: rate.items_per_pallet,
                    itemsPerLot: rate.pieces_per_lot,
                    palletsPerLot: rate.pallet_count,
                  }
                : {}),
            };
          })}
          customer={customer}
          orderNumber={orderNumber}
          discountCents={discountCents}
          formId={formId}
          compact={compact}
          label={CATALOG_PREVIEW ? "Ask on WhatsApp" : label}
        />
        {!compact && (
          <p className="text-xs leading-relaxed text-muted">
            {t("Review your details, then continue to the admin chat on WhatsApp.")}
          </p>
        )}
      </div>
    );
  if (!showUnavailable && !disabled) return null;
  const buttonClass = `inline-flex min-h-12 w-full cursor-not-allowed items-center justify-center gap-2 border border-signal-dark bg-signal-dark px-4 py-3 text-sm font-semibold text-white ${compact ? "rounded-md" : "rounded-full"} ${disabled ? "opacity-60" : ""}`;
  return (
    <div className="space-y-2" data-whatsapp-order={disabled ? "sold-out" : "unavailable"}>
      <button type="button" disabled className={buttonClass}>
        <MessageCircle aria-hidden className="h-4 w-4" />
        {t(label)}
      </button>
      <p
        className={
          compact
            ? "text-center text-[11px] leading-relaxed text-muted"
            : "text-xs leading-relaxed text-muted"
        }
      >
        {t(
          disabled
            ? "Sold out"
            : compact
              ? "WhatsApp ordering is not connected yet."
              : "WhatsApp ordering is not available yet. You can save your request using the checkout form or contact our team.",
        )}
      </p>
    </div>
  );
}
