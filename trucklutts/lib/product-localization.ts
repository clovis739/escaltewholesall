/**
 * @file Shared helpers for product localization. Pages and server operations reuse this module to
 * keep the corresponding behavior in one place.
 */

import type { Product } from "../data/truckloads/types";
const categoryNames: Record<string, string> = {
  "general-merchandise": "mercancía general",
  "bin-store": "productos para tiendas de descuentos",
  clothing: "ropa",
  footwear: "calzado",
  electronics: "electrónica",
  "tools-hardware": "herramientas",
  "home-improvement": "mejoras del hogar",
  baby: "artículos para bebé",
  toys: "juguetes",
  bedding: "ropa de cama",
  housewares: "artículos del hogar",
  furniture: "muebles",
  grocery: "abarrotes",
  "health-beauty": "salud y belleza",
  "sporting-goods": "artículos deportivos",
  "paper-diapers": "productos de papel y pañales",
  export: "mercancía para exportación",
};
/**
 * Provides the mexico product summary step used by product localization.
 */
export function mexicoProductSummary(product: Product) {
  const categories = product.category_ids
    .map((id) => categoryNames[id])
    .filter(Boolean)
    .join(", ");
  const size =
    product.lot_type === "pallet_lot"
      ? "Lote de tarimas"
      : product.lot_type === "bulk_lot"
        ? "Lote a granel"
        : product.lot_type === "export_container"
          ? "Contenedor para exportación"
          : "Programa de camión completo";
  const count = product.quantities.pallets;
  return `${size} de ${categories}${product.retailer ? `, con mercancía de ${product.retailer}` : ""}.${count ? ` Configuración publicada: ${count.min}${count.max === null ? "+" : count.max !== count.min ? ` a ${count.max}` : ""} tarimas.` : ""} Origen: ${product.shipping.source_origin ?? product.shipping.origin_states.join(" / ")} (EE. UU.). Revisa las fotos del producto, cantidades y precio de origen. El transporte a México y la importación se confirman por separado.`;
}
