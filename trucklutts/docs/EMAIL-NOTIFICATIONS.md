# Customer and admin emails

All templates share the blue Escalate Wholesale header, responsive table layout, support address,
plain-text alternative and safe escaping of customer-provided text.

| Event                                                             | Customer                                                                                                                        | Admin                                                                        |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| Checkout saved                                                    | Receipt with purchased items, quantities, prices, totals, delivery/contact details, available product thumbnails and order link | Immediate new-order notification with customer reply-to and admin order link |
| Order approved, tracking updated, shipped, delivered or cancelled | Existing lifecycle templates use the same branding                                                                              | Buyer cancellation notification where applicable                             |
| Contact or program form saved                                     | Thank-you email, reference and copy of submitted message                                                                        | Inquiry with customer reply-to, saved in Admin → Inbox                       |
| Newsletter signup                                                 | Welcome with inventory link and signed unsubscribe link                                                                         | New subscriber notification, saved under Newsletter in Admin → Inbox         |

Delivery starts after the database write succeeds. Customer/admin requests run concurrently and
are awaited before the request finishes; an email failure does not erase the saved submission.
Provider idempotency keys distinguish each event and recipient. Provider acceptance does not
guarantee inbox delivery: inspect Resend logs for rejected, bounced or suppressed addresses.
There is no durable retry queue or newsletter campaign sender in this change.

Repeated newsletter signups reuse the existing subscription without another welcome. Opt-out
requires pressing the confirmation button; merely opening a link cannot unsubscribe someone.
Opt-out removes that subscription, not account data or transactional order notifications.
An old subscription token cannot cancel a newer subscription. Keep AUTH_SECRET stable.

## Environment

On the live server, run `sudo escalate-email`: it asks for the inbox and the Resend key, sends a test
email, saves the settings and restarts the store. For local use, set these in `.env`:

```env
APP_URL=https://www.escalatewholesale.com
EMAIL_FROM=Escalate Wholesale <orders@sales.escalatewholesale.com>
EMAIL_TO=sales@escalatewholesale.com
RESEND_API_KEY=<save the private Resend key in your environment>
AUTH_SECRET=<existing stable application secret>
```

Emails are sent from sales.escalatewholesale.com, which must be verified in Resend; the API key needs
sending access to that domain. Domain verification does not create an inbox for
sales@escalatewholesale.com: that address must separately be a working mailbox or forwarding alias.
Admin → Site settings → Order notifications can override the admin recipient for orders.
Contact/newsletter notifications use EMAIL_TO. Neither credentials nor bank account details
are embedded in these source files.

## Local checks and previews

```powershell
node --conditions=react-server --env-file=.env --import tsx scripts/verify-order-email.ts
node --conditions=react-server --env-file=.env --import tsx scripts/verify-inquiry-email.ts
node --conditions=react-server --env-file=.env --import tsx scripts/preview-emails.ts
```

Verification intercepts the provider; it sends no real email. Previews use invented customer
details and are written to the ignored .tmp/email-previews/index.html file. Never publish previews.
