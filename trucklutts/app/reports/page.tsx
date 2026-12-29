/**
 * @file Website page for /reports. It brings together the data and screen sections used at this
 * address; shared components handle the individual controls.
 */

import { redirect } from "next/navigation";

/**
 * Builds the reports page from its current inputs and shared components. The returned screen is
 * displayed at this file's route.
 */
export default function Reports() {
  redirect("/blog");
}
