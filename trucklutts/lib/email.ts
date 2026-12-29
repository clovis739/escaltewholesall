/**
 * @file Applies the current business name and logo text before passing an email to the delivery
 * service. Customer-facing branding therefore follows the saved business profile.
 */

import "server-only";
import { sendEmail as sendRaw } from "./email-client";
import { LOGO_WORDMARK, wordmarkHtml } from "./email-layout";
import { rebrandText } from "./settings-schema";

export { emailConfigured, validEmail } from "./email-client";

/**
 * Provides the esc html step used by email.
 */
const escHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/**
 * Sends an email with the current brand: every "Escalate Wholesale" in the subject, text and HTML
 * (templates, headers, footers) becomes the business name from Admin → Business profile, and the
 * header logo shows its accent word in light blue.
 */
export async function sendEmail(message: Parameters<typeof sendRaw>[0]) {
  let name = "";
  let accent = "";
  try {
    const { getBrandLogo } = await import("./brand");
    ({ name, accent } = await getBrandLogo());
  } catch {
    /* settings unavailable: send as written */
  }
  if (!name || name === "Escalate Wholesale") return sendRaw(message);
  const i = accent ? name.lastIndexOf(accent) : -1;
  const wordmark =
    i >= 0
      ? wordmarkHtml(
          escHtml(`${name.slice(0, i)}${name.slice(i + accent.length)}`.trim()),
          escHtml(accent),
        )
      : wordmarkHtml(escHtml(name));
  return sendRaw({
    ...message,
    subject: rebrandText(message.subject, name),
    text: rebrandText(message.text, name),
    ...(message.html
      ? { html: rebrandText(message.html.split(LOGO_WORDMARK).join(wordmark), escHtml(name)) }
      : {}),
  });
}
