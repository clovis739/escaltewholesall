/**
 * @file Website page for /how-to-buy. It brings together the data and screen sections used at this
 * address; shared components handle the individual controls.
 */

import { TranslatedText } from "@/components/TranslatedText";
import Link from "next/link";
import { Search, ShoppingCart, Truck } from "lucide-react";
import { pageMetadata } from "@/lib/seo";
import { getI18n } from "@/i18n/server";
/**
 * Builds the page title and information used by search results and shared links. It returns
 * metadata to the framework rather than adding visible page content.
 */
export const generateMetadata = () =>
  pageMetadata({
    title: "How buying works",
    description: "Browse wholesale lots, add inventory to your cart and check out.",
    path: "/how-to-buy",
  });
/**
 * Builds the how to buy page from its current inputs and shared components. The returned screen is
 * displayed at this file's route.
 */
export default async function HowToBuy() {
  const { locale, lh } = await getI18n();
  if (locale === "es")
    return (
      <>
        <section className="bg-ink text-white">
          <div className="container-pp py-12 sm:py-16">
            <p className="label text-leaf">
              <TranslatedText text={"Mayoreo para tu negocio en México"} />
            </p>
            <h1 className="font-display text-3xl font-bold sm:text-5xl">
              <TranslatedText text={"Encuentra tu lote. Confirma los detalles."} />
            </h1>
            <p className="mt-4 max-w-2xl text-lg text-white/75">
              <TranslatedText
                text={
                  "Compara el inventario y prepara tu solicitud con precios estimados en pesos mexicanos."
                }
              />
            </p>
          </div>
        </section>
        <div className="container-pp py-12">
          <div className="grid gap-5 md:grid-cols-3">
            {[
              {
                title: "Explora el catálogo",
                text: "Filtra por marca, condición o categoría. Revisa cantidades, origen y fotos del producto; las imágenes no garantizan el contenido de una carga.",
              },
              {
                title: "Revisa el precio en MXN",
                text: "Los precios en pesos son referencias del precio publicado en USD. Agrega los lotes con precio al carrito; los programas sin precio vigente no se pueden comprar directamente.",
              },
              {
                title: "Guarda tu solicitud",
                text: "Inicia sesión y agrega tu domicilio mexicano. La solicitud queda pendiente: confirma disponibilidad, transporte, importación y total final antes de pagar.",
              },
            ].map((step) => (
              <section key={step.title} className="card p-6">
                <h2 className="font-display text-xl font-bold">{step.title}</h2>
                <p className="mt-3 text-base leading-relaxed text-muted">{step.text}</p>
              </section>
            ))}
          </div>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href={lh("/lots")} className="btn-primary">
              <TranslatedText text={"Explorar lotes"} />
            </Link>
            <Link href={lh("/cart")} className="btn-ghost">
              <TranslatedText text={"Ver carrito"} />
            </Link>
          </div>
        </div>
      </>
    );
  const steps = [
    {
      icon: Search,
      title: "Explore the catalog",
      text: "Filter by retailer, condition, category or lot size. Review quantities, shipping origins and the descriptions attached to product photos.",
    },
    {
      icon: ShoppingCart,
      title: "Add your lot to cart",
      text: "Choose Add to cart on a priced lot. Prices cover one lot or the stated minimum order. Listings without a current price cannot be purchased.",
    },
    {
      icon: Truck,
      title: "Review and check out",
      text: "Review your cart and enter your delivery details at checkout. Review the lot condition and contents before ordering; product photos are not a guaranteed manifest.",
    },
  ];
  return (
    <>
      <section className="bg-ink text-white">
        <div className="container-pp py-12 sm:py-16">
          <p className="label text-leaf">
            <TranslatedText text={"For your next inventory decision"} />
          </p>
          <h1 className="font-display text-3xl font-bold sm:text-5xl">
            <TranslatedText text={"Find a load. Confirm the details."} />
          </h1>
          <p className="mt-4 max-w-2xl text-lg text-white/75">
            <TranslatedText
              text={"Browse inventory, add your selected lots to cart and check out."}
            />
          </p>
        </div>
      </section>
      <div className="container-pp py-12">
        <div className="grid gap-5 md:grid-cols-3">
          {steps.map((step) => (
            <section key={step.title} className="card p-6">
              <step.icon aria-hidden className="mb-5 h-7 w-7 text-signal-dark" />
              <h2 className="font-display text-xl font-bold">{step.title}</h2>
              <p className="mt-3 text-base leading-relaxed text-muted">{step.text}</p>
            </section>
          ))}
        </div>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/lots" className="btn-primary">
            <TranslatedText text={"Explore all lots"} />
          </Link>
          <Link href="/cart" className="btn-ghost">
            <TranslatedText text={"View cart"} />
          </Link>
        </div>
      </div>
    </>
  );
}
