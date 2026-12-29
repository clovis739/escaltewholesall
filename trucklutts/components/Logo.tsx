"use client";

/**
 * @file Provides the logo interface used for logo. Parent pages pass in the information to
 * display; this file groups the related presentation and interaction code.
 */

import { useBrand } from "./BrandProvider";
import { BrandMark } from "./BrandMark";
export function Logo({
  className = "",
  name,
  accent,
}: {
  className?: string;
  name?: string;
  accent?: string;
}) {
  const brand = useBrand();

  const text = (name ?? brand.name).trim() || "Escalate Wholesale";
  const acc = (accent ?? brand.accent).trim();
  const i = acc ? text.lastIndexOf(acc) : -1;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-2.5 ${className}`}
      role="img"
      aria-label={text}
    >
      <BrandMark
        className="h-10 w-10 shrink-0 min-[375px]:h-11 min-[375px]:w-11"
        inverse={className.includes("text-white")}
      />
      <span className="font-display text-base font-bold leading-tight tracking-tight sm:text-xl">
        {text === "Escalate Wholesale" ? (
          <span className="flex flex-col gap-1 leading-none">
            <span className="text-[22px] tracking-[-.055em] min-[375px]:text-[25px] sm:text-[28px]">
              Escalate
            </span>
            <span className={className.includes("text-white") ? "text-leaf" : "text-signal"}>
              <span className="block text-[8px] font-bold uppercase tracking-[.29em] min-[375px]:text-[9px] sm:text-[10px]">
                Wholesale
              </span>
            </span>
          </span>
        ) : i >= 0 ? (
          <>
            {text.slice(0, i)}
            <span className={className.includes("text-white") ? "text-leaf" : "text-signal"}>
              {acc}
            </span>
            {text.slice(i + acc.length)}
          </>
        ) : (
          text
        )}
      </span>
    </span>
  );
}
