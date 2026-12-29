"use client";

/**
 * @file Payment method choice at checkout: every available method is shown as a card with its
 * logo or icon, name and short note, and the buyer picks one. The chosen method's payment
 * instructions appear underneath so buyers know what happens after they place the order.
 */

import { useId } from "react";
import { Check } from "lucide-react";
import { PaymentMethodIcon } from "./PaymentMethodIcon";
import type { PaymentIcon } from "@/lib/settings-schema";
import { useT } from "@/i18n/client";

export type PaymentOption = {
  id: string;
  name: string;
  description: string;
  instructions?: string;
  icon: PaymentIcon;
  logo: string;
  locked?: boolean;
  lockedNote?: string;
};

/**
 * Radio cards for the payment methods. The radios share `name`, so the form posts the chosen
 * method id exactly as the old dropdown did.
 */
export function PaymentSelect({
  name,
  options,
  value,
  onChange,
}: {
  name: string;
  options: PaymentOption[];
  value: string;
  onChange: (id: string) => void;
}) {
  const uid = useId();
  const t = useT();
  const selected = options.find((option) => option.id === value && !option.locked);
  if (!options.some((option) => !option.locked))
    return (
      <p className="rounded-xl border border-line bg-sand/50 p-3 text-sm text-muted">
        {t("No payment methods are currently available. Contact our team to arrange your order.")}
      </p>
    );
  return (
    <fieldset className="space-y-3" aria-describedby={selected ? `${uid}-steps` : undefined}>
      <legend className="label">{t("Choose how you want to pay")}</legend>
      <div className="grid gap-2.5 sm:grid-cols-2">
        {options.map((option) => {
          const checked = option.id === selected?.id;
          return (
            <label
              key={option.id}
              className={`relative flex min-h-[4.5rem] cursor-pointer items-start gap-3 rounded-xl border-2 p-3 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-signal/40 ${
                option.locked
                  ? "cursor-not-allowed border-line opacity-60"
                  : checked
                    ? "border-signal bg-signal/5"
                    : "border-line hover:border-ink/30"
              }`}
            >
              <input
                type="radio"
                name={name}
                value={option.id}
                checked={checked}
                disabled={option.locked}
                required
                onChange={() => onChange(option.id)}
                className="sr-only"
              />
              <PaymentMethodIcon
                methodId={option.id}
                icon={option.icon}
                logo={option.logo}
                size="sm"
              />
              <span className="min-w-0 flex-1 pr-5">
                <span className="block font-semibold leading-snug">{t(option.name)}</span>
                <span className="mt-0.5 block text-xs leading-relaxed text-muted">
                  {option.locked && option.lockedNote
                    ? t(option.lockedNote)
                    : t(option.description)}
                </span>
              </span>
              <span
                aria-hidden
                className={`absolute right-3 top-3 grid h-5 w-5 place-items-center rounded-full border-2 ${
                  checked ? "border-signal bg-signal text-white" : "border-line"
                }`}
              >
                {checked && <Check className="h-3 w-3" strokeWidth={3} />}
              </span>
            </label>
          );
        })}
      </div>
      {selected?.instructions && (
        <div id={`${uid}-steps`} className="rounded-xl border border-line bg-sand/50 p-3 text-sm">
          <p className="font-semibold">{t("After you place your order")}</p>
          <p className="mt-1 whitespace-pre-line leading-relaxed text-muted">
            {selected.instructions
              .split("\n")
              .map((line) => t(line))
              .join("\n")}
          </p>
        </div>
      )}
    </fieldset>
  );
}
