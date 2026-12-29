/**
 * Branded contact acknowledgements and newsletter welcomes. These pure builders return both
 * HTML and plain text, so the same message works in visual, text-only and accessible inboxes.
 */
import {
  emailLayout,
  emailLinkBase,
  esc,
  callout,
  factTable,
  paragraph,
  sectionTitle,
} from "./email-layout";
import type { Built, Lang } from "./email-templates";

export type InquiryNotice = {
  id: string;
  topic: string;
  name: string;
  email: string;
  company: string;
  body: string;
};

/** Confirm the saved request and include its reference, contact details and exact message. */
export function inquiryAcknowledgementEmail(d: InquiryNotice, lang: Lang = "en"): Built {
  const es = lang === "es";
  const heading = es ? "Gracias por contactar con nosotros" : "Thank you for contacting us";
  const greeting = d.name ? (es ? `Hola, ${d.name}.` : `Hi ${d.name},`) : es ? "Hola." : "Hello,";
  const message = es
    ? "Hemos recibido tu mensaje. Nuestro equipo lo revisará y se pondrá en contacto contigo en cuanto sea posible."
    : "We have received your message. Our team will review it and get back to you as soon as possible.";
  const reply = es
    ? "¿Quieres añadir algo? Responde a este correo e incluye tu número de referencia."
    : "Anything to add? Reply to this email and include your reference number.";
  const reference = `NS-${d.id.toUpperCase()}`;
  const facts: [string, string][] = [
    [es ? "Nombre" : "Name", d.name || (es ? "No indicado" : "Not provided")],
    [es ? "Correo electrónico" : "Email", d.email],
    ...(d.company ? [[es ? "Empresa" : "Company", d.company] as [string, string]] : []),
  ];
  return {
    subject: `${heading} | Escalate Wholesale`,
    text: [
      heading,
      greeting,
      message,
      reference,
      ...facts.map(([k, v]) => `${k}: ${v}`),
      d.body,
      reply,
    ]
      .filter(Boolean)
      .join("\n\n"),
    html: emailLayout({
      lang,
      title: heading,
      preheader: message,
      eyebrow: es ? "Mensaje recibido" : "Message received",
      heading,
      introHtml: `${esc(greeting)} ${esc(message)}`,
      bodyHtml:
        callout(es ? "Tu referencia" : "Your reference", reference) +
        factTable(facts) +
        (d.body
          ? sectionTitle(es ? "Copia de tu mensaje" : "A copy of your message") +
            paragraph(esc(d.body).replace(/\n/g, "<br>"))
          : "") +
        paragraph(esc(reply)),
      cta: {
        label: es ? "Explorar el inventario" : "Explore inventory",
        href: `${emailLinkBase(lang)}/lots`,
      },
      reason: es
        ? "Recibes este correo porque enviaste una consulta en nuestro sitio web."
        : "You received this email because you submitted an inquiry on our website.",
    }),
  };
}

/** Welcome an opted-in subscriber without inventing discounts, stock promises or a schedule. */
export function newsletterWelcomeEmail(unsubscribeUrl: string, lang: Lang = "en"): Built {
  const es = lang === "es";
  const heading = es ? "Ya estás en la lista" : "You're on the list";
  const message = es
    ? "Gracias por suscribirte a las novedades de Escalate Wholesale. Te enviaremos noticias sobre nuevos lotes, inventario mayorista y oportunidades de compra."
    : "Thank you for subscribing to Escalate Wholesale updates. Look out for news about new lots, wholesale inventory and buying opportunities.";
  const browse = es
    ? "Mientras tanto, explora los lotes disponibles y encuentra inventario para tu negocio."
    : "In the meantime, explore available lots and find inventory for your business.";
  const unsubscribe = es ? "Cancelar suscripción" : "Unsubscribe";
  return {
    subject: es
      ? "Bienvenido a las novedades de Escalate Wholesale"
      : "Welcome to Escalate Wholesale updates",
    text: [
      heading,
      message,
      browse,
      `${emailLinkBase(lang)}/lots`,
      `${unsubscribe}: ${unsubscribeUrl}`,
    ].join("\n\n"),
    html: emailLayout({
      lang,
      title: heading,
      preheader: message,
      eyebrow: es ? "Novedades del inventario" : "Inventory updates",
      heading,
      introHtml: esc(message),
      bodyHtml:
        sectionTitle(es ? "Encuentra tu próximo lote" : "Find your next lot") +
        paragraph(esc(browse)),
      cta: {
        label: es ? "Ver los últimos lotes" : "Shop the latest lots",
        href: `${emailLinkBase(lang)}/lots`,
      },
      noteHtml: `<a href="${esc(unsubscribeUrl)}" style="color:#004a80;text-decoration:underline">${unsubscribe}</a>`,
      reason: es
        ? "Recibes este correo porque te suscribiste a nuestras novedades en el sitio web."
        : "You received this email because you subscribed to updates on our website.",
    }),
  };
}
