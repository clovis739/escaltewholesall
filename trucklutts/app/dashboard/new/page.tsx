/**
 * @file Administration page for /dashboard/new. It brings together the data and screen sections
 * used at this address; shared components handle the individual controls.
 */

import { requireStaff } from "@/lib/auth";
import { PageHeader } from "@/components/admin/PageHeader";
import { lotFormOptions } from "@/lib/catalog";
import { createLot } from "@/app/actions/seller";
import { LotForm } from "../LotForm";

export const metadata = { title: "Add new product" };

/**
 * Builds the new lot page from its current inputs and shared components. The returned screen is
 * displayed at this file's route.
 */
export default async function NewLotPage() {
  await requireStaff("lots", "/dashboard/new");
  const options = await lotFormOptions();
  return (
    <>
      <PageHeader
        title="Add new product"
        description="Add a lot with its price, stock, manifest and photos. It goes on sale when you publish."
        back={{ href: "/dashboard/lots", label: "All products" }}
      />
      <LotForm {...options} action={createLot} submitLabel="Publish product" />
    </>
  );
}
