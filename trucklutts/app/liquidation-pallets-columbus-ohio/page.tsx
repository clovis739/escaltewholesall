/** Legacy regional route now forwards to the current truckload catalogue. */
import { permanentRedirect } from "next/navigation";
export default function LegacyInventoryPage() {
  permanentRedirect("/truckloads");
}
