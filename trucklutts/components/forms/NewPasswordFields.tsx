/** Shared new-password and confirmation controls, including accessible show/hide buttons. */
import { PasswordInput } from "@/components/ui/PasswordInput";
import { getT } from "@/i18n/server";

export async function NewPasswordFields() {
  const t = await getT();
  return (
    <>
      <div>
        <label className="label" htmlFor="password">
          {t("New password")}
        </label>
        <PasswordInput
          id="password"
          name="password"
          minLength={8}
          maxLength={72}
          required
          autoComplete="new-password"
        />
        <p className="mt-2 text-xs text-muted">{t("Use at least 8 characters.")}</p>
      </div>
      <div>
        <label className="label" htmlFor="confirmation">
          {t("Confirm new password")}
        </label>
        <PasswordInput
          id="confirmation"
          name="confirmation"
          minLength={8}
          maxLength={72}
          required
          autoComplete="new-password"
        />
      </div>
    </>
  );
}
