/**
 * @file Shared helpers for order notifications. Pages and server operations reuse this module to
 * keep the corresponding behavior in one place.
 */

import "server-only";
import { db } from "./db";
import { z } from "zod";

export const notificationSchema = z.object({
  adminEmail: z.union([z.string().email(), z.literal("")]).default(""),
  customerMessage: z.string().trim().min(10).max(2000),
  customerMessageEs: z.string().trim().min(10).max(2000),
});
export const defaultNotifications = {
  adminEmail: "",
  customerMessage:
    "Your order request has been received by our team. We will contact you shortly to confirm availability, final pricing, delivery and payment arrangements. This acknowledgement does not confirm payment.",
  customerMessageEs:
    "Nuestro equipo ha recibido tu solicitud de pedido. Nos pondremos en contacto contigo pronto para confirmar la disponibilidad, el precio final, la entrega y el pago. Este acuse de recibo no confirma un pago.",
};
/**
 * Retrieves order notifications for order notifications. Callers use the returned information to
 * prepare the next screen or operation. Its database work reads saved site setting records.
 */
export async function getOrderNotifications() {
  const row = await db.siteSetting.findUnique({ where: { key: "order-notifications" } });
  try {
    return notificationSchema.parse({
      ...defaultNotifications,
      ...(row ? JSON.parse(row.value) : {}),
    });
  } catch {
    return defaultNotifications;
  }
}
