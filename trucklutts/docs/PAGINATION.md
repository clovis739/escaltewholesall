# Shared pagination

All paginated result lists use `components/ui/PaginationControls.tsx`. Server pages enter through `components/ui/Pager.tsx`; the translations editor uses the same renderer with `onPageChange` to retain unsaved edits. Admin lists, blog lists, product grids, favorites, orders, referrals and paginated home/category sections share the same design.

`lib/pagination.ts` owns page parsing, page counts, number windows and URL construction. Pagination preserves filters, sorting, other section page parameters and anchors. The first page omits its page parameter. Invalid inputs resolve to page one; result-aware queries clamp oversized pages before slicing or querying. Blog pagination removes the featured post from the remaining list consistently on every page, avoiding skips or duplicates.

Controls have 44-pixel targets, visible keyboard focus, named Previous/Next actions, a current-page indicator and disabled edge states. Mobile shows a compact page counter; larger screens show numbered pages and ellipses. English/Spanish labels and locale URLs follow the existing site language. Result-count summaries are hidden by default, including product listings.

Full product result grids use `BROWSE_PAGE_SIZE = 9`, including new arrivals, trending, collections and saved lots. Smaller editorial home/category sections retain their existing limits. Admin tables retain their existing row counts; blog pages retain six articles.

Run `scripts/verify-pagination.ts` against a running preview with the same Playwright environment configuration as the other browser checks. It exercises filters, locale links, bounds, mobile widths, admin lists and unsaved translations across pages. Temporary staff records are removed. No editor changes are saved and no orders or messages are submitted.

Verified: production build/TypeScript passed; pagination utility cases and browser flows passed, including 320/390/1440-pixel widths and temporary-admin checks. Focused pagination lint passed. A broader admin lint run still reports the existing `Date.now()` purity finding in the customers page and an unused disable directive in the lots page.
