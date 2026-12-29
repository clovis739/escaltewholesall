# WhatsApp ordering

WhatsApp is off until a number is saved in Admin > Site > Business profile > WhatsApp; STORE_WHATSAPP remains an environment fallback. With a missing or invalid number, the chat button, order buttons, checkout option and groups popup are all hidden.

Product cards, product pages, cart, checkout and pending-order continuation open a contact review dialog. Guests can enter their name and phone without checkout. Signed-in buyers start with their saved contact and delivery details. Checkout uses current, unsaved form values for recipient, phone, address, notes, purchase order and delivery preferences. Buyers can edit the contact details before continuing.

Continuing opens the admin WhatsApp chat with the reviewed contact details, selected products, quantities, links, known prices and merchandise total/discount where applicable. Spanish requests use Spanish text and approximate MXN prices. Unpriced items have no invented prices. Freight and the final total require confirmation.

Only explicit contact and request fields are included. Passwords, session tokens, payment credentials and arbitrary form fields are excluded. Personal details are not embedded in a WhatsApp link during server rendering: the outbound URL is created only when the buyer submits the review dialog. WhatsApp receives that prepared URL. The buyer must press Send in WhatsApp. Opening the chat does not send a message, collect payment or create an order.

The separate checkout submission retains validation, inventory reservation and account requirements. Saved-order continuation includes the order number and shipping snapshot. Explicitly disabled WhatsApp payment settings are respected.

Verification: scripts/verify-whatsapp.ts checks number normalization, message content, latest checkout fields and secret exclusion. scripts/verify-whatsapp-purchase.ts exercises guest and signed-in flows with window.open intercepted; no messages are sent. npm run verify:checkout checks dropdowns and responsive checkout presentation.
