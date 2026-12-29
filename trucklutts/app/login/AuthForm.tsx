"use client";

/**
 * @file Provides the auth form interface used for auth form. Parent pages pass in the information
 * to display; this file groups the related presentation and interaction code.
 */

import { useActionState } from "react";
import { login, register } from "@/app/actions/auth";
import { SubmitButton } from "@/components/SubmitButton";
import { BUSINESS_TYPES } from "@/lib/format";
import { Select } from "@/components/ui/Select";
import { useI18n } from "@/i18n/client";
import { translateMessage } from "@/i18n/config";
import { PasswordInput } from "@/components/ui/PasswordInput";

/**
 * Builds the auth form part of the auth form interface. The caller supplies its current data and
 * options; this function returns the content and controls displayed for that section.
 */
export function AuthForm({
  mode,
  next,
  referral = "",
}: {
  mode: "login" | "register";
  next: string;
  referral?: string;
}) {
  const [state, action] = useActionState(mode === "login" ? login : register, undefined);
  const { t: tr, lh } = useI18n();
  return (
    <form action={action} className="card space-y-4 p-5 sm:p-6">
      <input type="hidden" name="next" value={next} />
      {mode === "register" && (
        <>
          <div>
            <label className="label" htmlFor="name">
              {tr("Your name")}
            </label>
            <input id="name" name="name" className="input" required autoComplete="name" />
          </div>
          <div>
            <label className="label" htmlFor="businessName">
              {tr("Business name")}
            </label>
            <input
              id="businessName"
              name="businessName"
              className="input"
              required
              autoComplete="organization"
            />
          </div>
          <div>
            <label className="label" htmlFor="businessType">
              {tr("What kind of business?")}
            </label>
            <Select id="businessType" name="businessType" className="input" defaultValue="">
              <option value="">{tr("Select…")}</option>
              {BUSINESS_TYPES.map((b) => (
                <option key={b} value={b}>
                  {tr(b)}
                </option>
              ))}
            </Select>
          </div>
          <input type="hidden" name="ref" value={referral} />
        </>
      )}
      <div>
        <label className="label" htmlFor="email">
          {tr("Email")}
        </label>
        <input
          id="email"
          name="email"
          type="email"
          className="input"
          required
          autoComplete="email"
        />
      </div>
      <div>
        <label className="label" htmlFor="password">
          {tr("Password")}
        </label>
        <PasswordInput
          id="password"
          name="password"
          required
          minLength={mode === "register" ? 8 : undefined}
          autoComplete={mode === "login" ? "current-password" : "new-password"}
        />
      </div>
      {mode === "login" && (
        <p className="-mt-2 text-right text-xs">
          <a
            href={lh("/forgot-password")}
            className="font-semibold text-signal-dark hover:underline"
          >
            {tr("Forgot password?")}
          </a>
        </p>
      )}
      {state?.error && (
        <p className="rounded-lg bg-rust/10 p-3 text-sm font-medium text-rust">
          {translateMessage(state.error, tr)}
        </p>
      )}
      <SubmitButton className="btn-primary w-full py-3" pendingText={tr("Working…")}>
        {tr(mode === "login" ? "Sign in" : "Create buyer account")}
      </SubmitButton>
    </form>
  );
}
