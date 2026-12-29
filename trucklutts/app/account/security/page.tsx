/**
 * @file Customer account page for /account/security. It brings together the data and screen
 * sections used at this address; shared components handle the individual controls.
 */

import { PasswordInput } from "@/components/ui/PasswordInput";
import { requireAccount } from "@/lib/auth";
import { changePassword } from "@/app/actions/account";
import { ActionForm } from "@/components/forms/ActionForm";
import { AccountShell } from "../AccountNav";
import { privateMetadataT } from "@/lib/seo";
import { getT } from "@/i18n/server";
import { NewPasswordFields } from "@/components/forms/NewPasswordFields";

/**
 * Builds the page title and information used by search results and shared links. It returns
 * metadata to the framework rather than adding visible page content.
 */
export const generateMetadata = () => privateMetadataT("Password & security");

/**
 * Builds the security page from its current inputs and shared components. The returned screen is
 * displayed at this file's route.
 */
export default async function SecurityPage() {
  await requireAccount("/account/security");
  const t = await getT();
  return (
    <AccountShell active="/account/security" title="Password & security">
      <div className="card max-w-md p-5 sm:p-6">
        <ActionForm action={changePassword} submitLabel="Update password" resetOnSuccess>
          <div>
            <label className="label" htmlFor="current">
              {t("Current password")}
            </label>
            <PasswordInput
              id="current"
              name="current"
              className="input"
              required
              autoComplete="current-password"
            />
          </div>
          <NewPasswordFields />
        </ActionForm>
      </div>
    </AccountShell>
  );
}
