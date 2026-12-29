/**
 * @file Builds WhatsApp purchase messages from an explicit list of contact and inventory fields.
 * It also normalizes business phone numbers and decides whether WhatsApp can appear as a checkout
 * method.
 */

import { resolvePaymentMethod } from "@/lib/payment-methods";
import { money } from "./format";
import type { PaymentMethodSetting } from "./settings-schema";

/**
 * Normalizes a business phone number into the international digit-only form used by WhatsApp
 * links. Missing or implausible numbers return no usable destination.
 */
export function whatsappNumber(value?: string) {
  const number = (value ?? "")
    .trim()
    .replace(/^00/, "")
    .replace(/[^0-9]/g, "");
  return /^[1-9]\d{7,14}$/.test(number) ? number : null;
}

/**
 * Creates the WhatsApp chat link for a validated number and safely encoded message. Returning no
 * link prevents a missing business number from producing a broken purchase action.
 */
export function whatsappOrderUrl(number: string | undefined, message: string) {
  const normalized = whatsappNumber(number);
  return normalized ? `https://wa.me/${normalized}?text=${encodeURIComponent(message)}` : null;
}

export type WhatsAppOrderItem = {
  title: string;
  quantity: number;
  slug: string;
  unitCents?: number | null;
  orderUnit?: "pallet" | "lot";
  itemsPerLot?: number;
  palletsPerLot?: number;
  itemCents?: number;
  itemUnit?: string;
  itemsPerPallet?: number | null;
};
export type WhatsAppCustomer = {
  name?: string;
  email?: string;
  phone?: string;
  businessName?: string;
  receivingName?: string;
  address?: string;
  notes?: string;
  poNumber?: string;
  deliveryMethod?: string;
  paymentMethod?: string;
  dockAccess?: boolean;
  residential?: boolean;
};
/**
 * Copies only the allowed delivery and request fields from the current checkout form. Explicitly
 * cleared fields stay cleared instead of silently reverting to an older saved address.
 */
export function whatsappCustomerFromForm(
  customer: WhatsAppCustomer,
  form?: FormData,
): WhatsAppCustomer {
  if (!form) return { ...customer };
  /**
   * Reads one allowed checkout field and bounds its length before preparing chat text.
   */
  const field = (name: string) =>
    String(form.get(name) ?? "")
      .trim()
      .slice(0, 1000);
  return {
    ...customer,
    ...(form.has("shipName") ? { receivingName: field("shipName") } : {}),
    ...(form.has("phone") ? { phone: field("phone") } : {}),
    ...(form.has("shipAddress")
      ? {
          address: ["shipAddress", "shipCity", "shipRegion", "shipPostal", "shipCountry"]
            .map(field)
            .filter(Boolean)
            .join(", "),
        }
      : {}),
    ...(form.has("notes") ? { notes: field("notes") } : {}),
    ...(form.has("poNumber") ? { poNumber: field("poNumber") } : {}),
    ...(form.has("deliveryMethod") ? { deliveryMethod: field("deliveryMethod") } : {}),
    ...(form.has("paymentMethod") ? { paymentMethod: field("paymentMethod") } : {}),
    ...(form.has("shipAddress")
      ? {
          dockAccess: form.get("dockAccess") === "on",
          residential: form.get("residential") === "on",
        }
      : {}),
  };
}

/**
 * Combines reviewed buyer details, item quantities, product links and known prices into readable
 * chat text. Unknown prices are not invented, and the final wording makes clear that the request
 * is not a payment confirmation.
 */
