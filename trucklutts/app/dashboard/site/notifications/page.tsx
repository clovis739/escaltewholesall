/**
 * @file Administration page for /dashboard/site/notifications. It brings together the data and
 * screen sections used at this address; shared components handle the individual controls.
 */

import { redirect } from "next/navigation";
import { requireStaff } from "@/lib/auth";
import { db } from "@/lib/db";
import { emailConfigurationIssues } from "@/lib/email-client";
import { getOrderNotifications, notificationSchema } from "@/lib/order-notifications";
import { revalidatePath } from "@/lib/public-cache";
import { PageHeader } from "@/components/admin/PageHeader";
import { SubmitButton } from "@/components/SubmitButton";

/**
 * Checks site-settings permission and validates the notification inbox and acknowledgement
 * messages. The saved values change future order emails; secret delivery credentials remain
 * outside this form.
 */
async function save(form: FormData) {
  "use server";
  const { user } = await requireStaff("site", "/dashboard/site/notifications");
  const parsed = notificationSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) redirect("/dashboard/site/notifications?error=1");
  const value = JSON.stringify(parsed.data);
  await db.siteSetting.upsert({
    where: { key: "order-notifications" },
    create: { key: "order-notifications", value, updatedById: user.id },
    update: { value, updatedById: user.id },
  });
  revalidatePath("/dashboard/site/notifications");
  redirect("/dashboard/site/notifications?saved=1");
}
/**
 * Builds the notifications page from its current inputs and shared components. The returned screen
 * is displayed at this file's route.
 */
export default async function Notifications({
  searchParams,
}: {
  searchParams: Promise<{ saved?: string; error?: string }>;
}) {
  await requireStaff("site", "/dashboard/site/notifications");
  const settings = await getOrderNotifications();
  const issues = emailConfigurationIssues().filter(
    (issue) => !(settings.adminEmail && issue.startsWith("EMAIL_TO")),
  );
  const query = await searchParams;
  return (
    <>
      <PageHeader
        title="Order notifications"
        description="Customer acknowledgements and the admin inbox for checkout orders."
        back={{ href: "/dashboard/site", label: "Site settings" }}
      />
      <section className="card mb-6 space-y-2 p-5">
        <h2 className="font-semibold">Email delivery status</h2>
        {issues.length ? (
          <>
            <p className="text-sm text-rust">
              Email delivery needs configuration before messages can be sent.
            </p>
            <ul className="list-disc space-y-1 pl-5 text-sm">
              {issues.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
            <p className="text-sm text-muted">
              Set the server credentials securely in the hosting environment. API keys are never
              shown here.
            </p>
          </>
        ) : (
          <p className="text-sm">
            Configuration is present. Verify the sender domain with Resend before live orders.
          </p>
        )}
        <p className="text-sm text-muted">
          An order is saved before emails are attempted. A WhatsApp purchase chat is separate: the
          customer must send their prepared message; it does not submit a checkout order.
        </p>
      </section>
      {query.saved && (
        <p role="status" className="mb-4">
          Notification settings saved.
        </p>
      )}
      {query.error && (
        <p role="alert" className="mb-4 text-rust">
          Enter a valid admin email and confirmation messages of 10–2,000 characters.
        </p>
      )}
      <form action={save} className="card space-y-5 p-5">
        <div>
          <label htmlFor="adminEmail" className="label">
            New-order notification inbox
          </label>
          <input
            id="adminEmail"
            name="adminEmail"
            type="email"
            defaultValue={settings.adminEmail}
            className="input"
          />
          <p className="mt-1 text-xs text-muted">
            Leave blank to use EMAIL_TO from the hosting environment.
          </p>
        </div>
        <div>
          <label htmlFor="customerMessage" className="label">
            Customer acknowledgement — English
          </label>
          <textarea
            id="customerMessage"
            name="customerMessage"
            required
            minLength={10}
            maxLength={2000}
            rows={5}
            defaultValue={settings.customerMessage}
            className="input"
          />
        </div>
        <div>
          <label htmlFor="customerMessageEs" className="label">
            Customer acknowledgement — Spanish
          </label>
          <textarea
            id="customerMessageEs"
            name="customerMessageEs"
            required
            minLength={10}
            maxLength={2000}
            rows={5}
            defaultValue={settings.customerMessageEs}
            className="input"
          />
        </div>
        <p className="text-sm text-muted">
          Each email also includes the order reference, products, quantities, prices, address, phone
          and submitted notes.
        </p>
        <SubmitButton className="btn-primary">Save notifications</SubmitButton>
      </form>
    </>
  );
}
