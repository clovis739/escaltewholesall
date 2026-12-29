/** Send customer and team messages independently, only after the form entry is safely saved. */
import "server-only";
import { emailConfigured, sendEmail, validEmail } from "./email";
import { emailLinkBase, inquiryEmailHtml } from "./email-layout";
import {
  inquiryAcknowledgementEmail,
  newsletterWelcomeEmail,
  type InquiryNotice,
} from "./inquiry-email-templates";
import { newsletterToken } from "./newsletter-token";
import type { Locale } from "@/i18n/config";

/** Await both deliveries during the request so serverless shutdown cannot discard a pending send. */
export async function notifyInquiry(inquiry: InquiryNotice, lang: Locale) {
  if (!emailConfigured()) {
    console.warn("Inquiry saved; email sending is not configured.");
    return;
  }
  const admin = process.env.EMAIL_TO?.trim();
  const newsletter = inquiry.topic === "NEWSLETTER";
  // Each recipient has its own settled job. A rejected admin delivery cannot suppress the reply.
  const jobs: (() => Promise<unknown>)[] = [
    async () => {
      const mail = newsletter
        ? newsletterWelcomeEmail(
            `${emailLinkBase(lang)}/newsletter/unsubscribe?token=${encodeURIComponent(newsletterToken(inquiry.id))}`,
            lang,
          )
        : inquiryAcknowledgementEmail(inquiry, lang);
      return sendEmail({
        to: inquiry.email,
        ...mail,
        idempotencyKey: `inquiry-customer/${inquiry.id}`,
      });
    },
  ];
  if (validEmail(admin))
    jobs.push(() =>
      sendEmail({
        to: admin!,
        replyTo: inquiry.email,
        subject: newsletter
          ? "New newsletter subscriber | Escalate Wholesale"
          : `New ${inquiry.topic.toLowerCase()} inquiry | Escalate Wholesale`,
        text: `Reference: NS-${inquiry.id.toUpperCase()}\nTopic: ${inquiry.topic}\nName: ${inquiry.name}\nEmail: ${inquiry.email}\nCompany: ${inquiry.company}\n\n${inquiry.body}`,
        html: inquiryEmailHtml(inquiry),
        idempotencyKey: `inquiry/${inquiry.id}`,
      }),
    );
  const results = await Promise.allSettled(jobs.map((job) => job()));
  results.forEach((result, index) => {
    if (result.status === "rejected")
      console.warn(
        `Inquiry saved; ${index === 0 ? "customer acknowledgement" : "admin notification"} could not be sent.`,
      );
  });
}
