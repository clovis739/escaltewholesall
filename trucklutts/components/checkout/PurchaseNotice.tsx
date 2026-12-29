"use client";

/** Reusable purchase notice; translations and links follow the customer's chosen language. */
import Link from "next/link";
import { useI18n } from "@/i18n/client";
import { PURCHASE_POLICY } from "@/content/purchase-policy";
import { PaymentMethodIcon } from "./PaymentMethodIcon";

export function PurchaseNotice({
  payments = true,
  reseller = true,
}: {
  payments?: boolean;
  reseller?: boolean;
}) {
  const { t, lh } = useI18n();
  return (
    <section
      aria-label={t("Purchase information")}
      className="space-y-4 rounded-xl bg-sand/40 p-4 text-sm leading-relaxed sm:p-5"
    >
      {payments && (
        <div>
          <h2 className="font-display text-lg font-semibold">{t("Payment options")}</h2>
          <div className="mt-3 flex flex-wrap items-center gap-4">
            <span className="inline-flex items-center gap-2">
              <PaymentMethodIcon methodId="WIRE" icon="transfer" />
              <span>{t("Bank Transfer / ACH")}</span>
            </span>
            <span className="inline-flex items-center gap-2">
              <PaymentMethodIcon methodId="ZELLE" icon="bank" />
              <span>Zelle</span>
            </span>
          </div>
          <p className="mt-3">{t(PURCHASE_POLICY.bankDescription)}</p>
          <p className="mt-2">{t(PURCHASE_POLICY.shipping)}</p>
        </div>
      )}
      {reseller && <p>{t(PURCHASE_POLICY.reseller)}</p>}
      <p className="font-semibold">{t(PURCHASE_POLICY.finalSales)}</p>
      <p className="text-muted">
        {t(PURCHASE_POLICY.privacy)}{" "}
        <Link href={lh("/legal/privacy")} className="font-semibold text-signal-dark underline">
          {t("Privacy Policy")}
        </Link>
      </p>
      <p className="flex flex-wrap gap-3">
        <Link href={lh("/legal/terms")} className="text-signal-dark underline">
          {t("Terms")}
        </Link>
        <Link href={lh("/legal/returns-and-disputes")} className="text-signal-dark underline">
          {t("Sales & order problems policy")}
        </Link>
      </p>
    </section>
  );
}
