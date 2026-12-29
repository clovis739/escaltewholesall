/** Inform the account owner after a password update, without ever including their password. */
import "server-only";
import { emailConfigured, sendEmail } from "./email";
import { emailLayout, emailLinkBase, esc } from "./email-layout";
import { getUserLocale } from "./user-locale";

/** Email failure cannot undo a successful password change. */
export async function notifyPasswordChanged(user: { id: string; email: string }, version: string) {
  if (!emailConfigured()) return;
  try {
    const lang = await getUserLocale();
    const es = lang === "es";
    const heading = es ? "Tu contraseña se ha actualizado" : "Your password has been updated";
    const message = es
      ? "La contraseña de tu cuenta de Escalate Wholesale se ha cambiado. Las demás sesiones y los enlaces anteriores para restablecer la contraseña ya no son válidos."
      : "Your Escalate Wholesale account password was changed. Other signed-in sessions and earlier password reset links are no longer valid.";
    const help = es
      ? "Si no hiciste este cambio, solicita un nuevo enlace de recuperación y contacta con nuestro equipo de inmediato."
      : "If you did not make this change, request a new reset link and contact our team immediately.";
    const url = `${emailLinkBase(lang)}/forgot-password`;
    await sendEmail({
      to: user.email,
      subject: `${heading} | Escalate Wholesale`,
      text: `${heading}\n\n${message}\n\n${help}\n\n${url}`,
      html: emailLayout({
        lang,
        title: heading,
        preheader: heading,
        heading,
        eyebrow: es ? "Seguridad de la cuenta" : "Account security",
        introHtml: esc(message),
        noteHtml: esc(help),
        cta: { label: es ? "Proteger mi cuenta" : "Secure my account", href: url },
        reason: es
          ? "Aviso de seguridad de tu cuenta."
          : "A security notification for your account.",
      }),
      idempotencyKey: `password-changed/${user.id}/${version}`,
    });
  } catch {
    console.warn("Password updated; its security notification could not be sent.");
  }
}
