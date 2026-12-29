/**
 * @file Built-in content for page seo. Keeping this information separate from the page layout
 * makes the wording and configuration easier to locate and maintain.
 */

/**
 * Metadata describes the actual catalog; unsupported template programs stay out of search.
 *
 * Each indexable page targets one primary keyword (see the SEO plan): it leads the title, and the
 * description works it in with one or two secondary terms. Titles that do not name the brand get
 * " | Escalate Wholesale" from the layout template, so keep them to about 40 characters.
 * Descriptions stay at or under 155 characters so Google shows them whole. Spanish versions live
 * in src/i18n/es-seo.ts.
 */
export const PAGE_SEO: Record<string, { title: string; description: string; noIndex?: boolean }> = {
  "/": {
    title: "Liquidation Pallets & Truckloads for Sale | Escalate Wholesale",
    description:
      "Buy wholesale liquidation pallets, truckloads and case packs of Amazon and Target returns and overstock. Compare photos, condition and prices.",
  },
  "/lots": {
    title: "Shop All Wholesale Liquidation Lots",
    description:
      "Shop every liquidation pallet, truckload and case pack in stock. Filter by retailer, category, condition and load size, then compare photos and prices.",
  },
  "/truckloads": {
    title: "Liquidation Truckloads for Sale",
    description:
      "Buy full liquidation truckloads of Amazon, Target and retail returns and overstock. Compare pallet counts, condition, shipping origin and prices.",
  },
  "/pallets": {
    title: "Wholesale Liquidation Pallets for Sale",
    description:
      "Buy liquidation pallets of clothing, tools, bedding, housewares and general merchandise. Compare minimum orders, photos, condition and prices.",
  },
  "/case-packs": {
    title: "Wholesale Case Packs & Bulk Lots",
    description:
      "Buy new overstock in case packs and bulk lots for resale. Check each listing for quantities, packaging, minimum order and price per unit.",
  },
  "/categories": {
    title: "Liquidation Pallets by Category",
    description:
      "Shop liquidation pallets by category: clothing, footwear, electronics, tools, toys, furniture, grocery, bin store and general merchandise.",
  },
  "/new": {
    title: "New Liquidation Pallets & Truckloads",
    description:
      "The newest liquidation pallets, truckloads and case packs added to the catalog, with photos, condition, quantities, shipping origin and prices.",
  },
  "/trending": {
    title: "Popular Liquidation Pallets & Loads",
    description:
      "See the liquidation pallets and truckloads resellers view most. Compare Amazon, Target and other retail programs by category, condition and size.",
  },
  "/about": {
    title: "About Escalate Wholesale | Liquidation Supplier",
    description:
      "Escalate Wholesale sells liquidation pallets, truckloads and case packs to resellers, bin stores and discount retailers across the US and Mexico.",
  },
  "/contact": {
    title: "Contact Escalate Wholesale | Santa Fe Springs, CA",
    description:
      "Contact Escalate Wholesale about liquidation pallets and truckloads. Warehouse: 14059 Stage Rd, Santa Fe Springs, CA 90670. Ask about a lot or freight.",
  },
  "/how-to-buy": {
    title: "How to Buy Liquidation Pallets",
    description:
      "How to buy liquidation pallets and truckloads: read the lot details, compare per-unit and full-load prices, add fixed-price lots to cart and check out.",
  },
  "/how-it-works": {
    title: "How Wholesale Buying Works",
    description:
      "Understand lot sizes, product images, condition and pricing before selecting inventory. Start with the Escalate buying guide.",
  },
  "/shipping": {
    title: "Pallet & Truckload Freight Shipping",
    description:
      "How liquidation pallets and truckloads ship: published shipping origins, dispatch times and freight options for your lot and delivery address.",
  },
  "/blog": {
    title: "Liquidation Buying Guides & Reseller Tips",
    description:
      "Guides for resellers: truckload pricing, Amazon and Target liquidation programs, manifests, bin store inventory and preparing for pallet delivery.",
  },
  "/guides": {
    title: "Liquidation Buying Guides by Store Type",
    description:
      "Which liquidation pallets suit your business? Buying guides for bin stores, discount stores, online sellers and flea market resellers.",
  },
  "/help": {
    title: "Buyer Help: Pallets & Truckloads",
    description:
      "Answers for buyers of liquidation pallets and truckloads: lot details, condition, pricing, ordering, account, freight and delivery.",
  },
  "/site-map": {
    title: "Escalate Website Directory",
    description:
      "Find inventory categories, truckload listings, buying guides, blog articles and buyer information on the Escalate website.",
  },
  "/search": {
    title: "Search Wholesale Inventory",
    description: "Search Escalate lots by product, retailer, category and source reference.",
    noIndex: true,
  },
  "/quote": {
    title: "Inventory & Delivery Inquiry",
    description:
      "Send a question about selected inventory, configuration-dependent pricing or delivery arrangements.",
    noIndex: true,
  },
  "/collections": {
    title: "Inventory Collections",
    description:
      "Explore grouped wholesale inventory and review individual product specifications.",
    noIndex: true,
  },
  "/volume-buyers": {
    title: "Volume Buying Information",
    description:
      "Contact Escalate with the categories, quantities and destinations needed for your business.",
    noIndex: true,
  },
  "/pro": {
    title: "Buyer Program Information",
    description: "Contact Escalate to discuss your wholesale inventory requirements.",
    noIndex: true,
  },
  "/affiliates": {
    title: "Partner Information",
    description: "Contact Escalate for current partnership information.",
    noIndex: true,
  },
  "/events": {
    title: "Events Information",
    description: "Contact Escalate for current events and visit information.",
    noIndex: true,
  },
  "/integrations": {
    title: "Integration Information",
    description: "Contact Escalate to discuss inventory data and integration requirements.",
    noIndex: true,
  },
  "/liquidation-pallets-columbus-ohio": {
    title: "Wholesale Shipping Origins",
    description:
      "See the shipping origin published on each lot. Escalate has not published a Columbus pickup address.",
    noIndex: true,
  },
};

export const BRAND_DESCRIPTION = PAGE_SEO["/"].description;
