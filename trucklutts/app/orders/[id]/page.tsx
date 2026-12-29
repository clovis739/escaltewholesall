/**
 * @file Website page for /orders/[id]. It brings together the data and screen sections used at
 * this address; shared components handle the individual controls.
 */

import { TranslatedText } from "@/components/TranslatedText";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCurrentUser, getGuestSince, ownOrdersWhere, requireUser } from "@/lib/auth";
import { validOrderKey } from "@/lib/order-access";
import { db } from "@/lib/db";

import { StatusPill } from "../StatusPill";
import { cancelOrder, reorder, submitReview } from "@/app/actions/orders";
import { acceptsFinalSales, customerPurchaseNotes } from "@/content/purchase-policy";
import { ActionForm } from "@/components/forms/ActionForm";
import { Stars } from "@/components/Stars";
import { PrevIcon } from "@/components/Icons";
import { Select } from "@/components/ui/Select";
import { privateMetadataT } from "@/lib/seo";
import { GaEvent } from "@/components/analytics/GaEvent";
import { getSetting } from "@/lib/settings";
import { paymentLabel } from "@/lib/commerce";
import { gaMoney } from "@/lib/analytics";
import { getI18n } from "@/i18n/server";
import { LOCALE_TAG } from "@/i18n/config";
import { whatsappPaymentMethods } from "@/lib/whatsapp-order";
import { WhatsAppOrder } from "@/components/WhatsAppOrder";
import { MarketNotice } from "@/components/MarketNotice";
import { findCountry, pendingTransportCosts } from "@/lib/countries";
import { CountryLabel } from "@/components/CountryFlag";
import { getFxRates } from "@/lib/fx";
import { formatLocal, localCurrency, rateNote } from "@/lib/currency";

/**
 * Builds the page title and information used by search results and shared links. It returns
 * metadata to the framework rather than adding visible page content.
 */
export const generateMetadata = () => privateMetadataT("Order details");

const STEPS = ["PENDING", "CONFIRMED", "SHIPPED", "DELIVERED"];
const PAY: Record<string, string> = { CARD: "Card", NET30: "Net 30 terms", WIRE: "Wire / ACH" };
/**
 * Provides the pay name step used by customer orders.
 */
const payName = (id: string, methods: { id: string; name: string }[]) =>
  methods.find((m) => m.id === id)?.name ?? PAY[id] ?? paymentLabel(id);

/**
 * Builds the order page from its current inputs and shared components. The returned screen is
 * displayed at this file's route.
 */
