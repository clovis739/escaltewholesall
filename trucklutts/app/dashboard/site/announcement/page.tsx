/**
 * @file Administration page for /dashboard/site/announcement. It brings together the data and
 * screen sections used at this address; shared components handle the individual controls.
 */

import { requireStaff } from "@/lib/auth";
import { getStoredSettings } from "@/lib/settings";
import { PageHeader } from "@/components/admin/PageHeader";
import { AreaActions } from "../_components/areas";
import { linkSuggestions } from "../_components/linkSuggestions";
import { LinkSuggestionsProvider } from "../_components/fields";
import { AnnouncementForm } from "./AnnouncementForm";

export const metadata = { title: "Announcement bar" };

/**
 * Builds the announcement page from its current inputs and shared components. The returned screen
 * is displayed at this file's route.
 */
export default async function AnnouncementPage() {
  await requireStaff("site", "/dashboard/site/announcement");
  const [{ announcement }, groups] = await Promise.all([getStoredSettings(), linkSuggestions()]);
  return (
    <>
      <PageHeader
        title="Announcement bar"
        description="A short message in a strip above the header on every page. Visitors can close it; it comes back for them when you change the text."
        back={{ href: "/dashboard/site", label: "Site settings" }}
        actions={<AreaActions area="announcement" />}
      />
      <LinkSuggestionsProvider groups={groups}>
        <AnnouncementForm
          initial={{
            ...announcement,
            mobileText: announcement.mobileText ?? "",
            href: announcement.href ?? "",
            linkLabel: announcement.linkLabel ?? "",
          }}
        />
      </LinkSuggestionsProvider>
    </>
  );
}
