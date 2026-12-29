/** Current store policies. Shared purchasing text is maintained in content/purchase-policy.ts. */
import type { Article } from "./types";

export const LEGAL: Article[] = [
  {
    slug: "terms",
    title: "Terms of Service",
    date: "2026-11-30",
    excerpt: "The rules for buying from Escalate Wholesale.",
    body: [
      {
        h: "1. Who we are",
        p: [
          'Escalate Wholesale sells liquidation inventory that we own and hold in our own warehouse to businesses that buy it for resale ("Buyers"). We are the seller of record for every lot on this site.',
        ],
      },
      {
        h: "2. Business accounts",
        p: [
          "Accounts are for businesses. You confirm that you are buying or selling for business purposes and that the information you give us is accurate.",
        ],
      },
      {
        h: "3. Listings and condition",
        p: [
          "We describe every lot as accurately as we can, including condition grade and manifest. Lots are sold as-is according to the listed grade. Manifest counts may vary slightly; see the Return & Refund Policy for remedies.",
        ],
      },
      {
        h: "4. Orders and payment",
        p: [
          "Once your order has been approved, we will email ACH instructions so you can pay directly into our bank account. Use your order number as the payment reference. Your order will not ship until the funds have cleared.",
          "After payment has cleared, we will email shipping information within 24–28 hours. Check your email for shipping instructions.",
          "All sales are final. No cancellations, returns or exchanges after placing an order, except where required by law or for a remedy agreed in writing for an order problem.",
        ],
      },
      {
        h: "5. What we don't sell",
        p: [
          "We do not knowingly sell recalled, counterfeit, stolen or hazardous goods, or items whose sale is restricted by law. If you find one in a lot, contact us and we'll resolve it.",
        ],
      },
      {
        h: "6. Liability",
        p: [
          "To the extent permitted by law, Escalate Wholesale's liability for any claim is limited to the fees we received for the transaction concerned.",
        ],
      },
      {
        h: "7. Changes",
        p: [
          "We may update these terms. Continued use after an update means you accept the new terms.",
        ],
      },
      {
        h: "Resale and brand authorization",
        p: [
          "To third-party sellers: We are not an authorized distributor for the items we sell. We cannot provide brand authorization letters or manufacturer/distributor documents beyond our sales invoices. Complete your own marketplace and resale checks before ordering.",
        ],
      },
    ],
  },
  {
    slug: "privacy",
    title: "Privacy Policy",
    date: "2026-09-23",
    excerpt: "What we collect, why, and your choices.",
    body: [
      {
        h: "What we collect",
        list: [
          "Account details: name, business name, email, phone and addresses.",
          "Verification details: resale certificate number and issuing state.",
          "Transaction details: orders, questions you send us and reviews.",
          "Usage data: pages viewed and lots saved, used to improve the marketplace. We use Google Analytics to measure visits and purchases in aggregate; it is not used for advertising, and visitors who send a Global Privacy Control signal are not tracked.",
          "Live chat: if you message us through the chat box, the messages and any details you choose to share are handled by our chat provider, Smartsupp, so our team can reply.",
        ],
      },
      {
        h: "How we use it",
        p: [
          "To run the store, process orders, verify businesses, prevent fraud, and send service messages. We share delivery details only with the carrier that delivers your order.",
        ],
      },
      {
        h: "Your choices",
        p: [
          "You can update your details in your account at any time and ask us to delete your account by contacting support. We keep transaction records as required by law.",
        ],
      },
    ],
  },
  {
    slug: "cookies",
    title: "Cookie Policy",
    date: "2026-09-23",
    excerpt: "The small number of cookies we use.",
    body: [
      {
        p: [
          "Escalate Wholesale uses a session cookie to keep you signed in and a short-lived cookie to remember a promo code in your cart. We do not use advertising cookies.",
          "We use Google Analytics to understand how visitors use the site (pages viewed, how they arrived, and completed orders, counted in aggregate). It sets first-party cookies named _ga and _ga_<ID> that last up to two years. Google signals and ad personalisation are turned off. If your browser sends a Global Privacy Control signal, Google Analytics does not run for you. You can also block these cookies in your browser settings or with Google’s opt-out add-on at tools.google.com/dlpage/gaoptout.",
          "Our live chat box is provided by Smartsupp. It uses its own cookies to keep your conversation open as you move between pages and to recognise you if you come back.",
        ],
      },
    ],
  },
  {
    slug: "returns-and-disputes",
    title: "Final Sales & Order Problems Policy",
    date: "2026-11-30",
    excerpt:
      "All sales are final. No cancellations, returns or exchanges after placing an order, except where required by law or for a remedy agreed in writing for an order problem.",
    body: [
      {
        h: "Final sales",
        p: [
          "All sales are final. No cancellations, returns or exchanges after placing an order, except where required by law or for a remedy agreed in writing for an order problem.",
          "This policy applies to new orders placed under these terms. Previously accepted order terms remain applicable to earlier orders.",
        ],
      },
      {
        h: "Check before placing an order",
        p: [
          "To third-party sellers: We are not an authorized distributor for the items we sell. We cannot provide brand authorization letters or manufacturer/distributor documents beyond our sales invoices. Complete your own marketplace and resale checks before ordering.",
          "Review the product description, condition, quantities, sizes, shipping arrangements and resale restrictions before ordering.",
        ],
      },
      {
        h: "Payment and shipping",
        p: [
          "Once your order has been approved, we will email ACH instructions so you can pay directly into our bank account. Use your order number as the payment reference. Your order will not ship until the funds have cleared.",
          "After payment has cleared, we will email shipping information within 24–28 hours. Check your email for shipping instructions.",
        ],
      },
      {
        h: "Problems with an order",
        p: [
          "If the wrong goods arrive, an item is unavailable, the order materially differs from its written description, or there is transit damage, contact our team promptly with your order number, photographs and delivery paperwork. Do not send goods back without written instructions. Any remedy is agreed in writing or provided where required by law.",
        ],
      },
      {
        h: "Payment verification",
        p: [
          "Submitting a request does not charge a card or prove receipt of payment. Orders are released only after full payment is verified.",
        ],
      },
    ],
  },
  {
    slug: "prohibited-items",
    title: "Prohibited Items",
    date: "2026-09-23",
    excerpt: "What can't be sold on Escalate Wholesale.",
    body: [
      {
        list: [
          "Recalled products",
          "Counterfeit or infringing goods",
          "Stolen property",
          "Weapons, ammunition and explosives",
          "Hazardous materials that require special freight handling",
          "Prescription drugs and medical devices that require a license",
          "Expired food, supplements or cosmetics",
        ],
      },
    ],
  },
  {
    slug: "intellectual-property",
    title: "Intellectual Property Policy",
    date: "2026-09-23",
    excerpt: "Reporting listings that infringe your rights.",
    body: [
      {
        p: [
          "If you believe a listing infringes your trademark or copyright, send us the listing URL, a description of your rights, and your contact details. We will review promptly and may remove listings and suspend repeat infringers.",
        ],
      },
    ],
  },
  {
    slug: "accessibility",
    title: "Accessibility Statement",
    date: "2026-09-23",
    excerpt: "Our commitment to an accessible store.",
    body: [
      {
        p: [
          "We aim to meet WCAG 2.1 AA across Escalate Wholesale. If something is hard to use with assistive technology, contact us and tell us the page and what happened — we'll work on a fix and help you complete your task in the meantime.",
        ],
      },
    ],
  },
];
