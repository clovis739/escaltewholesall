/**
 * @file Creates the initial catalogue, pages and default business settings in the database. This
 * maintenance script writes data, so run it deliberately rather than as part of normal browsing.
 */

import { seedMexico } from "../lib/mexico-seed";
import { PrismaClient } from "@prisma/client";
import { DEFAULTS, SETTINGS_SCHEMAS, type SettingsKey } from "../lib/settings-schema";
import { catalog } from "../data/truckloads";
import { catalogPurchasePrice } from "../lib/catalog-purchase";
import { catalogGalleryImages } from "../lib/catalog-images";
import { seedEditorial } from "../lib/editorial-seed";

const db = new PrismaClient();
/**
 * Provides the photo step used by seed.
 */
const photo = (id: string) => {
  const product = catalog.products.find((p) => p.id === id)!;
  const images = product.images.filter((i) => i.usage_status === "approved_sample");
  return (
    (images.find((i) => i.visual_role === "lot_photo") ?? images[0] ?? product.images[0])?.url ?? ""
  );
};

/**
 * Runs this file's seed maintenance workflow. Setup, processing and cleanup belong here so the
 * operation can be followed from one entry point. Its database work changes saved store, category,
 * inventory lot, site setting, page or article records.
 */
async function main() {
  const store = await db.seller.upsert({
    where: { slug: "escalatewholesale" },
    create: {
      id: "escalatewholesale-store",
      slug: "escalatewholesale",
      name: "Escalate Wholesale",
      location: "Multiple U.S. distribution centers",
      bio: "Wholesale truckloads, pallets and bulk inventory for resellers. Compare lot details and request current pricing and freight.",
      verified: false,
      pickup: false,
    },
    update: { name: "Escalate Wholesale" },
  });
  const preferred = [
    "export",
    "paper-diapers",
    "grocery",
    "baby",
    "toys",
    "footwear",
    "clothing",
    "electronics",
    "tools-hardware",
    "home-improvement",
    "health-beauty",
    "sporting-goods",
    "bedding",
    "housewares",
    "furniture",
    "bin-store",
    "general-merchandise",
  ];
  /**
   * Provides the primary category step used by seed.
   */
  const primaryCategory = (ids: string[]) =>
    preferred.find((id) => ids.includes(id)) ?? "general-merchandise";
  const groups: Record<string, string> = {
    clothing: "Clothing & Footwear",
    footwear: "Clothing & Footwear",
    electronics: "Electronics & Tech",
    "tools-hardware": "Tools & Home Improvement",
    "home-improvement": "Tools & Home Improvement",
    baby: "Toys & Baby",
    toys: "Toys & Baby",
    bedding: "Home & Living",
    housewares: "Home & Living",
    furniture: "Home & Living",
    grocery: "Everyday Essentials",
    "health-beauty": "Everyday Essentials",
    "paper-diapers": "Everyday Essentials",
    "sporting-goods": "Sports & Outdoors",
  };
  for (const [position, category] of catalog.categories.entries()) {
    const member = catalog.products.find((p) => primaryCategory(p.category_ids) === category.id);
    await db.category.upsert({
      where: { slug: category.id },
      create: {
        id: category.id,
        slug: category.id,
        name: category.name,
        blurb: `Browse ${category.name.toLowerCase()} lots, compare specifications and request a quote.`,
        group: groups[category.id] ?? "Wholesale Inventory",
        image: member ? photo(member.id) : "",
        position,
        hidden: !member,
        hue: 24,
      },
      update: { name: category.name, image: member ? photo(member.id) : "", hidden: !member },
    });
  }
  for (const product of catalog.products) {
    const images = catalogGalleryImages(product);
    const condition = product.condition.codes.includes("customer_returns")
      ? "CUSTOMER_RETURN"
      : product.condition.codes.includes("open_box")
        ? "MIXED"
        : product.condition.codes.includes("shelf_pulls")
          ? "SHELF_PULL"
          : product.condition.codes.includes("new")
            ? "NEW"
            : "MIXED";
    const data = {
      catalogProductId: product.id,
      slug: product.slug,
      sku: `NS-${product.id.toUpperCase()}`,
      externalSku: product.id,
      externalUrl: product.canonical_url,
      title: product.name,
      description: product.description,
      sourceCondition: product.condition.source_text,
      sourcePriceBasis: "lot",
      quoteOnly: false,
      sourceDelivery: product.shipping.lead_time_business_days
        ? `${product.shipping.lead_time_business_days.min}–${product.shipping.lead_time_business_days.max} business days after payment; confirm for this load.`
        : "Freight and timing quoted for your delivery location.",
      priceCents: catalogPurchasePrice(product, catalog.offers) ?? 0,
      msrpCents: product.estimated_values.retail_minor ?? 0,
      units: product.quantities.items?.min ?? 0,
      palletCount: product.quantities.pallets?.min ?? 0,
      weightLbs: 0,
      shipsFrom: product.shipping.source_origin ?? product.shipping.origin_states.join(" / "),
      available: product.availability.status === "sold_out" ? 0 : 1,
      status: "ACTIVE",
      condition,
      lotSize:
        product.lot_type === "truckload" || product.lot_type === "export_container"
          ? "TRUCKLOAD"
          : product.lot_type === "pallet_lot"
            ? "PALLET"
            : "CASE",
      source:
        product.supplier_id === "owner"
          ? "Store owner supplied inventory"
          : product.supplier_id === "orotex"
            ? "Orotex Liquidation public inventory"
            : product.supplier_id === "smartsource"
              ? "Smart Source Wholesale public inventory"
              : "Truckload Liquidations public catalog",
      brand: product.retailer ?? "Mixed brands",
      images: images.map((i) => i.url).join("\n"),
      categoryId: primaryCategory(product.category_ids),
      sellerId: store.id,
      featured: [
        "target-premium-mediums",
        "amazon-high-piece",
        "lowes-home-improvement",
        "amazon-clothing",
      ].includes(product.id),
    };
    await db.lot.upsert({
      where: { id: product.id },
      create: { id: product.id, ...data },
      update: data,
    });
  }
  const settings = structuredClone(DEFAULTS);
  Object.assign(settings.business, {
    name: "Escalate Wholesale",
    logoAccent: "Escalate",
    tagline: "Wholesale truckloads, pallets and bulk inventory",
    addressCity: "",
    addressRegion: "",
    hours: "",
    pickupNote:
      "Pickup availability is confirmed for the selected lot. Request delivery and collection options before arranging transport.",
  });
  settings.navigation.header = [
    { label: "Shop all lots", href: "/lots", tone: "primary" },
    { label: "Truckloads", href: "/truckloads" },
    { label: "Pallet lots", href: "/pallets" },
    { label: "Categories", href: "/categories" },
    { label: "View cart", href: "/cart" },
  ];
  settings.navigation.footerBlurb =
    "Wholesale inventory for resellers. Browse truckloads, pallet lots and bulk goods, add your lots to cart and check out.";
  settings.navigation.footerColumns = [
    {
      title: "Shop",
      links: [
        { label: "All lots", href: "/lots" },
        { label: "Truckloads", href: "/truckloads" },
        { label: "Pallet lots", href: "/pallets" },
        { label: "Categories", href: "/categories" },
      ],
    },
    {
      title: "Buyers",
      links: [
        { label: "How it works", href: "/how-to-buy" },
        { label: "View cart", href: "/cart" },
        { label: "Create an account", href: "/register" },
        { label: "My account", href: "/account" },
      ],
    },
    {
      title: "Escalate",
      links: [
        { label: "About us", href: "/about" },
        { label: "Shipping", href: "/shipping" },
        { label: "Contact", href: "/contact" },
      ],
    },
  ];
  Object.assign(settings.home, {
    heroEyebrow: "Wholesale inventory. A clearer way to source.",
    heroTitle: "Your next truckload starts here.",
    heroSubtitle:
      "Explore overstock, returns and bulk inventory from major retail supply chains. Find the right load for your business and add it to your cart.",
    heroPhoto: photo("target-raw-general-merchandise"),
    heroSearchPlaceholder: "Search Amazon, tools, clothing, baby gear…",
    heroLinks: [
      { label: "Browse truckloads", href: "/truckloads" },
      { label: "Shop pallet lots", href: "/pallets" },
      { label: "Find your category", href: "/categories" },
    ],
  });
  Object.assign(settings.home.stats, { endingHour: false, typicalPrice: false });
  settings.home.sections.closingSoon = {
    enabled: true,
    title: "Explore available lots",
    subtitle:
      "Compare the inventory, condition and shipping origin. Confirm availability before ordering.",
  };
  settings.home.sections.buyNow = {
    enabled: true,
    title: "More loads to discover",
    subtitle: "A range of inventory for different resale businesses.",
  };
  for (const key of ["blog", "guides", "recentlySold", "collections"] as const)
    settings.home.sections[key].enabled = false;
  settings.home.sections.aboutCard = {
    enabled: true,
    title: "Meet Escalate Wholesale",
    subtitle:
      "A catalog built around the details resellers need: merchandise, condition, quantities and origin.",
  };
  settings.home.howItWorksSteps = [
    {
      title: "Find your inventory",
      text: "Browse by category, retailer or lot size and review the published specifications.",
    },
    {
      title: "Add to cart",
      text: "Choose your priced lots and review the full lot totals in your cart.",
    },
    { title: "Check out", text: "Sign in and enter your delivery details to place your order." },
  ];
  settings.home.howItWorksCta = { label: "Shop all lots", href: "/lots" };
  Object.assign(settings.about, {
    heroEyebrow: "About Escalate Wholesale",
    heroTitle: "Wholesale inventory, with the details up front.",
    heroIntro:
      "Explore a catalog of truckloads, pallet lots and bulk merchandise for resale. Each listing brings its published specifications, product photography and shipping origin together so you can compare opportunities and request a quote.",
    heroBg: photo("target-raw-general-merchandise"),
  });
  settings.about.mission = {
    eyebrow: "Our focus",
    title: "Make your next inventory decision clearer.",
    paragraphs: [
      "Review conditions, published quantities and shipping origins before you choose a load.",
      "Prices are published guides and can differ between supplier pages. Request a current quote before making a commitment.",
    ],
    linkLabel: "Explore the catalog",
    linkHref: "/lots",
  };
  settings.about.sustainability.body =
    "Overstock and returned merchandise can enter a second retail life. Condition and resale suitability vary by load; review each listing carefully.";
  settings.about.sustainability.photo = photo("amazon-bulk-returns");
  settings.about.transparent.cards = [
    {
      title: "Published specifications",
      text: "Review the condition, quantities and shipping origin recorded for each load.",
      href: "/lots",
    },
    {
      title: "Product photography",
      text: "Each image stays with its source product and includes a description of what is visible.",
      href: "/lots",
    },
    {
      title: "Current quotes",
      text: "Confirm availability, pricing and delivery details for the selected inventory.",
      href: "/quote",
    },
  ];
  settings.about.advantages.cards = [
    {
      title: "Browse by business need",
      text: "Compare categories, retailers and lot sizes in one catalog.",
      href: "/categories",
      cta: "Browse categories",
    },
    {
      title: "Know the shipping origin",
      text: "See the published distribution region before requesting freight.",
      href: "/shipping",
      cta: "Shipping information",
    },
    {
      title: "Ask about the load",
      text: "Send product-specific questions with your quote request.",
      href: "/quote",
      cta: "Request a quote",
    },
  ];
  settings.about.thanks.cards = [];
  settings.about.thanks.title = "Find inventory for your next chapter.";
  settings.about.thanks.body =
    "Explore the catalog, compare the details and request a quote for the loads that fit your business.";
  settings.about.sustainability.title = "Give surplus inventory another retail life.";
  settings.faqs.about = settings.faqs.home;
  Object.assign(settings.contact, {
    seoTitle: "Contact Escalate Wholesale",
    seoDescription: "Ask about wholesale lots, current availability and delivery options.",
    title: "Talk inventory with us.",
    intro:
      "Send your product questions or tell us the categories and volume you need. Include your delivery location when requesting freight.",
    tips: [],
    showMap: false,
    showReviews: false,
    showHours: false,
    showPickup: false,
  });
  settings.navigation.legalLinks = [
    { label: "Privacy", href: "/legal/privacy" },
    { label: "Site information", href: "/legal/terms" },
    { label: "Shipping", href: "/shipping" },
  ];
  settings.faqs.home = {
    ...settings.faqs.home,
    items: [
      {
        q: "Are the listed prices final?",
        a: "Prices are published guides. Request a quote to confirm current merchandise pricing, availability and freight.",
      },
      {
        q: "What kinds of lots are available?",
        a: "The catalog includes truckloads, export containers, pallet lots and bulk toy lots across multiple retail categories.",
      },
      {
        q: "Do the photos show my exact shipment?",
        a: "Photos show the supplier's published inventory. Confirm the current shipment contents before ordering.",
      },
      {
        q: "Where do the loads ship from?",
        a: "Each lot lists its published U.S. shipping origin. Freight and delivery timing depend on the selected load and your destination.",
      },
    ],
  };
  for (const key of Object.keys(settings) as SettingsKey[]) {
    const value = SETTINGS_SCHEMAS[key].parse(settings[key]);
    await db.siteSetting.upsert({
      where: { key },
      create: { key, value: JSON.stringify(value) },
      update: { value: JSON.stringify(value) },
    });
  }
  // Suppress template product blog content until Escalate's own content is written.
  for (const type of ["POST", "GUIDE"])
    await db.contentEntry.upsert({
      where: { type_slug: { type, slug: "escalatewholesale-editorial-placeholder" } },
      create: {
        type,
        slug: "escalatewholesale-editorial-placeholder",
        title: "Editorial content",
        status: "DRAFT",
      },
      update: {},
    });
  const articles = [
    {
      type: "HELP",
      slug: "placing-an-order",
      title: "How do I buy a lot?",
      text: "Browse the catalog and select Add to cart on a priced lot. Sign in, review your cart and enter your delivery details at checkout. Listings without a current price cannot be purchased.",
    },
    {
      type: "HELP",
      slug: "freight",
      title: "How is freight confirmed?",
      text: "Each lot lists its published shipping origin. Include your destination, dock or forklift access and any special delivery requirements with your quote request. Freight and timing are confirmed for the selected load.",
    },
    {
      type: "LEGAL",
      slug: "terms",
      title: "Catalog and quote information",
      text: "This website presents wholesale inventory information and accepts inquiries. A quote request does not reserve inventory or confirm an order. Published prices, counts and dispatch windows require confirmation. Product photographs and product examples do not guarantee specific shipment contents. Final transaction terms are provided for the selected load before an order is accepted.",
    },
    {
      type: "LEGAL",
      slug: "privacy",
      title: "Inquiry and account information",
      text: "Quote forms record the name, email address, business and message you choose to provide so the inquiry can be reviewed. Account forms store the information entered during registration. Contact the business through the contact form for questions about your information. Optional analytics, chat and email delivery require separate configuration.",
    },
  ];
  for (const article of articles) {
    const data = {
      title: article.title,
      excerpt: article.text,
      status: "PUBLISHED",
      blocks: JSON.stringify([
        { id: `${article.slug}-body`, type: "paragraph", text: article.text },
      ]),
      publishedAt: new Date(),
      meta: "{}",
    };
    await db.contentEntry.upsert({
      where: { type_slug: { type: article.type, slug: article.slug } },
      create: { type: article.type, slug: article.slug, ...data },
      update: data,
    });
  }
  await seedEditorial(db);
  await seedMexico(db);
  console.log(
    `Imported ${catalog.products.length} catalog lots and ${catalog.categories.length} categories for Escalate Wholesale.`,
  );
}
main().finally(() => db.$disconnect());
