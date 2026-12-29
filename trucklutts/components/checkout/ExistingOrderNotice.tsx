/**
 * @file Provides the existing order notice interface used for the checkout form. Parent pages pass
 * in the information to display; this file groups the related presentation and interaction code.
 */

import Link from "next/link";
import { getI18n } from "@/i18n/server";
import { ORDER_LIMIT_MESSAGE } from "@/lib/order-placement";

/**
 * Builds the existing order notice part of the the checkout form interface. The caller supplies
 * its current data and options; this function returns the content and controls displayed for that
 * section.
 */
export async function ExistingOrderNotice({
  order,
  showLink = true,
}: {
  order: { id: string; number: string };
  /** Off for a guest session that did not place this order itself. */
  showLink?: boolean;
}) {
  const { t, lh } = await getI18n();
  return (
    <div className="container-pp max-w-2xl py-10">
      <h1 className="font-display text-2xl font-bold">{t("Order already placed")}</h1>
      <p className="mt-4 text-sm text-muted" role="status">
        {t(ORDER_LIMIT_MESSAGE)}
      </p>
      {showLink && (
        <Link href={lh(`/orders/${order.id}`)} className="btn-primary mt-6">
          {t("View order {number}", { number: order.number })}
        </Link>
      )}
    </div>
  );
}
