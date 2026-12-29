# Shared image component

Use `AppImage` from `@/components/ui/AppImage` for images on public pages and admin screens.
It is the only native image renderer. It handles responsive CDN URLs, translated alternative
text, loading priority, decoding and existing lighting corrections in one place.

```tsx
// Detail view: full container width and natural height, without borders or empty side panels.
<AppImage src={photo.url} alt={photo.alt} layout="natural" />

// Card or thumbnail: fill the size defined by the parent container.
<AppImage src={photo.url} alt={photo.alt} layout="fill" fit="cover" />

// Brand/payment icon: keep its original proportions inside the assigned area.
<AppImage src="/images/payments/visa.svg" alt="Visa" layout="intrinsic" fit="contain" />
```

Explicit Tailwind sizing classes override defaults through the shared `cn` utility. `fit`
defaults to `cover`; `layout` defaults to `fill`. Use empty alt text for decorative images.
High fetch priority automatically enables eager loading unless loading was explicitly set.

`ZoomableProductImage` adds the existing pointer, touch and keyboard zoom controls around
AppImage. `LotGallery` adds navigation and thumbnails. Reuse these for product galleries.
`Photo`, `SiteImage` and `HeroBackground` only resolve source references or composition;
they delegate actual rendering to AppImage. `ProductPhoto` remains a compatibility alias
for older imports and contains no separate rendering logic.

Email templates and generated social graphics are separate output formats, outside the
React page renderer. Do not put React components inside HTML email strings.
