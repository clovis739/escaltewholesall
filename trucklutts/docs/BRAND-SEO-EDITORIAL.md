# Escalate brand, search and editorial setup

The brand is Escalate Wholesale, as recorded in `domain-brand.md`. The vector identity uses a custom-drawn interlocking N/S monogram, a forward-cut N and curved S in the Escalate wordmark, and a spaced WHOLESALE descriptor in forest and fern greens with mint accents. The descriptor follows the selected language. It is rendered in the header/footer, generated social cards, browser icons and app manifest. Shared editable path geometry lives in `content/brand-art.json`.

## Assets

- `public/images/brand/logo.svg` and `logo.png`: transparent standard wordmark.
- `public/images/brand/logo-inverse.svg` and `logo-inverse.png`: inverse wordmark for dark surfaces.
- `public/images/brand/mark.svg`: standalone N/S symbol.
- `app/icon.svg`, `app/favicon.ico`, `app/apple-icon.png`: vector browser icon, 16/32/48-pixel ICO and 180-pixel Apple icon.
- `public/images/brand/icon-192.png` and `icon-512.png`: installable app icons.
- `/logo.png`: stable 512-pixel Organization schema logo.

Run `npm run brand:assets` to reproduce the exports. Editable vector source is retained; no external image service or font download is required to render the logo.

## Page metadata and social previews

`content/page-seo.ts` defines factual titles and descriptions for the main public pages. The shared metadata helper supplies canonical URLs, Open Graph descriptions/URLs/image alt text and Twitter large-image cards. Product and article metadata are derived from their actual titles and summaries. Translated Spanish product/article pages use `/es` canonical URLs, `es-MX` metadata and paired hreflang/sitemap entries.

`/social?path=/...` renders a 1200-by-630-pixel branded card for the requested public page, category, product or article. Product cards include a full-lot selling price only when one is calculable. Twitter handles and Organization social profiles are not invented; add the actual official accounts in business settings when available.

The root metadata base uses the configured public domain or the current request host. Set `APP_URL` to the final HTTPS domain at deployment so canonical URLs, structured data, sitemaps, RSS and shared links consistently use that domain. No domain purchase, hosting publication, Search Console verification or indexing submission is implied by these local changes. Verification tokens remain optional environment/business configuration.

## SEO and AEO/GEO

Every imported product has Product and BreadcrumbList JSON-LD. Only fixed full-order prices become Offer objects. Missing prices and variable/unit-only programs never become zero-dollar selling offers. No ratings, universal manifests, address, delivery fee or return promise is manufactured for structured data. The Organization uses only configured business contact/profile facts.

BlogPosting JSON-LD includes the editorial byline, publication/review dates and visible source citations. Visible article FAQs also have matching FAQPage markup; this does not assert eligibility for a Google FAQ rich result. The AI-readable `/llms.txt` describes the actual catalog and links buyer information, categories, all products and published articles. It explicitly distinguishes source claims, sample images, quantity qualifiers and price bases.

The sitemap includes products, their assigned local images, article URLs and supported public pages. Private, transactional and unsupported template programs are excluded from indexing or sitemap publication. Robots retains search/AI crawler controls. The blog RSS feed is `/feed.xml`; discovery links for RSS and `llms.txt` are in the document head.

There is no guaranteed AI-search or Google placement. This work improves accessible, consistent source information rather than introducing a fictional ranking tag. Reference: https://developers.google.com/search/docs/appearance/ai-features.

## Editorial content

`content/escalatewholesale-blog.json` contains six original articles covering lot-size comparisons, unit pricing, Amazon programs, Target programs, sample photos versus manifests, and delivery preparation. Each has original prose, an answer-first introduction, source links to the supplied supplier sites, a review date, related Escalate links, a local gallery cover and a visible FAQ. Source material is summarized, not republished as supplier-owned marketing copy. No invented reseller testimonial or expert biography is used.

The byline is Escalate Wholesale Editorial Team. `npm run content:seed` idempotently publishes these articles to the local content database, updates the journal navigation/home section and SEO defaults, and preserves unrelated site settings and account data. Fresh setup also runs this seed.

## Verification

```powershell
npm run build
npm run verify:seo
```

Run verification against a locally running site. It checks unique page titles/descriptions, canonical/social tags, all 98 product schemas, all six sourced articles, social-image dimensions, icon URLs, sitemap images, noindex rules, RSS and AI-readable content. Browser verification separately checks the logo, blog covers, article links, mobile layout and FAQs. Local changes do not publish the site.
