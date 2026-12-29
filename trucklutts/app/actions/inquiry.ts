"use server";

/**
 * @file Handles requests that change customer enquiries. These functions run on the server, where
 * form entries and access rules can be checked before saved data changes.
 */

import { z } from "zod";
import { db } from "@/lib/db";
import { LIMITS, clientIp, rateLimit } from "@/lib/rateLimit";
import { notifyInquiry } from "@/lib/inquiry-email";
import { getLocale } from "@/i18n/server";

export type InquiryState = { error?: string; ok?: string } | undefined;

const schema = z.object({
  topic: z.enum(["CONTACT", "NEWSLETTER", "PRO", "VOLUME", "AFFILIATE", "EVENTS", "INTEGRATIONS"]),
  email: z.string().trim().toLowerCase().email("Enter a valid email").max(254),
  name: z.string().trim().max(200).optional().default(""),
  company: z.string().trim().max(300).optional().default(""),
  body: z.string().trim().max(10000).optional().default(""),
});

/**
 * Shared handler for the contact form, newsletter box and program applications.
 */
export async function submitInquiry(_: InquiryState, formData: FormData): Promise<InquiryState> {
  const rl = rateLimit(`inquiry:${await clientIp()}`, LIMITS.inquiry.max, LIMITS.inquiry.windowMs);
  if (!rl.ok) return { error: rl.message };
  const parsed = schema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  if (parsed.data.topic === "CONTACT" && !parsed.data.body)
    return { error: "Please enter your message." };
  // Repeated subscriptions are successful without creating duplicate subscribers or welcome mail.
  if (
    parsed.data.topic === "NEWSLETTER" &&
    (await db.inquiry.findFirst({
      where: { topic: "NEWSLETTER", email: parsed.data.email },
      select: { id: true },
    }))
  )
    return { ok: "Thank you. You are subscribed to our inventory updates." };
  let inquiry;
  try {
    inquiry = await db.inquiry.create({ data: parsed.data });
  } catch {
    return { error: "Your message could not be saved. Please try again." };
  }
  await notifyInquiry(inquiry, await getLocale());
  return {
    ok:
      parsed.data.topic === "NEWSLETTER"
        ? "Thank you. You are subscribed to our inventory updates."
        : "Your inquiry has been saved. Thank you for contacting Escalate Wholesale.",
  };
}
