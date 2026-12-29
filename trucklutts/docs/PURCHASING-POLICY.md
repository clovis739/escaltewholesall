# Purchasing notices and payment flow

The owner's reference is implemented as shared copy in `content/purchase-policy.ts` and
a reusable `PurchaseNotice` component. It appears on product details, cart, checkout,
the WhatsApp purchase dialog. Terms, help, sales-policy pages
and merchant return metadata use the same final-sales policy. Spanish copy is included.

Checkout offers ACH bank transfer and Zelle, with WhatsApp available to arrange an order.
Card payments are accepted; a card method can be enabled there too. Recipient and bank details remain editable through
**Admin → Site → Checkout**. Configure the actual recipient instructions there; no bank
account or Zelle recipient was invented or taken from the reference screenshots.

New orders record the accepted policy version internally. Customer-facing notes omit that
internal marker. Buyer cancellation is blocked for those orders; previous orders retain their
accepted cancellation behavior. Administrators can still resolve order problems and cancellations.

Approval triggers the customer approval email and makes payment instructions available on
the order page. Marking an order approved does not mark it paid. Shipment/pickup release for
new orders requires recorded full cleared payment.

The shipping notice promises information within 24–28 hours after cleared payment; it does
not promise delivery within that time. Buyers are directed to email and their order account.

Email delivery needs `RESEND_API_KEY`, a verified `EMAIL_FROM`, the admin inbox `EMAIL_TO`
and the correct `APP_URL`. These are not configured in the local environment at this update.
Code and template checks do not prove actual delivery. Browser checks used temporary local
records, removed them afterward, and sent no emails or payments.

The settings update and private backup apply locally only. Nothing was pushed or deployed.

## Payment methods, guest checkout and countries (December 2026)

- **Payment methods.** Checkout offers Wire / ACH bank transfer, Zelle, **Mexico CLABE (SPEI)** and
  WhatsApp. Each can be switched on or off in **Admin → Site → Checkout**, where the recipient
  details go in its payment instructions. The Mexico CLABE method also has an 18-digit **CLABE**
  field (validated) and stays hidden at checkout until a CLABE is saved; the CLABE is added to its
  instructions on the order page and in emails. No account numbers are stored in code.
- **Guest checkout.** On the way to buying (sign-in page reached from a lot, the cart or
  checkout), buyers can choose **Continue as guest** with a name and email instead of signing in
  or creating an account. The guest gets a passwordless account record (role `GUEST`) and a
  session that only sees orders placed during that session; account pages send guests to their
  orders and checkout never pre-fills a guest's address. Customer emails link to the order with a
  private key (`/orders/<id>?key=…`, HMAC of the order ID with `AUTH_SECRET`) that shows that one
  order read-only without signing in. A guest can later use **Forgot password** to set a password,
  which turns the record into a normal buyer account with its orders. An email that already has a
  real account must sign in. Guest starts are rate-limited like registration. No database schema
  change was needed.
- **Countries.** The checkout country list has 74 countries from North, Central and South America,
  the Caribbean, Europe, the Middle East and Asia-Pacific (`lib/countries.ts`, Spanish names on
  `/es`); African countries are not offered. Orders keep the English country name. Mexico keeps
  its state list and 5-digit postal codes. Every order outside the United States is saved with
  transport and import costs pending (shipping 0 = to be confirmed), may only use the manual
  payment methods above, and gets payment instructions after approval, as Mexico orders do.