export function whatsappOrderMessage({
  business,
  items,
  base,
  orderNumber,
  locale = "en",
  customer = {},
  discountCents = 0,
}: {
  business: string;
  items: WhatsAppOrderItem[];
  base: string;
  orderNumber?: string;
  locale?: "en" | "es";
  customer?: WhatsAppCustomer;
  discountCents?: number;
}) {
  const es = locale === "es";
  const contactFields: [string, string | undefined][] = [
    [es ? "Nombre" : "Name", customer.name],
    [es ? "Correo" : "Email", customer.email],
    [es ? "Teléfono" : "Phone", customer.phone],
    [es ? "Negocio" : "Business", customer.businessName],
    [es ? "Quien recibe" : "Receiving name", customer.receivingName],
    [es ? "Domicilio de entrega" : "Delivery address", customer.address],
    [es ? "Orden de compra" : "Purchase order", customer.poNumber],
    [es ? "Notas" : "Notes", customer.notes],
  ];
  const contact = contactFields
    .filter(([, value]) => value?.trim())
    .map(([label, value]) => `${label}: ${value!.trim().slice(0, 1000)}`);
  if (customer.deliveryMethod)
    contact.push(
      `${es ? "Entrega" : "Delivery"}: ${customer.deliveryMethod === "PICKUP" ? (es ? "Recolección" : "Pickup") : es ? "Transporte" : "Freight"}`,
    );
  if (customer.paymentMethod)
    contact.push(`${es ? "Preferencia de pago" : "Payment preference"}: ${customer.paymentMethod}`);
  if (customer.dockAccess !== undefined)
    contact.push(
      `${es ? "Andén disponible" : "Loading dock"}: ${customer.dockAccess ? (es ? "Sí" : "Yes") : "No"}`,
    );
  if (customer.residential !== undefined)
    contact.push(
      `${es ? "Destino residencial" : "Residential destination"}: ${customer.residential ? (es ? "Sí" : "Yes") : "No"}`,
    );
  const fullPrices = items.every(
    (item) => typeof item.unitCents === "number" && item.unitCents > 0,
  );
  const subtotal = items.reduce((sum, item) => sum + (item.unitCents ?? 0) * item.quantity, 0);
  return [
    locale === "es"
      ? `Hola ${business}, ${orderNumber ? `quisiera consultar el pedido ${orderNumber}.` : "me interesa el siguiente inventario:"}`
      : `Hello ${business}, ${orderNumber ? `I'd like to discuss order ${orderNumber}.` : "I'd like to order the following inventory:"}`,
    ...(contact.length ? [contact.join("\n")] : []),
    ...items.map(
      (item) =>
        `${item.quantity} x ${item.orderUnit === "pallet" ? (es ? "pallets: " : "pallets: ") : ""}${item.title}${item.unitCents ? ` (${money(item.unitCents, { locale })} ${item.orderUnit === "pallet" ? (es ? "por pallet" : "per pallet") : es ? "por lote" : "per lot"})` : ""}${item.itemCents ? `\n${money(item.itemCents, { locale })} / ${item.itemUnit}${item.itemsPerLot ? `; ${item.itemsPerLot} / lot; ${item.palletsPerLot} pallets / lot` : item.itemsPerPallet ? `; ${item.itemsPerPallet} / pallet` : es ? "; cantidad por pallet por confirmar" : "; pallet quantity to be confirmed"}` : ""}\n${base}${locale === "es" ? "/es" : ""}/lots/${item.slug}`,
    ),
    ...(fullPrices
      ? [
          `${es ? "Mercancía" : "Merchandise"}: ${money(subtotal, { locale })}${discountCents > 0 ? `\n${es ? "Descuento" : "Discount"}: ${money(discountCents, { locale })}` : ""}\n${es ? "Total de mercancía" : "Merchandise total"}: ${money(Math.max(0, subtotal - discountCents), { locale })}`,
        ]
      : []),
    locale === "es"
      ? "Confirma disponibilidad, total final y condiciones de entrega. Este mensaje no confirma un pago."
      : "Please confirm availability, the final total and delivery arrangements. This message is not a payment confirmation.",
  ].join("\n\n");
}

/**
 * Provides the whatsapp payment methods step used by whatsapp order.
 */
export function whatsappPaymentMethods(
  saved: PaymentMethodSetting[],
  number?: string,
): PaymentMethodSetting[] {
  const methods = saved.map(resolvePaymentMethod);
  if (!whatsappNumber(number)) return methods.filter((method) => method.id !== "WHATSAPP");
  if (methods.some((method) => method.id === "WHATSAPP")) return methods;
  return [
    ...methods,
    {
      id: "WHATSAPP",
      enabled: true,
      name: "WhatsApp Order",
      description:
        "Save a pending order, then contact us on WhatsApp to arrange payment and delivery.",
      instructions:
        "Open WhatsApp from this order page and send the prepared order message. Payment is arranged with our team; this order remains pending until confirmed.",
      icon: "phone",
      logo: "",
    },
  ];
}
