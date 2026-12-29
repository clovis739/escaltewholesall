# Store content and order notifications

Checkout saves pending orders without marking them paid. Staff verify funds before recording payment. Warehouse booking has been removed; see [BOOKING-REMOVAL.md](./BOOKING-REMOVAL.md).

Admin controls:

- Lots: product titles, descriptions, prices, stock, photos, categories and shipping fields.
- Each lot's **Image descriptions**: alt text and captions for every gallery image. These override imported descriptions on the product page.
- Site settings > **English interface text**: searchable shared interface labels and messages. Preserve placeholders such as `{name}`. Spanish interface copy remains in Translations.
- Site settings: business profile, WhatsApp destination, homepage, navigation, About, FAQs, checkout settings and SEO defaults.
- Pages & posts: articles, guides, help pages, policies and custom pages.
- Site settings > **Order notifications**: admin inbox, English/Spanish acknowledgement and email configuration status.

The main product gallery spans the page's content width, above the specifications and purchase panel. Hovering zooms around the pointer. Touch users can enable zoom and drag. Keyboard users focus the viewer, press Enter to zoom, use arrow keys to pan and Escape to reset. Full-size view opens a wide native dialog with the same controls.

Checkout saves a pending request, updates inventory and clears the cart before attempting customer and admin emails. Each email includes the order reference, line items, amounts, receiving details, submitted phone and notes. The customer acknowledgement explains that the team will contact them to confirm the remaining arrangements. Email failures do not undo a saved order.

Live email requires a valid Resend API key in `RESEND_API_KEY`, a verified sender in `EMAIL_FROM`, an admin inbox in `EMAIL_TO` or the notification editor, and the public site URL in `APP_URL`. Store keys in the server environment, not the client bundle or interface copy editor. The current local configuration does not satisfy these requirements; no live email delivery is claimed.

WhatsApp purchases continue to the configured number +18182746389 with reviewed buyer details, items, quantities, links and known prices. A buyer must press Send in WhatsApp. That chat does not itself create a checkout order or email notification. Automatic replies to incoming WhatsApp messages require a connected WhatsApp Business Platform account.

Checks:

- `node --conditions=react-server --env-file=.env --import tsx scripts/verify-order-email.ts`: intercepts the email provider and checks customer/admin messages in both languages, without sending email.
- `scripts/verify-whatsapp-purchase.ts`: intercepts WhatsApp opening and checks guest, account and current checkout details.
- `scripts/verify-admin-content.ts`: verifies authorization, saved interface copy and new editing screens, restoring the test change.
- `scripts/verify-gallery-checkout.ts`: checks zoom, full-width layout, public copy and an isolated checkout transaction; restores inventory and removes test records. Run only with live email unconfigured.

The presentation cleanup retains source URLs, internal image-approval flags and original image files. A local backup of changed CMS copy is stored under ignored `.tmp/`. Old article URLs redirect to their renamed URL.
