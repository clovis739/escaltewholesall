/**
 * @file Website page for /checkout. It brings together the data and screen sections used at this
 * address; shared components handle the individual controls.
 */

import { lotCover } from "@/lib/lotImages";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getGuestSince, getCurrentUser } from "@/lib/auth";
import { getCart, parseBuyNow } from "@/lib/cart";
import { CheckoutForm } from "./CheckoutForm";
import { PrevIcon } from "@/components/Icons";
import { Lock } from "lucide-react";
import { privateMetadataT } from "@/lib/seo";
import { getSetting } from "@/lib/settings";
import { GaEvent } from "@/components/analytics/GaEvent";
import { gaMoney } from "@/lib/analytics";
import { getI18n } from "@/i18n/server";
import { db } from "@/lib/db";
import { findBlockingOrder } from "@/lib/order-placement";
import { ExistingOrderNotice } from "@/components/checkout/ExistingOrderNotice";
import { whatsappNumber, whatsappPaymentMethods } from "@/lib/whatsapp-order";
import { isCheckoutPayment } from "@/lib/payment-methods";
import { getFxRates } from "@/lib/fx";
import { GUEST_ROLE } from "@/lib/guest";
import { WhatsAppOrder } from "@/components/WhatsAppOrder";

/**
 * Builds the page title and information used by search results and shared links. It returns
 * metadata to the framework rather than adding visible page content.
 */
export const generateMetadata = () => privateMetadataT("Checkout");

/**
 * Builds the checkout page from its current inputs and shared components. The returned screen is
 * displayed at this file's route.
 */
export default async function CheckoutPage({
  searchParams,
}: {
  searchParams: Promise<{ buy?: string; qty?: string }>;
}) {
  // "Buy now" on a product checks out that one lot; the saved cart is left exactly as it is.
  const query = await searchParams;
  const buyNow = parseBuyNow(query.buy, query.qty);
  const user = await getCurrentUser();
  const guest = !user || user.role === GUEST_ROLE;
  const blockingOrder = user && (await findBlockingOrder(db, user.id));
  if (blockingOrder) {
    const since = await getGuestSince();
    return (
      <ExistingOrderNotice
        order={blockingOrder}
        showLink={!since || blockingOrder.createdAt >= since}
      />
    );
  }
  const { t, lh } = await getI18n();
  const [cart, checkout, fx] = await Promise.all([
    getCart(user?.id, undefined, buyNow),
    getSetting("checkout"),
    getFxRates(),
  ]);
  const business = await getSetting("business");
  const whatsappOn = !!whatsappNumber(business.whatsapp);
  if (cart.items.length === 0 || cart.minimumsUnmet.length > 0 || cart.unavailable.length > 0)
    redirect(lh("/cart"));

  return (
    <div className="container-pp py-8">
      <GaEvent
        name="begin_checkout"
        params={{
          currency: "USD",
          value: gaMoney(cart.subtotalCents - cart.discountCents),
          ...(cart.promo?.ok && cart.promoCode ? { coupon: cart.promoCode } : {}),
          items: cart.items.map((i) => ({
            item_id: i.lot.sku,
            item_name: i.lot.title,
            price: gaMoney(i.unitCents),
            quantity: i.quantity,
            item_category: i.lot.category.name,
          })),
        }}
      />
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <Link href={lh("/cart")} className="text-xs text-muted hover:underline">
            <PrevIcon />
            {t("Back to cart")}
          </Link>
          <h1 className="font-display text-3xl font-bold">{t("Checkout")}</h1>
        </div>
        <p className="flex items-center gap-2 text-xs text-muted">
          <Lock aria-hidden className="h-4 w-4" />
          {t("Secure checkout")}
        </p>
      </div>
      {whatsappOn && (
        <section
          className="mb-6 grid gap-4 rounded-2xl border border-signal/30 bg-sand p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_340px] lg:items-center"
          aria-label={t("Order through WhatsApp")}
        >
          <div>
            <h2 className="font-display text-lg font-bold">{t("Order through WhatsApp")}</h2>
            <p className="mt-1 text-sm text-muted">
              {t(
                "Prefer to order with our team? Share the items in your cart on WhatsApp to confirm availability, delivery and the final total.",
              )}
            </p>
          </div>
          <WhatsAppOrder
            label="Buy on WhatsApp"
            formId="checkout-order-form"
            discountCents={cart.discountCents}
            items={cart.items.map((item) => ({
              title: item.lot.title,
              slug: item.lot.slug,
              quantity: item.quantity,
              unitCents: item.unitCents,
              itemsPerLot: item.lot.units,
              palletsPerLot: item.lot.palletCount,
            }))}
          />
        </section>
      )}

      <CheckoutForm
        items={cart.items.map((i) => ({
          id: i.id,
          slug: i.lot.slug,
          title: t(i.lot.title),
          hue: i.lot.category.hue,
          img: lotCover(i.lot, 160, 4 / 3).src,
          sellerId: i.lot.sellerId,
          sellerName: i.lot.seller.name,
          lotSize: i.lot.lotSize,
          palletCount: i.lot.palletCount,
          condition: i.lot.condition,
          units: i.lot.units,
          quantity: i.quantity,
          unitCents: i.unitCents,
        }))}
        shipLines={cart.shipLines}
        buyNow={buyNow && { lotId: buyNow.lotId, quantity: cart.items[0]?.quantity ?? 1 }}
        fx={fx}
        subtotalCents={cart.subtotalCents}
        discountCents={cart.discountCents}
        promoCode={cart.promo?.ok ? cart.promoCode : ""}
        discountLabel={cart.discountLabel}
        pickupAvailable={false}
        net30Approved={user?.certStatus === "APPROVED"}
        taxExempt={user?.certStatus === "APPROVED"}
        email={guest ? "" : user.email}
        whatsappOrder={
          whatsappOn && (
            <WhatsAppOrder
              label="Buy on WhatsApp"
              formId="checkout-order-form"
              discountCents={cart.discountCents}
              items={cart.items.map((item) => ({
                title: item.lot.title,
                slug: item.lot.slug,
                quantity: item.quantity,
                unitCents: item.unitCents,
                itemsPerLot: item.lot.units,
                palletsPerLot: item.lot.palletCount,
              }))}
            />
          )
        }
        config={{
          paymentTitle: checkout.paymentTitle,
          methods: whatsappPaymentMethods(checkout.paymentMethods, business.whatsapp)
            .filter((m) => m.enabled && (!guest || m.id !== "NET30") && isCheckoutPayment(m.id))
            .map(({ id, name, description, instructions, icon, logo }) => ({
              id,
              name,
              description,
              instructions,
              icon,
              logo,
            })),
          fields: checkout.fields,
          customFields: checkout.customFields,
        }}
        defaults={
          // A guest record can be reached by anyone typing its email, so it never pre-fills an address.
          guest
            ? {
                shipName: "",
                shipAddress: "",
                shipCity: "",
                shipRegion: "",
                shipPostal: "",
                shipCountry: "Mexico",
                phone: "",
              }
            : {
                shipName: user.businessName ?? user.name,
                shipAddress: user.shipAddress ?? "",
                shipCity: user.shipCity ?? "",
                shipRegion: user.shipRegion ?? "",
                shipPostal: user.shipPostal ?? "",
                shipCountry: user.shipCountry ?? "Mexico",
                phone: user.phone ?? "",
              }
        }
      />
    </div>
  );
}
