# Reading and maintaining the code

This project contains the NovaStock storefront and its administration area. A **page** is a screen reached at a website address. A **component** is a smaller piece of a screen, such as a product card or a password field. A **server action** receives a form submission and checks it before changing saved information.

## Where to start

| Folder or file     | What it is responsible for                                                                     |
| ------------------ | ---------------------------------------------------------------------------------------------- |
| `app/`             | Pages and web endpoints. The folder path usually matches the website address.                  |
| `app/actions/`     | Form submissions that create or change accounts, orders, listings and settings.                |
| `app/dashboard/`   | Staff screens for running the store. Access is checked on the server.                          |
| `components/`      | Reusable pieces of screens and their browser interactions.                                     |
| `lib/`             | Shared business rules, database reads, prices, authentication and notifications.               |
| `content/`         | Built-in content, image references and editorial information.                                  |
| `i18n/`            | English/Spanish translation support.                                                           |
| `data/truckloads/` | Imported catalogue records, source evidence and catalogue types.                               |
| `prisma/`          | Database structure and initial-data scripts. Formatting a schema does not migrate data.        |
| `scripts/`         | Deliberately run maintenance, import and verification tools. These are not normal page visits. |
| `public/`          | Images, fonts and other files served directly to the browser.                                  |

Files begin with an overview of their purpose. Named functions have comments explaining their role. More detailed comments mark important decisions such as why a date must stay a date, why customer data cannot enter a shared cache, or why an email failure must not undo an order.

The comments explain the **reason** for a step rather than narrating every bracket or assignment. Variable types already describe the shape of an input; a useful comment explains what that input means to the store.

## Common changes

| Desired change                   | Start here                                                                 |
| -------------------------------- | -------------------------------------------------------------------------- |
| Homepage layout                  | `app/page.tsx`                                                             |
| Homepage review selection        | `components/content/HomeReviews.tsx`                                       |
| Review card layout and scrolling | `components/content/ReviewCarousel.tsx`                                    |
| Fictional preview review copy    | `content/demo-reviews.ts`                                                  |
| Product card layout              | `components/LotCard.tsx`                                                   |
| Product gallery and zoom         | `components/lot/LotGallery.tsx`, `components/lot/ZoomableProductImage.tsx` |
| Checkout screen                  | `app/checkout/CheckoutForm.tsx`                                            |
| Saving an order                  | `app/actions/orders.ts`                                                    |
| Customer/admin order emails      | `lib/order-email.ts`, `lib/order-notifications.ts`                         |
| WhatsApp contact review          | `components/WhatsAppPurchaseButton.tsx`                                    |
| Prepared WhatsApp message        | `lib/whatsapp-order.ts`                                                    |
| Sign-in and staff authorization  | `lib/session.ts`, `lib/auth.ts`, `lib/permissions.ts`                      |
| Editable site settings           | `lib/settings-schema.ts`, `lib/settings.ts`                                |
| Language and displayed currency  | `i18n/`, `lib/market.ts`, `lib/format.ts`                                  |

## How a request becomes an order

1. The checkout screen collects the buyer's contact and delivery choices.
2. The server checks the account, the selected payment method and the form fields.
3. It reads current inventory and recalculates the amounts. Values supplied by the browser are not trusted as prices.
4. The order and stock changes are saved together. If this database transaction fails, it does not leave half an order behind.
5. Notifications are prepared from the saved order. Email failures do not remove an order that already exists.

The WhatsApp button is a separate handoff. It prepares a chat message for the buyer to review and send; opening that chat does not itself place a checkout order or collect payment.

## Formatting commands

Install the JavaScript dependencies using the project's normal setup. Prettier is pinned in `package.json` so everyone gets the same formatting rules.

```sh
npm run format
npm run format:check
npm run format:prisma
```

For the Python maintenance scripts:

```sh
python -m pip install -r requirements-dev.txt
npm run format:python
npm run format:python:check
```

`.prettierrc.json` sets a 100-column target, two-space indentation and consistent quotes. Python uses four-space indentation and the same line-length target through `pyproject.toml`. `.editorconfig` keeps basic whitespace consistent in other editors. VS Code settings enable formatting on save and recommend the relevant formatter extensions; they do not install extensions automatically.

Formatters may keep a long URL, translation or CSS class string together because splitting the text could change its meaning. The editor's wrapping setting makes those lines readable without modifying the stored value.

Downloaded source evidence, generated build files, image assets, local backups, secrets and dependencies are excluded from automatic formatting. Do not run a formatter across another project's checkout or generated files.

## Checks after a change

```sh
npm run format:check
npx tsc --noEmit
npm run build
```

Run focused verification scripts for the affected flow. The repository already contains React lint findings; formatting does not silently disable those rules or refactor unrelated behavior. Compare against the existing findings when assessing a formatting-only change.

Use `docs/STORE-CONTENT-AND-NOTIFICATIONS.md` for the admin editing map and live-email setup requirements. Credentials belong in the server environment, never in comments, public content files or screenshots.
