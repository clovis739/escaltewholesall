/**
 * @file Shared helpers for mexico seed. Pages and server operations reuse this module to keep the
 * corresponding behavior in one place.
 */

import { PrismaClient } from "@prisma/client";
import { ES_MX } from "../i18n/es-mx";
import { PAGE_SEO } from "../content/page-seo";

/**
 * Provides the seed mexico step used by mexico seed. Its database work changes saved site setting
 * records.
 */
export async function seedMexico(db: PrismaClient) {
  const seo: Record<string, string> = {
    "/": "Mayoreo para México: tarimas y camiones de liquidación. Compara programas, fotos del producto y precios estimados en MXN. Orígenes publicados en Estados Unidos.",
    "/lots":
      "Explora inventario de liquidación para revendedores en México. Compara fotos, cantidades, condición, origen y precios de referencia en pesos mexicanos.",
    "/truckloads":
      "Compara camiones de Amazon, Target y otras marcas para tu negocio en México. Consulta tarimas, condición, origen y precios estimados en MXN.",
    "/pallets":
      "Consulta lotes de tarimas al mayoreo para México. Revisa pedidos mínimos, fotos, condición y precios estimados en pesos mexicanos.",
    "/shipping":
      "Consulta el origen de cada lote y prepara tu solicitud de transporte a México. Costos de importación y entrega se confirman por separado.",
  };
  const translations = { ...ES_MX };
  for (const [path, translated] of Object.entries(seo))
    translations[PAGE_SEO[path].description] = translated;
  translations[PAGE_SEO["/"].title] = "Escalate Wholesale | Mayoreo para México";
  translations["Your next truckload starts here."] = "Tu próximo lote para México empieza aquí.";
  translations["All lots"] = "Todos los lotes";
  translations["Wholesale inventory. A clearer way to source."] =
    "Inventario mayorista para tu negocio en México";
  const home = await db.siteSetting.findUnique({ where: { key: "home" } });
  if (home) {
    const value = JSON.parse(home.value);
    value.heroEyebrow = "Mayoreo para negocios en México";
    value.heroTitle = "Tu próximo lote para México empieza aquí.";
    value.heroSubtitle =
      "Compara tarimas, camiones completos y mercancía de liquidación. Precios estimados en pesos mexicanos, con origen de mercancía en Estados Unidos. Transporte e importación por confirmar.";
    value.howItWorksSteps = [
      {
        title: "Encuentra tu inventario",
        text: "Filtra por marca, categoría o tamaño. Revisa las fotos y cantidades publicadas.",
      },
      {
        title: "Revisa el precio en MXN",
        text: "La conversión es una referencia; el precio original del proveedor se conserva en USD.",
      },
      {
        title: "Confirma entrega y total",
        text: "Guarda tu solicitud con un domicilio mexicano. Transporte, importación y pago se acuerdan por separado.",
      },
    ];
    const english = {
      heroEyebrow: "Wholesale inventory for your business",
      heroTitle: "Your next truckload starts here.",
      heroSubtitle:
        "Compare liquidation pallets, full truckloads and bulk merchandise. Prices in USD with published U.S. shipping origins. Confirm transport and import arrangements separately.",
    };
    for (const [key, text] of Object.entries(english)) {
      translations[text] = value[key];
      value[key] = text;
    }
    const steps = [
      {
        title: "Find your inventory",
        text: "Filter by brand, category or load size. Review product images and published quantities.",
      },
      {
        title: "Review the published price",
        text: "Prices are listed in USD. Check the quantity included in each lot.",
      },
      {
        title: "Confirm delivery and total",
        text: "Save your request. Transport, import arrangements and payment are confirmed separately.",
      },
    ];
    steps.forEach((step, index) => {
      translations[step.title] = value.howItWorksSteps[index].title;
      translations[step.text] = value.howItWorksSteps[index].text;
    });
    value.howItWorksSteps = steps;
    await db.siteSetting.update({ where: { key: "home" }, data: { value: JSON.stringify(value) } });
  }
  const business = await db.siteSetting.findUnique({ where: { key: "business" } });
  if (business) {
    const value = JSON.parse(business.value);
    value.country = "MX";
    translations["Wholesale inventory for businesses in Mexico"] =
      "Inventario mayorista para negocios en México";
    value.tagline = "Wholesale inventory for businesses in Mexico";
    await db.siteSetting.update({
      where: { key: "business" },
      data: { value: JSON.stringify(value) },
    });
  }
  const old = await db.siteSetting.findUnique({ where: { key: "i18n.es" } });
  const value = { ...(old ? JSON.parse(old.value) : {}), ...translations };
  await db.siteSetting.upsert({
    where: { key: "i18n.es" },
    create: { key: "i18n.es", value: JSON.stringify(value) },
    update: { value: JSON.stringify(value) },
  });
  console.log(
    "Configured English/USD default copy and Mexican Spanish/MXN translations. Source USD values preserved.",
  );
}
