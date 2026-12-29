/**
 * @file Website page for /shipping. It brings together the data and screen sections used at this
 * address; shared components handle the individual controls.
 */

import { TranslatedText } from "@/components/TranslatedText";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import { getI18n } from "@/i18n/server";
import { MarketNotice } from "@/components/MarketNotice";
/**
 * Builds the page title and information used by search results and shared links. It returns
 * metadata to the framework rather than adding visible page content.
 */
export const generateMetadata = () =>
  pageMetadata({
    title: "Shipping and freight",
    description: "Request freight pricing and dispatch timing for your selected wholesale lot.",
    path: "/shipping",
  });
/**
 * Builds the shipping policy page from its current inputs and shared components. The returned
 * screen is displayed at this file's route.
 */
export default async function ShippingPolicy() {
  const { locale, lh } = await getI18n();
  if (locale === "es")
    return (
      <div className="container-pp py-12">
        <article className="max-w-3xl space-y-5">
          <p className="label text-signal-dark">
            <TranslatedText text={"Prepara tu solicitud de entrega"} />
          </p>
          <h1 className="font-display text-3xl font-bold sm:text-4xl">
            <TranslatedText text={"Transporte a México"} />
          </h1>
          <p className="text-base leading-relaxed text-muted">
            <TranslatedText
              text={
                "Cada programa muestra su origen publicado en Estados Unidos. El transporte a tu destino en México, la importación y el total final requieren confirmación para el lote elegido."
              }
            />
          </p>
          <MarketNotice locale={locale} />
          <div className="card space-y-4 p-6">
            <h2 className="font-display text-xl font-bold">
              <TranslatedText text={"Qué incluir en tu solicitud"} />
            </h2>
            <ul className="list-disc space-y-2 pl-5 text-muted">
              <li>
                <TranslatedText text={"Municipio, estado y código postal mexicano de entrega."} />
              </li>
              <li>
                <TranslatedText text={"Referencia del lote y cantidad solicitada."} />
              </li>
              <li>
                <TranslatedText text={"Acceso a andén, montacargas y requisitos de descarga."} />
              </li>
              <li>
                <TranslatedText text={"Necesidades de transporte e importación por confirmar."} />
              </li>
            </ul>
          </div>
          <p className="leading-relaxed text-muted">
            <TranslatedText
              text={
                "Los plazos publicados corresponden a estimaciones del proveedor y no garantizan una fecha de llegada. No se publica un almacén en México. Confirma por escrito disponibilidad, despacho, transporte y condiciones antes de pagar o reservar un traslado."
              }
            />
          </p>
          <Link href={lh("/contact?topic=shipping")} className="btn-primary">
            <TranslatedText text={"Consultar transporte"} />
          </Link>
        </article>
      </div>
    );
  return (
    <div className="container-pp py-12">
      <article className="max-w-3xl space-y-5">
        <p className="label text-signal-dark">
          <TranslatedText text={"Delivered pricing for your business"} />
        </p>
        <h1 className="font-display text-3xl font-bold sm:text-4xl">
          <TranslatedText text={"Shipping and freight"} />
        </h1>
        <p className="text-base leading-relaxed text-muted">
          <TranslatedText
            text={
              "Freight is quoted for the selected lot and delivery location. Each product page shows its published U.S. shipping origin and any available dispatch estimate."
            }
          />
        </p>
        <div className="card space-y-4 p-6">
          <h2 className="font-display text-xl font-bold">
            <TranslatedText text={"What to include in your request"} />
          </h2>
          <ul className="list-disc space-y-2 pl-5 text-muted">
            <li>
              <TranslatedText text={"Delivery postcode and destination country."} />
            </li>
            <li>
              <TranslatedText text={"The lot and quantity you need."} />
            </li>
            <li>
              <TranslatedText
                text={"Loading dock, forklift, residential or liftgate requirements."}
              />
            </li>
            <li>
              <TranslatedText text={"Any required delivery dates or export arrangements."} />
            </li>
          </ul>
        </div>
        <p className="leading-relaxed text-muted">
          <TranslatedText
            text={
              "Published lead times describe estimated dispatch after payment, not guaranteed arrival dates. Confirm availability, dispatch and transit timing with your quote. Collection must be confirmed for the selected load before transport is booked."
            }
          />
        </p>
        <Link href="/quote" className="btn-primary">
          <TranslatedText text={"Request a freight quote"} />
        </Link>
      </article>
    </div>
  );
}
