/** Check both inquiry recipients, language, safe HTML, signed opt-out links and failure isolation. */
import assert from "node:assert/strict";
import { notifyInquiry } from "../lib/inquiry-email";
import {
  inquiryAcknowledgementEmail,
  newsletterWelcomeEmail,
} from "../lib/inquiry-email-templates";
import { newsletterToken, readNewsletterToken } from "../lib/newsletter-token";
import { db } from "../lib/db";

async function main() {
  const originalFetch = globalThis.fetch;
  const captured: {
    to: string[];
    subject: string;
    text: string;
    html: string;
    reply_to?: string;
  }[] = [];
  process.env.RESEND_API_KEY = "re_intercepted_test";
  process.env.EMAIL_FROM = "Escalate Wholesale <orders@example.invalid>";
  process.env.EMAIL_TO = "sales@example.invalid";
  process.env.APP_URL = "https://escalatewholesale.com";
  process.env.AUTH_SECRET = "test-only-newsletter-signature-secret";
  let rejectCustomer = false;
  globalThis.fetch = async (input, init) => {
    assert.equal(String(input), "https://api.resend.com/emails");
    const message = JSON.parse(String(init?.body));
    captured.push(message);
    if (rejectCustomer && !message.to.includes("sales@example.invalid"))
      return new Response(JSON.stringify({ name: "test_rejection" }), { status: 503 });
    return new Response(JSON.stringify({ id: "intercepted-test" }), { status: 200 });
  };
  const inquiry = {
    id: `emailcheck${Date.now()}`,
    topic: "CONTACT",
    name: "Alex <script>",
    email: `forms-${Date.now()}@example.invalid`,
    company: "A & B",
    body: "Please confirm availability.\nThanks <img src=x onerror=alert(1)>",
  };
  try {
    for (const lang of ["en", "es"] as const) {
      captured.length = 0;
      await notifyInquiry(inquiry, lang);
      assert.equal(captured.length, 2);
      const customer = captured.find((m) => m.to.includes(inquiry.email))!;
      const admin = captured.find((m) => m.to.includes("sales@example.invalid"))!;
      assert(customer && admin);
      assert.equal(admin.reply_to, inquiry.email);
      assert.equal(customer.reply_to, "sales@example.invalid");
      assert(customer.text.includes(inquiry.body));
      assert(customer.html.includes(`lang="${lang}"`));
      assert(!customer.html.includes("<script>"));
      assert(!customer.html.includes("<img src=x"));
      assert(customer.html.includes("&lt;img"));
      assert(!customer.html.includes("PalletPort"));
      assert(!customer.html.includes("liquidationpalletssale.com"));
      captured.length = 0;
      await notifyInquiry({ ...inquiry, topic: "NEWSLETTER", name: "", body: "" }, lang);
      const welcome = captured.find((m) => m.to.includes(inquiry.email))!;
      assert(welcome.html.includes("/newsletter/unsubscribe?token="));
      assert(welcome.text.includes(lang === "es" ? "suscribirte" : "subscribing"));
    }
    const token = newsletterToken(inquiry.id);
    assert.equal(readNewsletterToken(token), inquiry.id);
    assert.equal(readNewsletterToken(token + "x"), null);
    assert.equal(readNewsletterToken("bad"), null);
    assert.equal(
      readNewsletterToken(newsletterToken("another-subscription")),
      "another-subscription",
    );
    captured.length = 0;
    rejectCustomer = true;
    await notifyInquiry(inquiry, "en");
    assert.equal(captured.length, 2, "Customer rejection must not block admin notification");
    rejectCustomer = false;

    assert(inquiryAcknowledgementEmail(inquiry).html.includes("NS-"));
    assert(
      newsletterWelcomeEmail("https://example.invalid/unsubscribe", "es").html.includes(
        "Cancelar suscripción",
      ),
    );
    console.log(
      "Verified contact/newsletter customer + admin delivery, reply-to, English/Spanish, escaping, signatures and independent failure handling. All provider requests intercepted.",
    );
  } finally {
    globalThis.fetch = originalFetch;
    await db.$disconnect();
  }
}
main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
