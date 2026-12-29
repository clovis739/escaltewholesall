/**
 * @file Administration page for /dashboard/site/checkout. It brings together the data and screen
 * sections used at this address; shared components handle the individual controls.
 */

import { requireStaff } from "@/lib/auth";
import { getStoredSettings } from "@/lib/settings";
import { PageHeader } from "@/components/admin/PageHeader";
import { AreaActions } from "../_components/areas";
import { CheckoutSettingsForm } from "./CheckoutSettingsForm";

export const metadata = { title: "Checkout" };

/**
 * Builds the checkout settings page from its current inputs and shared components. The returned
 * screen is displayed at this file's route.
 */
export default async function CheckoutSettingsPage() {
  await requireStaff("site", "/dashboard/site/checkout");
  const { checkout } = await getStoredSettings();
  return (
    <>
      <PageHeader
        title="Checkout"
        description="Payment methods buyers can choose, and the fields they fill in at checkout. Changes apply to new orders as soon as you save."
        back={{ href: "/dashboard/site", label: "Site settings" }}
        actions={<AreaActions area="checkout" />}
      />
      <CheckoutSettingsForm initial={checkout} />
    </>
  );
}
