"use client";
import { GuestEmail } from "../login/GuestForm";

/**
 * @file Provides the checkout form interface used for the checkout form. Parent pages pass in the
 * information to display; this file groups the related presentation and interaction code.
 */

import { TranslatedText } from "@/components/TranslatedText";
import { sourceMoney, MEXICO_STATES } from "@/lib/market";
import { countryOptions, findCountry, postalCodeOk } from "@/lib/countries";
import { CountryLabel } from "@/components/CountryFlag";
import { formatLocal, localCurrency, rateNote, type FxRates } from "@/lib/currency";
import { MarketNotice } from "@/components/MarketNotice";
import { AppImage } from "@/components/ui/AppImage";
import { PurchaseNotice } from "@/components/checkout/PurchaseNotice";

import { useActionState, useMemo, useState } from "react";
import { placeOrder } from "@/app/actions/orders";
import { SubmitButton } from "@/components/SubmitButton";
import { type ShipLine } from "@/lib/shipping";
import { NextIcon } from "@/components/Icons";
import { PaymentSelect, type PaymentOption } from "@/components/checkout/PaymentSelect";
import { Select } from "@/components/ui/Select";
import { useI18n } from "@/i18n/client";
import { translateMessage } from "@/i18n/config";
import type { CheckoutCustomField, CheckoutFieldSetting, PaymentIcon } from "@/lib/settings-schema";

type Item = {
  id: string;
  slug: string;
  title: string;
  hue: number;
  img: string;
  sellerId: string;
  sellerName: string;
  lotSize: string;
  palletCount: number;
  condition: string;
  units: number;
  quantity: number;
  unitCents: number;
};
type Defaults = {
  shipName: string;
  shipAddress: string;
  shipCity: string;
  shipRegion: string;
  shipPostal: string;
  shipCountry: string;
  phone: string;
};

/**
 * What the checkout page passes in from Admin → Site settings → Checkout (enabled methods only, in
 * order).
 */
export type CheckoutConfig = {
  paymentTitle: string;
  methods: {
    id: string;
    name: string;
    description: string;
    instructions: string;
    icon: PaymentIcon;
    logo: string;
  }[];
  fields: {
    phone: CheckoutFieldSetting;
    poNumber: CheckoutFieldSetting;
    notes: CheckoutFieldSetting;
  };
  customFields: CheckoutCustomField[];
};

/**
 * Builds the step part of the the checkout form interface. The caller supplies its current data
 * and options; this function returns the content and controls displayed for that section.
 */