export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ placed?: string; key?: string }>;
}) {
  const { id } = await params;
  const { placed, key } = await searchParams;
  // Guest emails link here with a private key: that shows this one order, read-only.
  const keyed = validOrderKey(id, key);
  const user = keyed ? await getCurrentUser() : await requireUser(`/orders/${id}`);
  const { t, lh, locale, money } = await getI18n();
  const ownWhere = user ? await ownOrdersWhere(user.id) : null;
  const order = await db.order.findFirst({
    where: keyed ? { id } : { id, ...ownWhere },
    include: {
      items: { include: { seller: true, lot: { select: { slug: true, sku: true } } } },
      reviews: true,
    },
  });
  if (!order) notFound();
  // Reorder, cancel and reviews need the buyer's own session, not just the private link.
  const guestSince = await getGuestSince();
  const owner = user?.id === order.userId && (!guestSince || order.createdAt >= guestSince);
  // Outside the United States (Mexico included), transport and import costs are confirmed first.
  const mexicoOrder = pendingTransportCosts(order.shipCountry);
  const fx = await getFxRates();
  const localCur = localCurrency(
    findCountry(order.shipCountry)?.code,
    fx,
    locale === "es" ? "MXN" : "USD",
  );
  const checkout = await getSetting("checkout");
  const business = await getSetting("business");
  const paymentMethods = whatsappPaymentMethods(checkout.paymentMethods, business.whatsapp);
  const payMethod = paymentMethods.find((m) => m.id === order.paymentMethod);
  // New manual-payment orders receive recipient instructions only after approval.
  const payInstructions =
    payMethod?.instructions &&
    (acceptsFinalSales(order.notes)
      ? order.status === "CONFIRMED"
      : !mexicoOrder && order.status === "PENDING") &&
    order.amountPaidCents < order.totalCents
      ? payMethod.instructions
      : "";
  const step = STEPS.indexOf(order.status);

  return (
    <div className="container-pp max-w-4xl py-10">
      {mexicoOrder && (
        <div className="mb-6">
          <MarketNotice checkout locale={locale} />
        </div>
      )}
      {order.paymentMethod === "WHATSAPP" && order.status === "PENDING" && (
        <div className="card mb-6 space-y-3 p-5">
          <h2 className="font-display text-lg font-bold">
            <TranslatedText text={"Complete your order on WhatsApp"} />
          </h2>
          <p className="text-sm text-muted">
            <TranslatedText
              text={
                "Your order is saved and awaiting confirmation. Send the prepared message to arrange payment and delivery."
              }
            />
          </p>
          <WhatsAppOrder
            label="Continue order on WhatsApp"
            orderNumber={order.number}
            discountCents={order.discountCents}
            customer={{
              receivingName: order.shipName,
              address: [
                order.shipAddress,
                order.shipCity,
                order.shipRegion,
                order.shipPostal,
                order.shipCountry,
              ]
                .filter(Boolean)
                .join(", "),
              notes: customerPurchaseNotes(order.notes) || undefined,
              poNumber: order.poNumber ?? undefined,
            }}
            items={order.items.map((item) => ({
              title: item.title,
              quantity: item.quantity,
              slug: item.lot.slug,
              unitCents: item.priceCents,
            }))}
          />
        </div>
      )}
      {placed && (
        <GaEvent
          name="purchase"
          onceKey={`purchase:${order.id}`}
          params={{
            transaction_id: order.number,
            currency: "USD",
            value: gaMoney(order.totalCents),
            shipping: gaMoney(order.shippingCents),
            ...(order.promoCode ? { coupon: order.promoCode } : {}),
            items: order.items.map((i) => ({
              item_id: i.lot.sku,
              item_name: i.title,
              price: gaMoney(i.priceCents),
              quantity: i.quantity,
            })),
          }}
        />
      )}
      {placed && (
        <div className="mb-6 rounded-2xl bg-moss p-5 text-white">
          <p className="font-display text-lg font-bold">{t("Order placed — thank you!")}</p>
          <p className="text-sm text-white/80">
            {t("Our warehouse team will confirm your order and freight within one business day.")}
          </p>
        </div>
      )}
      {payInstructions && (
        <div className="mb-6 rounded-2xl bg-sand p-5">
          <p className="font-display font-bold">
            {t("How to pay with {name}", { name: payMethod?.name ?? "" })}
          </p>
          <p className="mt-1 whitespace-pre-line text-sm text-ink/80">{payInstructions}</p>
          <p className="mt-2 text-xs text-muted">
            {t("Your order number:")} <span className="font-semibold text-ink">{order.number}</span>
          </p>
        </div>
      )}
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          {owner && (
            <Link href={lh("/orders")} className="text-xs text-muted hover:underline">
              <PrevIcon />
              {t("All orders")}
            </Link>
          )}
          <h1 className="break-words font-display text-2xl font-bold sm:text-3xl">
            {t("Order")} <span className="break-all">{order.number}</span>
          </h1>
          <p className="text-sm text-muted">
            {t("Placed {date}", { date: order.createdAt.toLocaleString(LOCALE_TAG[locale]) })} ·{" "}
            {t(payName(order.paymentMethod, paymentMethods))}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <StatusPill status={order.status} />
          {owner && (
            <form action={reorder}>
              <input type="hidden" name="orderId" value={order.id} />
              <button className="btn-ghost py-2 text-xs">{t("Reorder")}</button>
            </form>
          )}
          {owner && order.status === "PENDING" && !acceptsFinalSales(order.notes) && (
            <form action={cancelOrder}>
              <input type="hidden" name="orderId" value={order.id} />
              <button className="btn-ghost py-2 text-xs text-rust">{t("Cancel order")}</button>
            </form>
          )}
        </div>
      </div>

      {order.trackingNo && (
        <p className="mb-6 rounded-xl bg-white p-4 text-sm">
          {t("Freight PRO / tracking number:")}{" "}
          <span className="break-all font-mono font-bold">{order.trackingNo}</span>
        </p>
      )}

      {order.status !== "CANCELLED" && (
        <ol className="mb-8 grid grid-cols-4 gap-2">
          {STEPS.map((s, i) => (
            <li key={s} className="space-y-1.5">
              <div className={`h-1.5 rounded-full ${i <= step ? "bg-signal" : "bg-line"}`} />
              <p
                className={`text-[11px] font-semibold sm:text-xs ${i <= step ? "text-ink" : "text-muted"}`}
              >
                {t(s.charAt(0) + s.slice(1).toLowerCase())}
              </p>
            </li>
          ))}
        </ol>
      )}

      <div className="grid grid-cols-1 gap-6 md:grid-cols-[minmax(0,1fr)_280px]">
        <div className="card h-fit min-w-0">
          {order.items.map((i) => (
            <div key={i.id} className="flex items-center justify-between gap-4 p-4 sm:p-5">
              <div className="min-w-0 break-words">
                <Link href={lh(`/lots/${i.lot.slug}`)} className="font-semibold hover:underline">
                  {i.quantity}× {t(i.title)}
                </Link>
              </div>
              <p className="shrink-0 font-display font-bold">{money(i.priceCents * i.quantity)}</p>
            </div>
          ))}
        </div>
        <div className="space-y-4">
          <div className="card space-y-2 p-5 text-sm">
            <div className="flex justify-between">
              <span>{t("Subtotal")}</span>
              <span>{money(order.subtotalCents)}</span>
            </div>
            {order.discountCents > 0 && (
              <div className="flex justify-between text-moss">
                <span>
                  {order.promoCode === "REFERRAL-WELCOME"
                    ? t("Referral welcome discount")
                    : order.promoCode === "REFERRAL-REWARD"
                      ? t("Referral reward")
                      : t("Promo {code}", { code: order.promoCode ?? "" })}
                </span>
                <span>−{money(order.discountCents)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>{t("Freight")}</span>
              <span>
                {mexicoOrder && !order.shippingCents
                  ? t("To be confirmed")
                  : order.shippingCents
                    ? money(order.shippingCents)
                    : t("Free")}
              </span>
            </div>
            <div className="flex justify-between pt-2 font-bold">
              <span>{t(mexicoOrder ? "Merchandise estimate" : "Total")}</span>
              <span className="font-display">{money(order.totalCents)}</span>
            </div>
            {localCur && (
              <p className="text-right text-xs text-muted">
                {formatLocal(order.totalCents, localCur, fx, locale)} {localCur} ·{" "}
                {t("estimate; you pay in USD")}
                {rateNote(localCur, fx).date ? ` (${rateNote(localCur, fx).date})` : ""}
              </p>
            )}
          </div>
          <div className="card break-words p-5 text-sm">
            <p className="label">{t("Deliver to")}</p>
            <p className="font-semibold">{order.shipName}</p>
            <p>{order.shipAddress}</p>
            <p>
              {order.shipCity}, {order.shipRegion} {order.shipPostal}
            </p>
            <p>
              <CountryLabel
                code={findCountry(order.shipCountry)?.code}
                name={
                  locale === "es"
                    ? (findCountry(order.shipCountry)?.es ?? order.shipCountry)
                    : order.shipCountry
                }
              />
            </p>
            <p className="mt-2 text-xs text-muted">
              {t(
                order.deliveryMethod === "PICKUP"
                  ? "Contact our team for delivery and collection information."
                  : order.dockAccess
                    ? "Dock delivery"
                    : "Liftgate delivery",
              )}
              {order.residential ? ` · ${t("residential")}` : ""}
            </p>
            {order.poNumber && (
              <p className="mt-1 text-xs">
                <TranslatedText text={"PO: "} />
                <span className="font-mono">{order.poNumber}</span>
              </p>
            )}
            {customerPurchaseNotes(order.notes) && (
              <p className="mt-1 text-xs text-ink/75">
                {t("Notes:")} {customerPurchaseNotes(order.notes)}
              </p>
            )}
          </div>
        </div>
      </div>

      {owner && order.status === "DELIVERED" && (
        <section className="mt-10">
          <h2 className="mb-4 font-display text-xl font-bold">{t("Review your order")}</h2>
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {order.items
              .filter((i, idx) => order.items.findIndex((x) => x.sellerId === i.sellerId) === idx)
              .map(({ seller }) => {
                const existing = order.reviews.find((r) => r.sellerId === seller.id);
                return (
                  <div key={seller.id} className="card p-5">
                    <p className="font-semibold">{t("How did this order go?")}</p>
                    {existing ? (
                      <div className="mt-2 text-sm">
                        <Stars value={existing.rating} />
                        <p className="mt-1 text-ink/80">{existing.body}</p>
                      </div>
                    ) : (
                      <ActionForm
                        action={submitReview}
                        submitLabel="Post review"
                        successText="Thanks for your review!"
                        className="mt-3 space-y-3"
                      >
                        <input type="hidden" name="orderId" value={order.id} />
                        <input type="hidden" name="sellerId" value={seller.id} />
                        <Select
                          name="rating"
                          defaultValue="5"
                          className="input"
                          aria-label={t("Rating")}
                        >
                          {[5, 4, 3, 2, 1].map((n) => (
                            <option key={n} value={n}>
                              {t(n > 1 ? "{n} stars" : "{n} star", { n })}
                            </option>
                          ))}
                        </Select>
                        <textarea
                          name="body"
                          rows={3}
                          required
                          placeholder={t("Did the manifest match? How was packaging and freight?")}
                          className="input"
                        />
                      </ActionForm>
                    )}
                  </div>
                );
              })}
          </div>
        </section>
      )}
    </div>
  );
}
