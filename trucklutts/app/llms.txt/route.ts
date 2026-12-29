/**
 * @file Responds to web requests at /llms.txt. This file returns a file, feed or data response
 * directly instead of rendering a normal website page.
 */

import { db } from "@/lib/db";
import { listingSeo } from "@/lib/catalog-seo";
import { getPublishedPosts } from "@/lib/content";
import { getSetting } from "@/lib/settings";
import { SEO_ORIGIN, BRAND_DESCRIPTION } from "@/content/page-seo";
import { formatAddress } from "@/components/ContactDetails";

export const dynamic = "force-dynamic";
/**
 * Handles a GET request for route. The returned response is sent directly to the browser or
 * requesting service.
 */
export async function GET() {
  const base = SEO_ORIGIN;
  const [posts, business, lots, categories] = await Promise.all([
    getPublishedPosts(),
    getSetting("business"),
    db.lot.findMany({ where: { status: "ACTIVE" }, orderBy: { slug: "asc" } }),
    db.category.findMany({ where: { hidden: false }, orderBy: { name: "asc" } }),
  ]);
  /**
   * Provides the link step used by route.
   */
  const link = (title: string, path: string, summary: string) =>
    `- [${title}](${base}${path}): ${summary}`;
  const address = business.addressStreet ? formatAddress(business, true) : "";
  // Plain, quotable facts first: AI assistants answer "who sells X near Y" from lines like these.
  const facts = [
    `- Business: ${business.name}, a wholesale seller of liquidation pallets, truckloads and case packs to resellers, bin stores and discount retailers.`,
    ...(address ? [`- Warehouse address: ${address}.`] : []),
    "- Serves: wholesale buyers and resellers. Site language: English.",
    "- Sells: Amazon, Target and other retail customer returns, overstock and open-box goods, sold as pallet lots, full truckloads and case packs.",
    ...(business.hours ? [`- Hours: ${business.hours}.`] : []),
    `- Contact: ${base}/contact`,
  ];
  const lines = [
    `# ${business.name}`,
    "",
    `> ${BRAND_DESCRIPTION}`,
    "",
    "Escalate organizes wholesale inventory programs from public supplier information. Shipping origins vary by program. Supplier-reported availability and product images are not independent verification of current shipment contents.",
    "",
    "## Business facts",
    "",
    ...facts,
    "",
    "## How to interpret the catalog",
    "",
    `The catalog currently contains ${lots.length} distinct products. Retailer programs from separate suppliers remain separate records.`,
    "- Prices are listed in USD. Transport and import costs are confirmed separately.",
    "- Add to cart is available when a fixed full-order price can be calculated. Other listings may show a unit price or configuration-dependent program price without a fixed checkout total.",
    "- No current published price means no numeric selling price. Historical struck-through amounts are not current selling prices.",
    "- Quantities may be estimates, ranges or lower bounds. Pallet count does not establish item count.",
    "- Galleries contain source-associated product photographs, individual examples and clearly labeled illustrations or lifestyle references. They do not guarantee specific contents.",
    "- No universal freight charge, item-level manifest or dispatch guarantee should be inferred. Each lot ships from its own published origin, which may differ from the warehouse address. Review the selected lot and current shipping information.",
    "",
    "## Inventory and buyer information",
    "",
    link("All inventory", "/lots", "Browse wholesale programs with product details and galleries."),
    link("Truckloads", "/truckloads", "Compare full-load programs and published configurations."),
    link("Pallet lots", "/pallets", "Review pallet programs and minimum orders."),
    link("How to buy", "/how-to-buy", "Understand product selection and cart eligibility."),
    link("Shipping", "/shipping", "Shipping origins and delivery questions."),
    link("Contact", "/contact", "Ask about a selected lot or delivery requirements."),
    "",
    "## Categories",
    "",
    ...categories.map((category) =>
      link(category.name, `/c/${category.slug}`, "Browse current wholesale inventory."),
    ),
    "",
    "## Original buying guides",
    "",
    ...posts
      .filter((post) => !post.meta.noindex)
      .map((post) => link(post.title, `/blog/${post.slug}`, post.excerpt)),
    "",
    "## Product details",
    "",
    ...lots.map((product) =>
      link(product.title, `/lots/${product.slug}`, listingSeo(product).description),
    ),
    "",
    "## Contact and identity",
    "",
    ...(business.email ? [`- Email: ${business.email}`] : []),
    ...(business.phone ? [`- Phone: ${business.phone}`] : []),
    ...business.socialLinks.map((profile) => `- ${profile.label}: ${profile.href}`),
    link("About Escalate", "/about", "Business and catalog information."),
    link("Sitemap", "/sitemap.xml", "Indexable public pages and product images."),
    "",
  ];
  return new Response(lines.join("\n"), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=300",
    },
  });
}