function Step({
  n,
  title,
  children,
  aside,
  className = "",
}: {
  n: number;
  title: string;
  children: React.ReactNode;
  aside?: React.ReactNode;
  className?: string;
}) {
  return (
    <section className={`card min-w-0 p-4 sm:p-6 ${className}`}>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
        <h2 className="flex items-center gap-3 font-display text-lg font-bold">
          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink text-sm text-white">
            {n}
          </span>
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}

/**
 * Displays the delivery, payment and order-review sections the buyer completes. Server-side
 * checkout still validates entries and recalculates the saved order; the amounts shown here do not
 * replace those checks.
 */
export function CheckoutForm(props: {
  items: Item[];
  shipLines: ShipLine[];
  /** Set for "Buy now": the one lot and quantity being ordered (the saved cart is left alone). */
  buyNow?: { lotId: string; quantity: number };
  /** Reference exchange rates for the local-currency estimate (amounts are charged in USD). */
  fx: FxRates;
  subtotalCents: number;
  discountCents: number;
  promoCode: string;
  /**
   * "Promo SAVE10", "Referral reward", …
   */
  discountLabel?: string;
  pickupAvailable: boolean;
  net30Approved: boolean;
  taxExempt: boolean;
  email: string;
  defaults: Defaults;
  config: CheckoutConfig;
  whatsappOrder: React.ReactNode;
}) {
  const {
    items,
    buyNow,
    fx,
    subtotalCents,
    discountCents,
    promoCode,
    discountLabel,
    pickupAvailable,
    net30Approved,
    email,
    defaults,
    config,
  } = props;
  const { t, lh, locale, money: usd } = useI18n();
  const paymentOptions: PaymentOption[] = config.methods.map((m) => ({
    ...m,
    locked: m.id === "NET30" && !net30Approved,
    lockedNote: t("Verify your business to unlock (Account → Business verification)."),
  }));
  const { phone: phoneField, poNumber: poField, notes: notesField } = config.fields;
  const [state, action] = useActionState(placeOrder, undefined);
  const [zip, setZip] = useState(defaults.shipPostal);
  const [country, setCountry] = useState(findCountry(defaults.shipCountry)?.en ?? "Mexico");
  const countryCode = findCountry(country)?.code;
  const isMexico = countryCode === "MX";
  const postalOk = postalCodeOk(countryCode, zip);
  // Estimate in the shipping country's currency; Spanish pages already show pesos.
  const localCur = localCurrency(countryCode, fx, locale === "es" ? "MXN" : "USD");
  const local = (cents: number) => (localCur ? formatLocal(cents, localCur, fx, locale) : null);
  const localRate = localCur ? rateNote(localCur, fx) : null;
  const [method, setMethod] = useState<"FREIGHT" | "PICKUP">("FREIGHT");
  const [dock, setDock] = useState(false);
  const [residential, setResidential] = useState(false);
  const [payment, setPayment] = useState(() => paymentOptions.find((o) => !o.locked)?.id ?? "");

  const hasFreight = items.some((i) => i.lotSize !== "CASE");
  const freight = 0;
  const zipOk = postalOk || method === "PICKUP";
  const total = subtotalCents - discountCents + freight;
  const bySeller = useMemo(() => {
    const m = new Map<string, Item[]>();
    for (const i of items) m.set(i.sellerId, [...(m.get(i.sellerId) ?? []), i]);
    return [...m.entries()];
  }, [items]);

  return (
    <form
      id="checkout-order-form"
      action={action}
      className="grid grid-cols-1 gap-5 lg:grid-cols-[minmax(0,1fr)_360px] lg:gap-8 xl:grid-cols-[minmax(0,1fr)_400px]"
    >
      {buyNow && (
        <>
          <input type="hidden" name="buyLotId" value={buyNow.lotId} />
          <input type="hidden" name="buyQty" value={buyNow.quantity} />
        </>
      )}
      {/* On phones this wrapper dissolves so the order summary can sit just above the final step. */}
      <div className="contents lg:col-start-1 lg:row-start-1 lg:block lg:min-w-0 lg:space-y-5">
        <div className="mb-4">
          <MarketNotice checkout locale={locale} />
        </div>
        <Step
          n={1}
          title={t("Delivery address")}
          aside={email && <span className="min-w-0 break-all text-xs text-muted">{email}</span>}
        >
          <div className="grid gap-4 sm:grid-cols-2">
            {!email && <GuestEmail label={t("Email")} />}
            <div className="sm:col-span-2">
              <label className="label" htmlFor="shipName">
                {t("Business / receiving name")}
              </label>
              <input
                id="shipName"
                name="shipName"
                defaultValue={defaults.shipName}
                className="input"
                required
                autoComplete="organization"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="shipAddress">
                {t("Street address")}
              </label>
              <input
                id="shipAddress"
                name="shipAddress"
                defaultValue={defaults.shipAddress}
                className="input"
                required
                autoComplete="street-address"
              />
            </div>
            <div>
              <label className="label" htmlFor="shipCity">
                {t("City")}
              </label>
              <input
                id="shipCity"
                name="shipCity"
                defaultValue={defaults.shipCity}
                className="input"
                required
                autoComplete="address-level2"
              />
            </div>
            <div>
              <label className="label" htmlFor="shipRegion">
                {t("State / province / region")}
              </label>
              {isMexico ? (
                <Select
                  key="mx-region"
                  id="shipRegion"
                  name="shipRegion"
                  defaultValue={
                    MEXICO_STATES.includes(defaults.shipRegion) ? defaults.shipRegion : ""
                  }
                  className="input min-h-12"
                  required
                  autoComplete="address-level1"
                >
                  <option value="" disabled>
                    {t("Select a Mexican state")}
                  </option>
                  {MEXICO_STATES.map((state) => (
                    <option key={state}>{state}</option>
                  ))}
                </Select>
              ) : (
                <input
                  key="region"
                  id="shipRegion"
                  name="shipRegion"
                  defaultValue={
                    MEXICO_STATES.includes(defaults.shipRegion) ? "" : defaults.shipRegion
                  }
                  className="input"
                  required
                  minLength={2}
                  autoComplete="address-level1"
                />
              )}
            </div>
            <div>
              <label className="label" htmlFor="shipPostal">
                {t("Postal code")}
              </label>
              <input
                id="shipPostal"
                name="shipPostal"
                value={zip}
                onChange={(e) => setZip(e.target.value)}
                className="input"
                required
                inputMode={countryCode === "MX" || countryCode === "US" ? "numeric" : "text"}
                autoComplete="postal-code"
                aria-invalid={zip.length > 0 && !postalOk}
                aria-describedby={zip.length > 0 && !postalOk ? "shipPostal-error" : undefined}
              />
              {!postalOk && zip.length > 0 && (
                <p id="shipPostal-error" className="mt-1 text-xs text-rust">
                  {t(
                    isMexico
                      ? "Enter a 5-digit Mexican postal code."
                      : countryCode === "US"
                        ? "Enter a 5-digit ZIP code."
                        : "Enter a valid postal code.",
                  )}
                </p>
              )}
            </div>
            <div>
              <label className="label" htmlFor="shipCountry">
                {t("Country")}
              </label>
              <Select
                id="shipCountry"
                name="shipCountry"
                value={country}
                onChange={(e) => setCountry(e.target.value)}
                className="input min-h-12"
                required
                autoComplete="country-name"
              >
                {countryOptions(locale === "es" ? "es" : "en").map((c) => (
                  <option key={c.code} value={c.en} label={locale === "es" ? c.es : c.en}>
                    <CountryLabel code={c.code} name={locale === "es" ? c.es : c.en} />
                  </option>
                ))}
              </Select>
            </div>
          </div>
        </Step>

        <Step n={2} title={t("Delivery method")}>
          <div className={`grid gap-3 ${pickupAvailable ? "sm:grid-cols-2" : ""}`}>
            <label
              className={`min-w-0 cursor-pointer rounded-xl p-4 ${method === "FREIGHT" ? "bg-sand/50" : ""}`}
            >
              <input
                type="radio"
                name="deliveryMethod"
                value="FREIGHT"
                checked={method === "FREIGHT"}
                onChange={() => setMethod("FREIGHT")}
                className="sr-only"
              />
              <span className="block font-semibold">{t("Ship to me")}</span>
              <span className="text-sm text-muted">
                {t(hasFreight ? "LTL freight or truckload to your address" : "Parcel delivery")}
              </span>
            </label>
            {pickupAvailable && (
              <label
                className={`min-w-0 cursor-pointer rounded-xl p-4 ${method === "PICKUP" ? "bg-sand/50" : ""}`}
              >
                <input
                  type="radio"
                  name="deliveryMethod"
                  value="PICKUP"
                  checked={method === "PICKUP"}
                  onChange={() => setMethod("PICKUP")}
                  className="sr-only"
                />
                <span className="block font-semibold">{t("Warehouse pickup")}</span>
                <span className="text-sm text-muted">
                  {t("No freight charge. Bring a truck or trailer that fits your order.")}
                </span>
              </label>
            )}
          </div>

          {method === "FREIGHT" && hasFreight && (
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              <label className="flex items-start gap-2 rounded-lg p-3 text-sm">
                <input
                  type="checkbox"
                  name="dockAccess"
                  checked={dock}
                  onChange={(e) => setDock(e.target.checked)}
                  className="mt-0.5 accent-signal"
                />
                <span>
                  <span className="font-semibold">{t("I have a loading dock")}</span>
                  <span className="block text-xs text-muted">
                    {locale === "es"
                      ? "Indica el equipo disponible para preparar el transporte."
                      : "Tell us what unloading equipment is available."}
                  </span>
                </span>
              </label>
              <label className="flex items-start gap-2 rounded-lg p-3 text-sm">
                <input
                  type="checkbox"
                  name="residential"
                  checked={residential}
                  onChange={(e) => setResidential(e.target.checked)}
                  className="mt-0.5 accent-signal"
                />
                <span>
                  <span className="font-semibold">{t("Residential address")}</span>
                  <span className="block text-xs text-muted">
                    {locale === "es"
                      ? "Indica si el destino es residencial o comercial."
                      : "Tell us whether the destination is residential or commercial."}
                  </span>
                </span>
              </label>
            </div>
          )}
          <p className="mt-4 rounded-xl bg-sand p-4 text-sm">
            {locale === "es"
              ? "Transporte a México por confirmar según el origen, destino, cantidad y requisitos de descarga. No hay tarifa internacional ni fecha de entrega garantizada en este paso."
              : "Transport to Mexico is confirmed for the origin, destination, quantity and unloading requirements. No international freight rate or arrival date is guaranteed at this step."}
          </p>
        </Step>

        <Step n={3} title={config.paymentTitle}>
          <PaymentSelect
            name="paymentMethod"
            options={paymentOptions}
            value={payment}
            onChange={setPayment}
          />
          {paymentOptions.some((o) => o.locked) && (
            <a
              href={lh("/account/verification")}
              className="mt-2 inline-block text-xs font-semibold text-signal-dark hover:underline"
            >
              {t("Verify your business to unlock Net 30 terms")}
              <NextIcon />
            </a>
          )}
          {(poField.show || phoneField.show) && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {poField.show && (
                <div>
                  <label className="label" htmlFor="poNumber">
                    {poField.label}
                  </label>
                  <input
                    id="poNumber"
                    name="poNumber"
                    maxLength={40}
                    required={poField.required}
                    placeholder={poField.placeholder || undefined}
                    className="input"
                  />
                </div>
              )}
              {phoneField.show && (
                <div>
                  <label className="label" htmlFor="phone">
                    {phoneField.label}
                  </label>
                  <input
                    id="phone"
                    name="phone"
                    defaultValue={defaults.phone}
                    required={phoneField.required}
                    placeholder={phoneField.placeholder || undefined}
                    className="input"
                    inputMode="tel"
                    autoComplete="tel"
                  />
                </div>
              )}
            </div>
          )}
          {config.customFields.length > 0 && (
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              {config.customFields.map((cf) => (
                <div key={cf.id} className={cf.type === "textarea" ? "sm:col-span-2" : ""}>
                  <label className="label" htmlFor={`cf_${cf.id}`}>
                    {cf.label}
                  </label>
                  {cf.type === "textarea" ? (
                    <textarea
                      id={`cf_${cf.id}`}
                      name={`cf_${cf.id}`}
                      rows={2}
                      maxLength={500}
                      required={cf.required}
                      placeholder={cf.placeholder || undefined}
                      className="input"
                    />
                  ) : (
                    <input
                      id={`cf_${cf.id}`}
                      name={`cf_${cf.id}`}
                      maxLength={200}
                      required={cf.required}
                      placeholder={cf.placeholder || undefined}
                      className="input"
                    />
                  )}
                </div>
              ))}
            </div>
          )}
          {notesField.show && (
            <div className="mt-4">
              <label className="label" htmlFor="notes">
                {notesField.label}
              </label>
              <textarea
                id="notes"
                name="notes"
                rows={2}
                maxLength={500}
                required={notesField.required}
                className="input"
                placeholder={notesField.placeholder || undefined}
              />
            </div>
          )}
        </Step>

        <Step n={4} title={t("Review & place order")} className="max-lg:order-last">
          <div className="mb-4">
            <PurchaseNotice />
          </div>
          {payment === "WHATSAPP" && (
            <p className="mb-4 rounded-xl bg-sand p-3 text-sm">
              <TranslatedText
                text={
                  "This saves a pending order. On the next page, open WhatsApp and send your order message to arrange payment and delivery. No payment is collected here."
                }
              />
            </p>
          )}
          <label className="flex items-start gap-3 text-sm">
            <input
              type="checkbox"
              name="terms"
              required
              className="mt-1 h-4 w-4 shrink-0 accent-signal"
            />
            <span>
              {t(
                "I understand liquidation lots are sold as-is according to their condition grade, manifests may vary slightly, and I agree to the",
              )}{" "}
              <a
                href={lh("/legal/terms")}
                target="_blank"
                className="font-semibold text-signal-dark underline"
              >
                {t("Terms")}
              </a>{" "}
              {t("and")}{" "}
              <a
                href={lh("/legal/returns-and-disputes")}
                target="_blank"
                className="font-semibold text-signal-dark underline"
              >
                {t("Return & Refund Policy")}
              </a>
              .
            </span>
          </label>
          {state?.error && (
            <p className="mt-4 rounded-lg bg-rust/10 p-3 text-sm font-medium text-rust">
              {translateMessage(state.error, t)}
            </p>
          )}
          <div className="mt-5 lg:hidden">
            <SubmitButton
              className="btn-primary w-full py-3 text-base"
              pendingText={t("Placing order…")}
            >
              {t("Save request")} · {usd(total)}
            </SubmitButton>
          </div>
        </Step>
      </div>

      {/* Summary */}
      <aside className="h-fit min-w-0 space-y-4 lg:col-start-2 lg:row-start-1 lg:[@media(min-height:560px)]:sticky lg:[@media(min-height:560px)]:top-[148px] lg:[@media(min-height:560px)]:max-h-[calc(100dvh-164px)] lg:[@media(min-height:560px)]:overflow-y-auto lg:[@media(min-height:560px)]:overscroll-contain">
        <div className="card overflow-hidden">
          <div className="bg-sand/50 px-4 py-3 sm:px-5">
            <h2 className="font-display font-bold">{t("Order summary")}</h2>
            <p className="text-xs text-muted">
              {t(items.length === 1 && items[0].quantity === 1 ? "{n} lot" : "{n} lots", {
                n: items.reduce((a, i) => a + i.quantity, 0),
              })}
            </p>
          </div>
          <div className="max-h-80 overflow-y-auto">
            {bySeller.map(([sid, list]) => (
              <div key={sid} className="px-4 py-3 sm:px-5">
                {list.map((i) => (
                  <div key={i.id} className="flex gap-3 py-1.5">
                    <div className="h-12 w-16 shrink-0 overflow-hidden rounded-md">
                      <AppImage
                        src={i.img}
                        alt=""
                        width={64}
                        height={48}
                        loading="lazy"
                        decoding="async"
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="min-w-0 flex-1 text-sm">
                      <p className="line-clamp-2 font-medium leading-snug">{i.title}</p>
                      {i.palletCount > 0 && (
                        <p className="text-xs text-muted">
                          {i.quantity} {t(i.quantity === 1 ? "lot" : "lots")} · {i.palletCount}{" "}
                          {t("pallets per lot")}
                        </p>
                      )}
                      <p className="text-xs text-muted">
                        {i.quantity > 1 ? `${i.quantity} × ` : ""}
                        {t("{n} units", { n: i.units.toLocaleString() })}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-sm font-semibold">{usd(i.unitCents * i.quantity)}</p>
                      {localCur && (
                        <p className="text-xs text-muted">{local(i.unitCents * i.quantity)}</p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
          <dl className="space-y-2 px-4 py-4 text-sm sm:px-5">
            <div className="flex justify-between">
              <dt>{t("Subtotal")}</dt>
              <dd className="text-right">
                {usd(subtotalCents)}
                {localCur && (
                  <span className="block text-xs text-muted">{local(subtotalCents)}</span>
                )}
              </dd>
            </div>
            {discountCents > 0 && (
              <div className="flex justify-between text-moss">
                <dt>{translateMessage(t(discountLabel || `Promo ${promoCode}`), t)}</dt>
                <dd>−{usd(discountCents)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt>{t(method === "PICKUP" ? "Warehouse pickup" : "Freight")}</dt>
              <dd>{!zipOk ? t("Enter postal code") : t("To be confirmed")}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt>{t("Sales tax")}</dt>
              <dd className="text-right">{t("To be confirmed")}</dd>
            </div>
            <div className="flex justify-between pt-3 text-base font-bold">
              <dt>{t("Merchandise estimate")}</dt>
              <dd className="font-display text-xl">{usd(total)}</dd>
            </div>
            {localCur && localRate && (
              <div className="rounded-lg bg-sand/60 px-3 py-2">
                <div className="flex justify-between gap-3 font-semibold">
                  <dt>{t("In your currency ({currency})", { currency: localCur })}</dt>
                  <dd className="text-right">{local(total)}</dd>
                </div>
                <p className="mt-1 text-xs text-muted">
                  {localRate.date
                    ? t("Estimate at the {source} reference rate of {date}. You pay in USD.", {
                        source: t(localRate.source),
                        date: localRate.date,
                      })
                    : t("Estimate at the {source}. You pay in USD.", {
                        source: t(localRate.source),
                      })}
                </p>
              </div>
            )}
          </dl>
          <p className="px-5 text-xs text-muted">
            {locale === "es" ? "Base de mercancía: " : "Original merchandise amount: "}
            {sourceMoney(subtotalCents - discountCents)}.{" "}
            {locale === "es"
              ? "Transporte e importación pendientes; no se cobra en este paso."
              : "Transport and import costs are pending. No payment is collected here."}
          </p>
          <div className="hidden p-5 lg:block">
            <SubmitButton
              className="btn-primary w-full py-3 text-base"
              pendingText={t("Placing order…")}
            >
              {t("Save request")}
            </SubmitButton>
            <p className="mt-2 text-center text-[11px] text-muted">
              {email
                ? t("You'll be able to track your shipment from your orders page.")
                : locale === "es"
                  ? "Te enviaremos un enlace privado para consultar tu pedido."
                  : "We will email you a private link to track your order."}
            </p>
          </div>
        </div>
        {props.whatsappOrder && (
          <section className="card space-y-3 p-4 sm:p-5" aria-label={t("Order through WhatsApp")}>
            <h2 className="font-display text-lg font-bold">{t("Order through WhatsApp")}</h2>
            <p className="text-sm leading-relaxed text-muted">
              {t(
                "Prefer to order with our team? Share the items in your cart on WhatsApp to confirm availability, delivery and the final total.",
              )}
            </p>
            {props.whatsappOrder}
          </section>
        )}
      </aside>
    </form>
  );
}
