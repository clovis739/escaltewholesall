/**
 * @file Small flag picture for a country, from the local SVG set in public/flags (MIT-licensed
 * country-flag-icons). Decorative: the country name is always shown beside it.
 */

/** Flag for an ISO 3166 country code, sized to sit inline with text. */
export function CountryFlag({ code, className = "" }: { code: string; className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- tiny static SVG, no optimisation needed
    <img
      src={`/flags/${code}.svg`}
      alt=""
      width={20}
      height={14}
      loading="lazy"
      decoding="async"
      className={`inline-block h-3.5 w-5 shrink-0 rounded-[2px] object-cover ring-1 ring-black/10 ${className}`}
    />
  );
}

/** A flag followed by the country name, for pickers and address blocks. */
export function CountryLabel({ code, name }: { code?: string; name: string }) {
  return (
    <span className="inline-flex min-w-0 items-center gap-2 align-middle">
      {code && <CountryFlag code={code} />}
      <span className="truncate">{name}</span>
    </span>
  );
}
