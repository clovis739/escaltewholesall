"use client";

/**
 * @file Adds a show-or-hide control to a normal password field. The password starts hidden, and
 * the button changes only its visibility rather than submitting the surrounding form.
 */

import { useId, useState, type InputHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";
import { useT } from "@/i18n/client";

/**
 * Renders a password field with an accessible show-or-hide button. The control starts hidden,
 * preserves the entered value and never submits the form when visibility is toggled.
 */
export function PasswordInput({
  id,
  className = "input",
  disabled,
  ...props
}: Omit<InputHTMLAttributes<HTMLInputElement>, "type">) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const [visible, setVisible] = useState(false);
  const t = useT();
  return (
    <div className="relative">
      <input
        {...props}
        id={inputId}
        disabled={disabled}
        type={visible ? "text" : "password"}
        className={`${className} pr-14`}
      />
      <button
        type="button"
        disabled={disabled}
        aria-label={t(visible ? "Hide password" : "Show password")}
        aria-controls={inputId}
        aria-pressed={visible}
        onClick={() => setVisible((value) => !value)}
        className="absolute inset-y-0 right-1 my-auto grid h-11 w-11 place-items-center rounded-lg text-muted hover:bg-sand hover:text-ink focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-signal disabled:cursor-not-allowed disabled:opacity-50"
      >
        {visible ? (
          <EyeOff aria-hidden className="h-5 w-5" />
        ) : (
          <Eye aria-hidden className="h-5 w-5" />
        )}
      </button>
    </div>
  );
}
