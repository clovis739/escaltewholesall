/**
 * @file Built-in content for mexico listings. Keeping this information separate from the page
 * layout makes the wording and configuration easier to locate and maintain.
 */

import type { ListingCopy, ListingKey } from "./listingCopy";

/**
 * Market copy describes published supplier programs, without implying local ownership or delivery.
 */
export function mexicoListingCopy(key: ListingKey, spanish: boolean): ListingCopy {
  const name = spanish
    ? {
        lots: "Inventario de liquidación",
        truckloads: "Camiones de liquidación",
        pallets: "Tarimas de liquidación",
        "case-packs": "Cajas al mayoreo",
      }[key]
    : {
        lots: "Liquidation inventory",
        truckloads: "Liquidation truckloads",
        pallets: "Liquidation pallets",
        "case-packs": "Wholesale case packs",
      }[key];
  return spanish
    ? {
        lead: "Compara programas para tu negocio en México: fotos del producto, condición, cantidades y origen publicado.",
        heading: `${name} para México`,
        intro: [
          "Cada programa conserva sus datos e imágenes de origen. Revisa las cantidades, el pedido mínimo y la condición de cada lote; las fotos son ejemplos y no garantizan el contenido de una carga.",
          "Los importes en pesos mexicanos son una conversión estimada de los precios publicados en USD. Confirma disponibilidad, total final, transporte e importación antes de pagar.",
        ],
        facts: [
          ["Precios", "MXN estimados; base original en USD"],
          ["Origen", "El indicado en cada programa de Estados Unidos"],
          ["Entrega a México", "Transporte e importación por confirmar"],
          ["Documentación", "Solo manifiestos y datos publicados por el proveedor"],
        ],
        links: [
          ["Cómo comprar", "/how-to-buy"],
          ["Transporte a México", "/shipping"],
          ["Consultar un lote", "/contact"],
        ],
        faqs: [
          {
            q: "¿El precio incluye entrega e importación?",
            a: "No. La conversión a MXN corresponde a la mercancía publicada. Transporte, importación y total final se confirman por separado.",
          },
          {
            q: "¿Las fotos muestran exactamente lo que recibiré?",
            a: "Son fotos del producto del programa. Consulta las descripciones de las imágenes y confirma el manifiesto y contenido de tu carga antes de pagar.",
          },
          {
            q: "¿De dónde sale la mercancía?",
            a: "Cada lote muestra el origen publicado por el proveedor. No se ofrece una dirección de almacén en México ni una fecha de entrega garantizada.",
          },
        ],
      }
    : {
        lead: "Compare supplier programs for your business in Mexico, including product images, condition, quantities and published origin.",
        heading: `${name} for Mexico`,
        intro: [
          "Each program retains its original supplier data and images. Review the lot quantities, minimum order and condition. Product photographs do not guarantee the contents of a particular shipment.",
          "Mexican peso amounts are estimates converted from published USD prices. Confirm availability, the final total, transport and import arrangements before payment.",
        ],
        facts: [
          ["Prices", "Estimated MXN; original USD basis"],
          ["Origin", "Published on each U.S. supplier program"],
          ["Mexico delivery", "Transport and import costs to be confirmed"],
          ["Documentation", "Only manifests and facts published by the supplier"],
        ],
        links: [
          ["How to buy", "/how-to-buy"],
          ["Shipping to Mexico", "/shipping"],
          ["Ask about a lot", "/contact"],
        ],
        faqs: [
          {
            q: "Does the price include delivery and import costs?",
            a: "No. Converted MXN amounts describe published merchandise prices. Delivery, import costs and the final total must be confirmed separately.",
          },
          {
            q: "Do the photographs guarantee the shipment contents?",
            a: "These are program product images. Review the image descriptions and confirm the shipment contents and manifest before payment.",
          },
          {
            q: "Where does the inventory ship from?",
            a: "Each lot shows the supplier's published origin. A Mexican warehouse address and guaranteed arrival date are not offered.",
          },
        ],
      };
}
